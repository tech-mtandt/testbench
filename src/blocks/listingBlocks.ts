import type { Block } from 'payload'

/**
 * Blocks editors can insert in a listing's Bottom content (rich text), for layouts plain rich
 * text can't do. Rendered by src/ui/Products/ListingBottom.tsx.
 */

/** Two or three side-by-side cards (image, heading, text), e.g. "Articulated or telescopic?". */
export const ComparisonCards: Block = {
  slug: 'comparisonCards',
  labels: { singular: 'Comparison cards', plural: 'Comparison cards' },
  fields: [
    {
      name: 'cards',
      type: 'array',
      minRows: 2,
      maxRows: 3,
      required: true,
      admin: { description: 'Side by side on desktop, one under the other on phones.' },
      fields: [
        { name: 'image', type: 'upload', relationTo: 'media' },
        { name: 'heading', type: 'text', required: true },
        { name: 'text', type: 'textarea' },
      ],
    },
  ],
}

/** A yellow button: opens the quote form, or goes to a page. */
export const ButtonBlock: Block = {
  slug: 'button',
  labels: { singular: 'Button', plural: 'Buttons' },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'label', type: 'text', required: true, defaultValue: 'Get a quote' },
        {
          name: 'action',
          type: 'select',
          required: true,
          defaultValue: 'quote',
          options: [
            { label: 'Open the quote form', value: 'quote' },
            { label: 'Go to a page', value: 'link' },
          ],
        },
      ],
    },
    {
      name: 'href',
      type: 'text',
      label: 'Page address',
      admin: {
        condition: (_, siblingData) => siblingData?.action === 'link',
        description: 'A path on this site (/aerial-work-platforms/boom-lifts/rent) or a full URL.',
      },
    },
  ],
}
