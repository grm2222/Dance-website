import { defineArrayMember, defineField, defineType } from 'sanity';
import { CodeIcon, DocumentPdfIcon, HelpCircleIcon, PlayIcon, ThListIcon } from '@sanity/icons';

/**
 * Blocks an editor can drop into a page or article body.
 *
 * Deliberately only four, and each one exists because rich text genuinely
 * cannot express it — not because it might be nice to have. Sanity's own
 * guidance is to keep this set small: a long list of blocks produces
 * inconsistent pages and a schema nobody can maintain.
 *
 * Every block carries a `preview`, so the body reads as a list of recognisable
 * things in the Studio rather than a column of "Object".
 */

/** A PDF or document to download — competition rules, entry forms, regulations. */
export const fileDownload = defineType({
  name: 'fileDownload',
  title: 'File download',
  type: 'object',
  icon: DocumentPdfIcon,
  fields: [
    defineField({
      name: 'title',
      title: 'Link text',
      description: 'What the reader clicks, e.g. "Тэмцээний журам 2026".',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'description',
      title: 'Note',
      description: 'Optional one line under the link.',
      type: 'string',
    }),
    defineField({
      name: 'file',
      title: 'File',
      type: 'file',
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: { title: 'title', description: 'description' },
    prepare({ title, description }) {
      return { title: title || 'File download', subtitle: description || 'Download' };
    },
  },
});

/** A simple table — age groups, classification grades, entry fees. */
export const contentTable = defineType({
  name: 'contentTable',
  title: 'Table',
  type: 'object',
  icon: ThListIcon,
  fields: [
    defineField({
      name: 'caption',
      title: 'Table heading',
      description: 'Optional. Shown above the table.',
      type: 'string',
    }),
    defineField({
      name: 'hasHeader',
      title: 'First row is a header',
      description: 'Turn on when the first row holds column titles.',
      type: 'boolean',
      initialValue: true,
    }),
    defineField({
      name: 'rows',
      title: 'Rows',
      type: 'array',
      of: [
        defineArrayMember({
          name: 'row',
          title: 'Row',
          type: 'object',
          fields: [
            defineField({
              name: 'cells',
              title: 'Cells',
              description: 'One entry per column. Keep every row the same length.',
              type: 'array',
              of: [defineArrayMember({ type: 'string' })],
            }),
          ],
          preview: {
            select: { cells: 'cells' },
            prepare({ cells }) {
              const list = Array.isArray(cells) ? cells : [];
              return { title: list.join(' · ') || '(empty row)' };
            },
          },
        }),
      ],
      validation: (rule) => rule.min(1).error('Add at least one row'),
    }),
  ],
  preview: {
    select: { caption: 'caption', rows: 'rows' },
    prepare({ caption, rows }) {
      const count = Array.isArray(rows) ? rows.length : 0;
      return { title: caption || 'Table', subtitle: `${count} row(s)` };
    },
  },
});

/** Questions and answers — turns a long rules page into something scannable. */
export const faqList = defineType({
  name: 'faqList',
  title: 'Questions and answers',
  type: 'object',
  icon: HelpCircleIcon,
  fields: [
    defineField({
      name: 'heading',
      title: 'Heading',
      description: 'Optional. Shown above the questions.',
      type: 'string',
    }),
    defineField({
      name: 'items',
      title: 'Questions',
      type: 'array',
      of: [
        defineArrayMember({
          name: 'item',
          title: 'Question',
          type: 'object',
          fields: [
            defineField({
              name: 'question',
              title: 'Question',
              type: 'string',
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: 'answer',
              title: 'Answer',
              type: 'text',
              rows: 4,
              validation: (rule) => rule.required(),
            }),
          ],
          preview: {
            select: { title: 'question', subtitle: 'answer' },
          },
        }),
      ],
      validation: (rule) => rule.min(1).error('Add at least one question'),
    }),
  ],
  preview: {
    select: { heading: 'heading', items: 'items' },
    prepare({ heading, items }) {
      const count = Array.isArray(items) ? items.length : 0;
      return { title: heading || 'Questions and answers', subtitle: `${count} question(s)` };
    },
  },
});

/** A YouTube video — competition footage, interviews. */
export const youtubeEmbed = defineType({
  name: 'youtubeEmbed',
  title: 'YouTube video',
  type: 'object',
  icon: PlayIcon,
  fields: [
    defineField({
      name: 'url',
      title: 'YouTube address',
      description: 'Paste the address from the browser, e.g. https://www.youtube.com/watch?v=…',
      type: 'url',
      validation: (rule) =>
        rule
          .required()
          .uri({ scheme: ['http', 'https'] })
          .custom((value) => {
            if (!value) return true;
            return /youtube\.com|youtu\.be/.test(value)
              ? true
              : 'That is not a YouTube address';
          }),
    }),
    defineField({
      name: 'title',
      title: 'Video title',
      description: 'Used by screen readers, and shown as a caption.',
      type: 'string',
      validation: (rule) => rule.required().warning('A title helps blind readers'),
    }),
  ],
  preview: {
    select: { title: 'title', subtitle: 'url' },
    prepare({ title, subtitle }) {
      return { title: title || 'YouTube video', subtitle };
    },
  },
});

/**
 * Raw HTML, for the things no purpose-built block covers — an embedded map,
 * a third-party form, a widget from another service.
 *
 * The site strips anything executable before rendering it: scripts, event
 * handlers and javascript: URLs cannot survive, and an iframe is kept only if
 * it points at an approved service. So a mistake here can disarrange a page,
 * but it cannot run code against a visitor.
 */
export const htmlEmbed = defineType({
  name: 'htmlEmbed',
  title: 'HTML',
  type: 'object',
  icon: CodeIcon,
  fields: [
    defineField({
      name: 'code',
      title: 'HTML code',
      description:
        'Paste embed code from another service — a map, a form, a video. ' +
        'Scripts are removed, and an embed is only shown if it comes from an approved service. ' +
        'If nothing appears on the page after publishing, the code was not allowed.',
      type: 'text',
      rows: 10,
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: { code: 'code' },
    prepare({ code }) {
      const text = typeof code === 'string' ? code.replace(/\s+/g, ' ').trim() : '';
      return { title: 'HTML', subtitle: text.slice(0, 70) || 'empty' };
    },
  },
});
