import { defineField, defineType } from 'sanity';
import { ImageIcon } from '@sanity/icons';

/**
 * An image placed inside a page or article body.
 *
 * Beyond the picture itself an editor chooses how it sits in the text, which
 * is the difference between a page that reads like a document and one that
 * reads like a layout. The options are deliberately few: each one is a
 * arrangement the stylesheet already knows how to make work on a phone.
 */
export const bodyImage = defineType({
  name: 'bodyImage',
  title: 'Image',
  // The icon is what gives the editor a visible Image button in the
  // toolbar, instead of hiding it inside the insert menu.
  icon: ImageIcon,
  type: 'image',
  options: { hotspot: true },
  fields: [
    defineField({
      name: 'layout',
      title: 'Position',
      description: 'How the image sits in the text. On phones every option becomes full width.',
      type: 'string',
      initialValue: 'full',
      options: {
        layout: 'radio',
        list: [
          { title: 'Full width', value: 'full' },
          { title: 'Left — one third, text beside it', value: 'left' },
          { title: 'Right — one third, text beside it', value: 'right' },
          { title: 'Centred — half width', value: 'half' },
        ],
      },
    }),
    defineField({
      name: 'alt',
      title: 'Alternative text',
      description: 'Short description of the photo, for blind readers and search engines.',
      type: 'string',
      validation: (rule) =>
        rule.required().warning('Add a short photo description — it helps blind readers and Google'),
    }),
    defineField({
      name: 'caption',
      title: 'Caption',
      description: 'Optional. Shown in small text under the image.',
      type: 'string',
    }),
  ],
  preview: {
    select: { media: 'asset', alt: 'alt', caption: 'caption', layout: 'layout' },
    prepare({ media, alt, caption, layout }) {
      return {
        title: caption || alt || 'Image',
        subtitle: layout && layout !== 'full' ? `Position: ${layout}` : 'Full width',
        media,
      };
    },
  },
});
