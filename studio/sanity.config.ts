import { buildLegacyTheme, defineConfig, type DocumentBadgeProps } from 'sanity';
import { structureTool, type StructureResolver } from 'sanity/structure';
import { defineLocations, presentationTool } from 'sanity/presentation';
import { visionTool } from '@sanity/vision';
import {
  CalendarIcon,
  CheckmarkCircleIcon,
  CogIcon,
  DocumentIcon,
  DocumentTextIcon,
  EditIcon,
  EnvelopeIcon,
  ImagesIcon,
  SparkleIcon,
  TagIcon,
  TranslateIcon,
  UserIcon,
} from '@sanity/icons';
import { schemaTypes } from './schemas';

const projectId = process.env.SANITY_STUDIO_PROJECT_ID ?? 'unconfigured';
const dataset = process.env.SANITY_STUDIO_DATASET ?? 'production';
const apiVersion = '2026-06-01';

// The live site, shown beside the editor by the Presentation tool. Override
// with SANITY_STUDIO_PREVIEW_URL to point a local Studio at localhost.
const SITE_URL = process.env.SANITY_STUDIO_PREVIEW_URL ?? 'https://www.ballroom.mn';

// siteSettings is a singleton; registrationRequest is created only via the
// website form — both are kept out of the "new document" menu.
const HIDDEN_FROM_CREATE = [
  'siteSettings',
  'pageContent',
  'registrationRequest',
  'dancerRegistrationRequest',
];

// Federation colors, matching the website (see src/styles/global.css).
// accent-700 (#0b6ea8), not the decorative accent-500 — Studio puts white text
// on these fills, and #4db2ec is only 2.36:1 against white.
const theme = buildLegacyTheme({
  '--brand-primary': '#0b6ea8',
  '--default-button-primary-color': '#0b6ea8',
  '--main-navigation-color': '#000000',
  '--main-navigation-color--inverted': '#ffffff',
  '--focus-color': '#0b6ea8',
});

const structure: StructureResolver = (S) =>
  S.list()
    .title('Content')
    .items([
      S.listItem()
        .title('Site settings')
        .id('siteSettings')
        .icon(CogIcon)
        .child(S.document().schemaType('siteSettings').documentId('siteSettings')),
      S.listItem()
        .title('Page text')
        .id('pageContent')
        .icon(EditIcon)
        .child(S.document().schemaType('pageContent').documentId('pageContent')),
      S.divider(),

      // Free-form pages an admin creates themselves ("About us", "Rules").
      // Above News because it is the section people look for when they want
      // to add something new to the site.
      S.listItem()
        .title('Pages')
        .icon(DocumentIcon)
        .child(
          S.documentTypeList('page')
            .title('Pages')
            .defaultOrdering([{ field: 'title.mn', direction: 'asc' }]),
        ),

      S.listItem()
        .title('News')
        .icon(DocumentTextIcon)
        .child(
          S.list()
            .title('News')
            .items([
              S.listItem()
                .title('All articles')
                .icon(DocumentTextIcon)
                .child(
                  S.documentTypeList('newsArticle')
                    .title('All articles')
                    .defaultOrdering([{ field: 'publishedAt', direction: 'desc' }]),
                ),
              S.listItem()
                .title('By category')
                .icon(TagIcon)
                .child(
                  S.documentTypeList('newsCategory')
                    .title('Pick a category')
                    .child((categoryId) =>
                      S.documentList()
                        .title('Articles')
                        .apiVersion(apiVersion)
                        .filter('_type == "newsArticle" && category._ref == $categoryId')
                        .params({ categoryId })
                        .defaultOrdering([{ field: 'publishedAt', direction: 'desc' }]),
                    ),
                ),
              S.divider(),
              S.documentTypeListItem('newsCategory').title('Categories').icon(TagIcon),
            ]),
        ),

      S.listItem()
        .title('Events')
        .icon(CalendarIcon)
        .child(
          S.list()
            .title('Events')
            .items([
              S.listItem()
                .title('Schedule (upcoming first)')
                .icon(CalendarIcon)
                .child(
                  S.documentList()
                    .title('Schedule')
                    .apiVersion(apiVersion)
                    .filter('_type == "event" && type == "schedule"')
                    .defaultOrdering([{ field: 'date', direction: 'asc' }])
                    .initialValueTemplates([S.initialValueTemplateItem('event-schedule')])
                    .canHandleIntent(S.documentTypeList('event').getCanHandleIntent()),
                ),
              S.listItem()
                .title('Results (newest first)')
                .icon(SparkleIcon)
                .child(
                  S.documentList()
                    .title('Results')
                    .apiVersion(apiVersion)
                    .filter('_type == "event" && type == "result"')
                    .defaultOrdering([{ field: 'date', direction: 'desc' }])
                    .initialValueTemplates([S.initialValueTemplateItem('event-result')])
                    .canHandleIntent(S.documentTypeList('event').getCanHandleIntent()),
                ),
              S.divider(),
              S.listItem()
                .title('All events')
                .icon(CalendarIcon)
                .child(
                  S.documentTypeList('event')
                    .title('All events')
                    .defaultOrdering([{ field: 'date', direction: 'desc' }]),
                ),
            ]),
        ),

      S.listItem()
        .title('Dancers')
        .icon(UserIcon)
        .child(
          S.list()
            .title('Dancers')
            .items([
              S.listItem()
                .title('Currently competing')
                .icon(UserIcon)
                .child(
                  S.documentList()
                    .title('Currently competing')
                    .apiVersion(apiVersion)
                    .filter('_type == "dancer" && isActive != false')
                    .defaultOrdering([{ field: 'lastName', direction: 'asc' }])
                    .canHandleIntent(S.documentTypeList('dancer').getCanHandleIntent()),
                ),
              S.listItem()
                .title('Inactive')
                .icon(UserIcon)
                .child(
                  S.documentList()
                    .title('Inactive')
                    .apiVersion(apiVersion)
                    .filter('_type == "dancer" && isActive == false')
                    .defaultOrdering([{ field: 'lastName', direction: 'asc' }]),
                ),
              S.divider(),
              S.listItem()
                .title('All dancers')
                .icon(UserIcon)
                .child(
                  S.documentTypeList('dancer')
                    .title('All dancers')
                    .defaultOrdering([{ field: 'lastName', direction: 'asc' }]),
                ),
            ]),
        ),
      S.listItem()
        .title('Gallery')
        .icon(ImagesIcon)
        .child(
          S.documentTypeList('galleryImage')
            .title('Gallery')
            .defaultOrdering([{ field: 'order', direction: 'asc' }]),
        ),

      // Everything on the site is bilingual, but the English value is optional —
      // the /en pages fall back to Mongolian when it is empty. These lists show
      // exactly what is still untranslated so nobody has to hunt for it.
      S.listItem()
        .title('Needs English translation')
        .icon(TranslateIcon)
        .child(
          S.list()
            .title('Needs English translation')
            .items([
              S.listItem()
                .title('News articles')
                .icon(DocumentTextIcon)
                .child(
                  S.documentList()
                    .title('Articles without English')
                    .apiVersion(apiVersion)
                    .filter('_type == "newsArticle" && (!defined(title.en) || !defined(body.en))')
                    .defaultOrdering([{ field: 'publishedAt', direction: 'desc' }]),
                ),
              S.listItem()
                .title('Events')
                .icon(CalendarIcon)
                .child(
                  S.documentList()
                    .title('Events without English')
                    .apiVersion(apiVersion)
                    .filter('_type == "event" && !defined(title.en)')
                    .defaultOrdering([{ field: 'date', direction: 'desc' }]),
                ),
              S.listItem()
                .title('News categories')
                .icon(TagIcon)
                .child(
                  S.documentList()
                    .title('Categories without English')
                    .apiVersion(apiVersion)
                    .filter('_type == "newsCategory" && !defined(title.en)'),
                ),
              S.listItem()
                .title('Gallery captions')
                .icon(ImagesIcon)
                .child(
                  S.documentList()
                    .title('Captions without English')
                    .apiVersion(apiVersion)
                    .filter('_type == "galleryImage" && defined(caption) && !defined(caption.en)'),
                ),
            ]),
        ),
      S.divider(),

      S.listItem()
        .title('Club registrations')
        .icon(EnvelopeIcon)
        .child(
          S.list()
            .title('Club registrations')
            .items([
              S.listItem()
                .title('New — needs review')
                .icon(EnvelopeIcon)
                .child(
                  S.documentList()
                    .title('New club requests')
                    .apiVersion(apiVersion)
                    .filter('_type == "registrationRequest" && status == "new"')
                    .defaultOrdering([{ field: 'submittedAt', direction: 'desc' }]),
                ),
              S.listItem()
                .title('Reviewed')
                .icon(CheckmarkCircleIcon)
                .child(
                  S.documentList()
                    .title('Reviewed club requests')
                    .apiVersion(apiVersion)
                    .filter('_type == "registrationRequest" && status == "reviewed"')
                    .defaultOrdering([{ field: 'submittedAt', direction: 'desc' }]),
                ),
              S.divider(),
              S.listItem()
                .title('All club requests')
                .icon(EnvelopeIcon)
                .child(
                  S.documentTypeList('registrationRequest')
                    .title('All club requests')
                    .defaultOrdering([{ field: 'submittedAt', direction: 'desc' }]),
                ),
            ]),
        ),
      S.listItem()
        .title('Dancer registrations')
        .icon(UserIcon)
        .child(
          S.list()
            .title('Dancer registrations')
            .items([
              S.listItem()
                .title('New — needs review')
                .icon(UserIcon)
                .child(
                  S.documentList()
                    .title('New dancer requests')
                    .apiVersion(apiVersion)
                    .filter('_type == "dancerRegistrationRequest" && status == "new"')
                    .defaultOrdering([{ field: 'submittedAt', direction: 'desc' }]),
                ),
              S.listItem()
                .title('Reviewed')
                .icon(CheckmarkCircleIcon)
                .child(
                  S.documentList()
                    .title('Reviewed dancer requests')
                    .apiVersion(apiVersion)
                    .filter('_type == "dancerRegistrationRequest" && status == "reviewed"')
                    .defaultOrdering([{ field: 'submittedAt', direction: 'desc' }]),
                ),
              S.divider(),
              S.listItem()
                .title('All dancer requests')
                .icon(UserIcon)
                .child(
                  S.documentTypeList('dancerRegistrationRequest')
                    .title('All dancer requests')
                    .defaultOrdering([{ field: 'submittedAt', direction: 'desc' }]),
                ),
            ]),
        ),
    ]);

export default defineConfig({
  name: 'default',
  title: 'Dancesport MN — Admin',
  projectId,
  dataset,
  theme,
  // Vision is a raw GROQ query console — useful while developing, confusing
  // in the deployed Studio, which is used by non-technical admins. `sanity
  // deploy` builds in production mode, so it appears only in `npm run dev`.
  plugins: [
    structureTool({ structure }),
    // Puts the real website beside the editor, and knows which address each
    // document corresponds to, so "Open preview" lands on the right page
    // instead of the homepage.
    //
    // It shows the PUBLISHED page: the site renders from published content,
    // so a draft an editor has not published yet will not appear here.
    presentationTool({
      previewUrl: SITE_URL,
      resolve: {
        locations: {
          page: defineLocations({
            select: { title: 'title.mn', slug: 'slug.current' },
            resolve: (doc) => ({
              locations: doc?.slug
                ? [{ title: doc?.title ?? 'Page', href: `/${doc.slug}` }]
                : [],
            }),
          }),
          newsArticle: defineLocations({
            select: { title: 'title.mn', slug: 'slug.current' },
            resolve: (doc) => ({
              locations: doc?.slug
                ? [
                    { title: doc?.title ?? 'Article', href: `/news/${doc.slug}` },
                    { title: 'News list', href: '/news' },
                  ]
                : [],
            }),
          }),
          dancer: defineLocations({
            select: { firstName: 'firstName', lastName: 'lastName', slug: 'slug.current' },
            resolve: (doc) => ({
              locations: doc?.slug
                ? [
                    {
                      title: [doc?.lastName, doc?.firstName].filter(Boolean).join(' ') || 'Dancer',
                      href: `/dancers/${doc.slug}`,
                    },
                    { title: 'Dancers', href: '/dancers' },
                  ]
                : [],
            }),
          }),
          event: defineLocations({
            select: { title: 'title.mn', type: 'type' },
            resolve: (doc) => ({
              locations: [
                { title: doc?.title ?? 'Event', href: doc?.type === 'result' ? '/results' : '/calendar' },
              ],
            }),
          }),
          // Header, footer and page copy show on every page; the homepage is
          // the most useful single place to look at a change to them.
          siteSettings: defineLocations({
            select: { _id: '_id' },
            resolve: () => ({ locations: [{ title: 'Home', href: '/' }] }),
          }),
          pageContent: defineLocations({
            select: { _id: '_id' },
            resolve: () => ({ locations: [{ title: 'Home', href: '/' }] }),
          }),
        },
      },
    }),
    ...(process.env.NODE_ENV === 'development' ? [visionTool()] : []),
  ],
  schema: {
    types: schemaTypes,
    templates: (prev) => [
      ...prev,
      {
        id: 'event-schedule',
        title: 'Scheduled competition',
        schemaType: 'event',
        value: { type: 'schedule' },
      },
      {
        id: 'event-result',
        title: 'Competition result',
        schemaType: 'event',
        value: { type: 'result' },
      },
    ],
  },
  document: {
    newDocumentOptions: (prev) =>
      prev.filter((item) => !HIDDEN_FROM_CREATE.includes(item.templateId)),
    badges: (prev, context) => {
      if (context.schemaType === 'registrationRequest' || context.schemaType === 'dancerRegistrationRequest') {
        return [
          ...prev,
          (props: DocumentBadgeProps) => {
            const doc = (props.draft ?? props.published) as { status?: string } | null;
            const status = doc?.status;
            if (status === 'new') return { label: 'Needs review', color: 'warning' as const };
            if (status === 'reviewed') return { label: 'Reviewed', color: 'success' as const };
            return null;
          },
        ];
      }
      return prev;
    },
  },
});
