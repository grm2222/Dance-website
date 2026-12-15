import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Badge, Box, Card, Flex, Spinner, Stack, Text, TextInput } from '@sanity/ui';
import { set, unset, useClient, useFormValue, type ObjectInputProps } from 'sanity';

/**
 * The web-address field.
 *
 * Replaces Sanity's default slug input, which requires pressing "Generate".
 * Here the address writes itself from the English title as the editor types,
 * and says whether it is free — so the common case needs no interaction at
 * all, and an editor who wants their own address can still type one.
 *
 * It follows the title only while the address is still the one we generated.
 * The moment an editor types their own, we stop overwriting it — otherwise a
 * later title edit would silently change a published page's address.
 */

interface SlugValue {
  _type?: 'slug';
  current?: string;
}

/**
 * Mongolian Cyrillic to Latin, so a page titled only in Mongolian still gets
 * a usable address instead of an empty one. Longest sequences first: щ must be
 * matched before ш, or it would come out as "sh" + a stray character.
 */
const TRANSLITERATE: [RegExp, string][] = [
  [/щ/g, 'shch'],
  [/ш/g, 'sh'],
  [/ч/g, 'ch'],
  [/ц/g, 'ts'],
  [/ю/g, 'yu'],
  [/я/g, 'ya'],
  [/ё/g, 'yo'],
  [/ж/g, 'j'],
  [/х/g, 'kh'],
  [/ү/g, 'u'],
  [/ө/g, 'o'],
  [/э/g, 'e'],
  [/ы/g, 'y'],
  [/а/g, 'a'], [/б/g, 'b'], [/в/g, 'v'], [/г/g, 'g'], [/д/g, 'd'],
  [/е/g, 'e'], [/з/g, 'z'], [/и/g, 'i'], [/й/g, 'i'], [/к/g, 'k'],
  [/л/g, 'l'], [/м/g, 'm'], [/н/g, 'n'], [/о/g, 'o'], [/п/g, 'p'],
  [/р/g, 'r'], [/с/g, 's'], [/т/g, 't'], [/у/g, 'u'], [/ф/g, 'f'],
  [/ъ/g, ''], [/ь/g, ''],
];

export function slugifyTitle(input: string): string {
  let s = input.toLowerCase().trim();
  for (const [re, to] of TRANSLITERATE) s = s.replace(re, to);
  return s
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96);
}

/** Addresses the site's own routes already answer on. */
const RESERVED = new Set([
  'news', 'calendar', 'results', 'dancers', 'register', 'admin', 'api', 'en',
  '404', 'sitemap.xml', 'robots.txt', 'favicon.ico', 'favicon.svg',
]);

type Availability = 'idle' | 'checking' | 'free' | 'taken' | 'reserved';

export function AutoSlugInput(props: ObjectInputProps<SlugValue>) {
  const { value, onChange, readOnly } = props;
  const current = value?.current ?? '';

  const client = useClient({ apiVersion: '2026-06-01' });
  const docId = useFormValue(['_id']) as string | undefined;
  const titleEn = useFormValue(['title', 'en']) as string | undefined;
  const titleMn = useFormValue(['title', 'mn']) as string | undefined;

  // English is the source; a Mongolian-only title is transliterated so the
  // address is never empty.
  const derived = useMemo(() => slugifyTitle(titleEn || titleMn || ''), [titleEn, titleMn]);

  // The last address we generated in THIS editing session. While the field
  // still holds it, the field is ours to keep updating; once it differs, the
  // editor has taken over.
  //
  // It starts null even when the document already has an address, so opening
  // an existing page never rewrites its address behind the editor's back —
  // only an address this component wrote is one it may overwrite.
  const lastAuto = useRef<string | null>(null);
  const [availability, setAvailability] = useState<Availability>('idle');

  const write = useCallback(
    (next: string) => {
      onChange(next ? set({ _type: 'slug', current: next }) : unset());
    },
    [onChange],
  );

  // Follow the title, unless the editor has typed their own address.
  useEffect(() => {
    if (readOnly || !derived) return;
    const isOurs = current === '' || current === lastAuto.current;
    if (!isOurs || current === derived) return;
    lastAuto.current = derived;
    write(derived);
  }, [derived, current, readOnly, write]);

  // Is this address free? Debounced, because it runs as the editor types.
  useEffect(() => {
    if (!current) {
      setAvailability('idle');
      return;
    }
    if (RESERVED.has(current)) {
      setAvailability('reserved');
      return;
    }
    setAvailability('checking');
    const timer = setTimeout(async () => {
      try {
        // Compare against the published id, so a document never collides with
        // its own draft.
        const publishedId = (docId ?? '').replace(/^drafts\./, '');
        const taken = await client.fetch<boolean>(
          `defined(*[_type == $type && slug.current == $slug && !(_id in [$id, "drafts." + $id])][0]._id)`,
          { type: 'page', slug: current, id: publishedId },
        );
        setAvailability(taken ? 'taken' : 'free');
      } catch {
        // A failed check must not block editing; validation still runs on save.
        setAvailability('idle');
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [current, docId, client]);

  const onType = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const typed = slugifyTitle(event.currentTarget.value);
      lastAuto.current = null; // the editor owns the address from here on
      write(typed);
    },
    [write],
  );

  return (
    <Stack space={3}>
      <Flex align="center" gap={2}>
        <Card paddingX={2} paddingY={2} tone="transparent" radius={2} border>
          <Text size={1} muted>
            ballroom.mn/
          </Text>
        </Card>
        <Box flex={1}>
          <TextInput
            value={current}
            onChange={onType}
            readOnly={readOnly}
            placeholder="written from the English title"
          />
        </Box>
      </Flex>

      <Flex align="center" gap={2}>
        {availability === 'checking' && (
          <>
            <Spinner muted size={1} />
            <Text size={1} muted>
              Checking…
            </Text>
          </>
        )}
        {availability === 'free' && <Badge tone="positive">Address is free</Badge>}
        {availability === 'taken' && <Badge tone="critical">Already used by another page</Badge>}
        {availability === 'reserved' && (
          <Badge tone="critical">Reserved by a built-in page — pick another</Badge>
        )}
        {availability === 'idle' && !current && (
          <Text size={1} muted>
            Write the English title and the address appears here.
          </Text>
        )}
      </Flex>
    </Stack>
  );
}
