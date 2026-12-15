import { toHTML } from '@portabletext/to-html';
import type { LocaleString, LocaleText, PortableTextBlock } from './types';
import { urlFor } from './sanity';
import { DEFAULT_LANG, type Lang } from './i18n';

export type { Lang };

/**
 * Reads a localized field. Mongolian is primary; English falls back to it,
 * so a half-translated site never renders blanks.
 *
 * Every user-facing string goes through here, which is what makes adding
 * English later a routing change rather than a rewrite. See CLAUDE.md.
 */
export function t(
  value: LocaleString | LocaleText | undefined | null,
  lang: Lang = DEFAULT_LANG,
): string {
  if (!value) return '';
  if (lang === 'en' && value.en) return value.en;
  return value.mn ?? '';
}

/** True when a field has a real translation for `lang` (not just a fallback). */
export function hasTranslation(
  value: LocaleString | LocaleText | undefined | null,
  lang: Lang,
): boolean {
  if (!value) return false;
  return lang === 'mn' ? Boolean(value.mn) : Boolean(value.en);
}

const EN_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** mn: "2026 оны 6 сарын 12" · en: "12 June 2026" */
export function formatDate(iso: string, lang: Lang = DEFAULT_LANG): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (lang === 'en') {
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  return `${d.getFullYear()} оны ${d.getMonth() + 1} сарын ${d.getDate()}`;
}

/** Long form for the header's date line. mn: "2026 оны 8 дугаар сарын 3" */
export function formatLongDate(d: Date, lang: Lang = DEFAULT_LANG): string {
  if (lang === 'en') {
    return d.toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
  return `${d.getFullYear()} оны ${d.getMonth() + 1} дугаар сарын ${d.getDate()}`;
}

/** Day + month for the calendar date block, e.g. { day: "15", month: "8-р сар" | "Aug" } */
export function dateParts(iso: string, lang: Lang = DEFAULT_LANG): { day: string; month: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { day: '–', month: '' };
  return {
    day: String(d.getDate()).padStart(2, '0'),
    month: lang === 'en' ? EN_MONTHS_SHORT[d.getMonth()] : `${d.getMonth() + 1}-р сар`,
  };
}

/** True when the ISO date falls on today's calendar day, in the server's zone. */
export function isToday(iso: string): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

/** Whole days from today until `iso`; negative once past. */
export function daysUntil(iso: string): number {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 0;
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  return Math.round((startOf(d) - startOf(new Date())) / 86_400_000);
}

/**
 * Escapes a value before it goes into an HTML attribute. The result of
 * renderPortableText is injected with `set:html`, so an unescaped quote in a
 * caption would break out of the attribute and inject markup.
 */
function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * How wide to request each layout from Sanity's image pipeline. A third-width
 * image never needs 1200px, and asking for less is the cheapest performance
 * win available on a photo-heavy page.
 */
const IMAGE_WIDTHS: Record<string, number> = {
  full: 1200,
  half: 760,
  left: 520,
  right: 520,
};

/**
 * An image inside a body, honouring the position the editor chose. The classes
 * are plain CSS (see global.css) rather than Tailwind utilities, because this
 * HTML is built as a string and injected with `set:html` — it is never seen by
 * Tailwind's class scanner.
 */
function renderBodyImage(value: Record<string, unknown>): string {
  const layout = typeof value.layout === 'string' ? value.layout : 'full';
  const known = layout in IMAGE_WIDTHS ? layout : 'full';

  const src = escapeAttr(urlFor(value as never).width(IMAGE_WIDTHS[known]).url());
  const alt = escapeAttr(typeof value.alt === 'string' ? value.alt : '');
  const caption = typeof value.caption === 'string' ? value.caption : '';

  const figcaption = caption ? `<figcaption>${escapeAttr(caption)}</figcaption>` : '';
  return (
    `<figure class="pt-img pt-img--${known}">` +
    `<img src="${src}" alt="${alt}" loading="lazy" decoding="async" />` +
    figcaption +
    `</figure>`
  );
}

export function renderPortableText(blocks: PortableTextBlock[] | undefined): string {
  if (!blocks || blocks.length === 0) return '';
  return toHTML(blocks, {
    components: {
      types: {
        // `bodyImage` is the current type; `image` covers anything written
        // before the layout options existed, which still renders full width.
        bodyImage: ({ value }) => renderBodyImage(value),
        image: ({ value }) => renderBodyImage(value),
      },
    },
  });
}
