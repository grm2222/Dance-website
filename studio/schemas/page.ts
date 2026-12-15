import { defineField, defineType } from 'sanity';
import { DocumentIcon } from '@sanity/icons';
import { AutoSlugInput, slugifyTitle } from '../components/AutoSlugInput';

interface LocaleTitle {
  mn?: string;
  en?: string;
}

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
        'Written automatically from the English title — e.g. "About us" gives ' +
        'ballroom.mn/about-us. You can type your own instead. ' +
        '\u26a0 Avoid changing it after publishing: existing links stop working.',
      type: 'slug',
      components: { input: AutoSlugInput },
      options: {
        // English, because the address must be Latin letters. A page titled
        // only in Mongolian is transliterated rather than left blank.
        source: (doc: Record<string, any>) =>
          (doc?.title as LocaleTitle)?.en || (doc?.title as LocaleTitle)?.mn || '',
        maxLength: 96,
        slugify: slugifyTitle,
        // Two pages answering on one address: the second would be unreachable.
        isUnique: async (slug, context) => {
          const { document, getClient } = context;
          if (!document?._id || !slug) return true;
          const id = document._id.replace(/^drafts\./, '');
          const taken = await getClient({ apiVersion: '2026-06-01' }).fetch<boolean>(
            `defined(*[_type == "page" && slug.current == $slug && !(_id in [$id, "drafts." + $id])][0]._id)`,
            { slug, id },
          );
          return !taken;
        },
      },
      validation: (rule) =>
        rule
          .required()
          .error('A web address is needed — write the English title and it appears')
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
