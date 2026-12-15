import { defineField, defineType } from 'sanity';
import { DocumentIcon } from '@sanity/icons';

/**
 * A free-form page an admin creates without a developer — "About us", "Rules",
 * "Contact", "History". It gets its own address (/about, /rules) and can be
 * added to the menu from Site settings.
 *
 * Unlike the fixed pages, nothing about this one lives in the code: the title,
 * address and whole body come from here.
 */

/**
 * Addresses the site already uses. A page with one of these slugs would never
 * be reachable, because the built-in route wins — so the slug is rejected
 * rather than silently creating a page nobody can open.
 */
const RESERVED_SLUGS = [
  'news',
  'calendar',
  'results',
  'dancers',
  'register',
  'admin',
  'api',
  'en',
  '404',
  'sitemap.xml',
  'robots.txt',
  'favicon.ico',
  'favicon.svg',
];

export const page = defineType({
  name: 'page',
  title: 'Page',
  type: 'document',
  icon: DocumentIcon,
  // Deliberately no field groups: everything an admin needs is on one screen,
  // in the order they think about it — title, address, intro, content.
  fields: [
    defineField({
      name: 'title',
      title: 'Page title',
      description: 'Shown as the heading at the top of the page, and in the browser tab.',
      type: 'localeString',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      title: 'Web address',
      description:
        'The address of this page. Click "Generate" after writing the title — e.g. "about-us" ' +
        'gives ballroom.mn/about-us. ⚠ Avoid changing it after publishing: existing links stop working.',
      type: 'slug',
      options: {
        source: 'title.mn',
        maxLength: 96,
        // Keep it a single path segment: a slash here would produce an address
        // the site cannot serve.
        slugify: (input) =>
          input
            .toLowerCase()
            .trim()
            .replace(/\s+/g, '-')
            .replace(/[^a-z0-9-]/g, '')
            // Collapse runs and trim the ends, so a stray space in the title
            // cannot leave an address like "about-us-".
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '')
            .slice(0, 96),
      },
      validation: (rule) =>
        rule
          .required()
          .error('Click "Generate" to create the web address')
          .custom((value) => {
            const current = value?.current;
            if (!current) return true;
            if (RESERVED_SLUGS.includes(current)) {
              return `"${current}" is already used by a built-in page. Pick another address.`;
            }
            if (current.includes('/')) {
              return 'The address cannot contain a slash — use a single word, e.g. "about-us".';
            }
            return true;
          }),
    }),
    defineField({
      name: 'lead',
      title: 'Short intro',
      description:
        'Optional. One or two lines shown under the title, and used as the page’s description in ' +
        'search results.',
      type: 'localeText',
    }),
    defineField({
      name: 'body',
      title: 'Page content',
      description: 'Headings, paragraphs, lists, links and images.',
      type: 'localeBlockContent',
      validation: (rule) => rule.required(),
    }),
  ],
  orderings: [
    { title: 'Title A–Z', name: 'titleAsc', by: [{ field: 'title.mn', direction: 'asc' }] },
  ],
  preview: {
    select: { title: 'title.mn', slug: 'slug.current' },
    prepare({ title, slug }) {
      return { title, subtitle: slug ? `/${slug}` : '(no address yet)' };
    },
  },
});
