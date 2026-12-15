import { toHTML } from '@portabletext/to-html';
import type { LocaleString, LocaleText, PortableTextBlock } from './types';
import sanitizeHtml from 'sanitize-html';
import { fileUrlFromRef, urlFor } from './sanity';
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

/** A download — competition rules, entry forms. */
function renderFileDownload(value: Record<string, unknown>): string {
  const file = value.file as { asset?: { _ref?: string } } | undefined;
  const url = fileUrlFromRef(file?.asset?._ref);
  if (!url) return '';

  const title = escapeAttr(typeof value.title === 'string' ? value.title : 'Download');
  const note = typeof value.description === 'string' ? value.description : '';
  // The extension tells the reader what they are about to open.
  const ext = (url.split('.').pop() ?? '').toUpperCase();

  return (
    `<a class="pt-file" href="${escapeAttr(url)}" download>` +
    `<span class="pt-file__ext" aria-hidden="true">${escapeAttr(ext)}</span>` +
    `<span class="pt-file__body"><span class="pt-file__title">${title}</span>` +
    (note ? `<span class="pt-file__note">${escapeAttr(note)}</span>` : '') +
    `</span></a>`
  );
}

/** A table — age groups, grades, fees. */
function renderTable(value: Record<string, unknown>): string {
  const rows = Array.isArray(value.rows) ? (value.rows as { cells?: unknown }[]) : [];
  if (rows.length === 0) return '';

  const cellsOf = (row: { cells?: unknown }): string[] =>
    Array.isArray(row.cells) ? (row.cells as unknown[]).map((c) => String(c ?? '')) : [];

  const hasHeader = value.hasHeader !== false;
  const caption =
    typeof value.caption === 'string' && value.caption
      ? `<caption>${escapeAttr(value.caption)}</caption>`
      : '';

  const head = hasHeader
    ? `<thead><tr>${cellsOf(rows[0])
        .map((c) => `<th scope="col">${escapeAttr(c)}</th>`)
        .join('')}</tr></thead>`
    : '';

  const bodyRows = hasHeader ? rows.slice(1) : rows;
  const body = `<tbody>${bodyRows
    .map((row) => `<tr>${cellsOf(row).map((c) => `<td>${escapeAttr(c)}</td>`).join('')}</tr>`)
    .join('')}</tbody>`;

  // Wrapped so a wide table scrolls on a phone instead of stretching the page.
  return `<div class="pt-table"><table>${caption}${head}${body}</table></div>`;
}

/**
 * Questions and answers. Built on <details>/<summary>, which is an accordion
 * the browser already knows how to open, keyboard-operate and announce — no
 * JavaScript, and it still works if a script fails.
 */
function renderFaq(value: Record<string, unknown>): string {
  const items = Array.isArray(value.items)
    ? (value.items as { question?: unknown; answer?: unknown }[])
    : [];
  if (items.length === 0) return '';

  const heading =
    typeof value.heading === 'string' && value.heading
      ? `<h2>${escapeAttr(value.heading)}</h2>`
      : '';

  const list = items
    .map(
      (item) =>
        `<details class="pt-faq__item"><summary>${escapeAttr(
          String(item.question ?? ''),
        )}</summary><div class="pt-faq__answer">${escapeAttr(
          String(item.answer ?? ''),
        )}</div></details>`,
    )
    .join('');

  return `${heading}<div class="pt-faq">${list}</div>`;
}

/** The YouTube id from any of the address forms people paste. */
function youtubeId(url: string): string | null {
  const patterns = [
    /[?&]v=([a-zA-Z0-9_-]{11})/, // watch?v=…
    /youtu\.be\/([a-zA-Z0-9_-]{11})/, // youtu.be/…
    /\/embed\/([a-zA-Z0-9_-]{11})/, // /embed/…
    /\/shorts\/([a-zA-Z0-9_-]{11})/, // /shorts/…
  ];
  for (const re of patterns) {
    const m = re.exec(url);
    if (m) return m[1];
  }
  return null;
}

function renderYouTube(value: Record<string, unknown>): string {
  const url = typeof value.url === 'string' ? value.url : '';
  const id = youtubeId(url);
  if (!id) return '';

  const title = escapeAttr(typeof value.title === 'string' ? value.title : 'YouTube video');
  // nocookie: YouTube does not set tracking cookies until the viewer presses
  // play, which keeps an ordinary page view from reporting the reader.
  const src = `https://www.youtube-nocookie.com/embed/${id}`;

  return (
    `<figure class="pt-video"><div class="pt-video__frame">` +
    `<iframe src="${escapeAttr(src)}" title="${title}" loading="lazy" allowfullscreen ` +
    `allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture" ` +
    `referrerpolicy="strict-origin-when-cross-origin"></iframe>` +
    `</div><figcaption>${title}</figcaption></figure>`
  );
}

/**
 * Services whose embeds we are willing to run in an iframe. An iframe from
 * anywhere else is dropped: an iframe is a whole foreign page with its own
 * scripts, so this list — not the sanitiser's tag rules — is what actually
 * limits what an embed can do.
 */
const ALLOWED_IFRAME_HOSTS = [
  'www.youtube.com',
  'www.youtube-nocookie.com',
  'youtube.com',
  'youtube-nocookie.com',
  'player.vimeo.com',
  'www.google.com', // Maps
  'maps.google.com',
  'www.facebook.com',
  'web.facebook.com',
  'docs.google.com', // Forms, published sheets
  'calendar.google.com',
  'open.spotify.com',
];

/**
 * Inline styles an embed may keep. Style cannot execute script in any browser
 * we support, but it can cover the page or fake site chrome, so this stays
 * narrow: sizing and simple typography only — no position, no z-index.
 */
const ALLOWED_STYLES: Record<string, RegExp[]> = {
  width: [/^\d+(\.\d+)?(px|em|rem|%|vw)$/],
  'max-width': [/^\d+(\.\d+)?(px|em|rem|%|vw)$/],
  height: [/^\d+(\.\d+)?(px|em|rem|%|vh)$/],
  'text-align': [/^(left|right|center|justify)$/],
  'font-weight': [/^(normal|bold|[1-9]00)$/],
  'font-style': [/^(normal|italic)$/],
  margin: [/^[\d.\s a-z%]+$/],
  padding: [/^[\d.\s a-z%]+$/],
  border: [/^[\d.\s a-z#%(),]+$/],
  color: [/^#[0-9a-fA-F]{3,8}$|^rgba?\([\d\s,.%]+\)$/],
  'background-color': [/^#[0-9a-fA-F]{3,8}$|^rgba?\([\d\s,.%]+\)$/],
};

/** Admin-pasted HTML, with everything executable removed. */
function renderHtmlEmbed(value: Record<string, unknown>): string {
  const code = typeof value.code === 'string' ? value.code : '';
  if (!code.trim()) return '';

  const clean = sanitizeHtml(code, {
    allowedTags: [
      ...sanitizeHtml.defaults.allowedTags.filter((t) => t !== 'script' && t !== 'style'),
      'img',
      'figure',
      'figcaption',
      'iframe',
      'h1',
      'h2',
      'section',
      'article',
      'picture',
      'source',
      'video',
      'audio',
    ],
    allowedAttributes: {
      '*': ['class', 'id', 'style', 'title', 'lang', 'dir'],
      a: ['href', 'name', 'target', 'rel'],
      img: ['src', 'srcset', 'alt', 'width', 'height', 'loading', 'decoding'],
      iframe: [
        'src',
        'width',
        'height',
        'allow',
        'allowfullscreen',
        'loading',
        'referrerpolicy',
        'frameborder',
      ],
      video: ['src', 'controls', 'poster', 'width', 'height'],
      audio: ['src', 'controls'],
      source: ['src', 'srcset', 'type', 'media'],
      td: ['colspan', 'rowspan'],
      th: ['colspan', 'rowspan', 'scope'],
    },
    allowedStyles: { '*': ALLOWED_STYLES },
    // Only these may appear in href/src — this is what blocks javascript: URLs.
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesAppliedToAttributes: ['href', 'src', 'cite'],
    allowedIframeHostnames: ALLOWED_IFRAME_HOSTS,
    allowProtocolRelative: false,
    // An iframe whose src was rejected above would otherwise survive as an
    // empty grey box on the page. Drop it, so a blocked embed shows nothing
    // at all — which is what the field description promises.
    exclusiveFilter: (frame) => frame.tag === 'iframe' && !frame.attribs.src,
    // A link opening a new tab must not hand the opener to the other site.
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: attribs.target
          ? { ...attribs, rel: 'noopener noreferrer' }
          : attribs,
      }),
    },
  });

  if (!clean.trim()) return '';
  // Wrapped so an over-wide embed scrolls inside its own box rather than
  // stretching the whole page sideways on a phone.
  return `<div class="pt-html">${clean}</div>`;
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
        fileDownload: ({ value }) => renderFileDownload(value),
        contentTable: ({ value }) => renderTable(value),
        faqList: ({ value }) => renderFaq(value),
        youtubeEmbed: ({ value }) => renderYouTube(value),
        htmlEmbed: ({ value }) => renderHtmlEmbed(value),
      },
    },
  });
}
