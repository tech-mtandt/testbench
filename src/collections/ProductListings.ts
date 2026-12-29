import type { CollectionBeforeChangeHook, CollectionConfig } from 'payload'
import { BlocksFeature, EXPERIMENTAL_TableFeature, HeadingFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { ButtonBlock, ComparisonCards } from '../blocks/listingBlocks'
import { listingHref, subcategorySlug } from '../content/urls'

/**
 * Bottom content editor: the default tools with H2–H4 only (the page has its own H1), tables,
 * and the Comparison cards and Button blocks.
 */
const bottomEditor = lexicalEditor({
  features: ({ defaultFeatures }) => [
    ...defaultFeatures.filter((f) => f.key !== 'heading'),
    HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
    EXPERIMENTAL_TableFeature(),
    BlocksFeature({ blocks: [ComparisonCards, ButtonBlock] }),
  ],
})

/** Keep `path` (the public URL, used for the SEO preview and admin list) in sync. */
const setPath: CollectionBeforeChangeHook = async ({ data, originalDoc, req }) => {
  const mode = data.mode ?? originalDoc?.mode
  const sub = data.subcategory ?? originalDoc?.subcategory
  const rel = data.productCategory ?? originalDoc?.productCategory
  const catId = rel && typeof rel === 'object' ? rel.id : rel
  if (!mode || !sub || !catId) return data
  try {
    const cat = await req.payload.findByID({ collection: 'product-categories', id: catId, depth: 0, req })
    if (cat?.slug) data.path = listingHref(mode === 'buy' ? 'buy' : 'rental', cat.slug, subcategorySlug(sub))
  } catch {
    /* category missing; leave path as is */
  }
  return data
}

/** One buy or rent listing page per subcategory: /<category>/<subcategory>/<buy|rent>. */
export const ProductListings: CollectionConfig = {
  slug: 'product-listings',
  labels: { singular: 'Product Listing', plural: 'Product Listings' },
  admin: {
    group: 'Products',
    useAsTitle: 'title',
    defaultColumns: ['title', 'mode', 'path', 'updatedAt'],
    description:
      "Listing pages with filters: /<category>/<subcategory>/buy and /<category>/<subcategory>/rent. They list every product of the range that is available to buy (or rent), smallest working height first.",
  },
  access: {
    read: () => true,
  },
  hooks: {
    beforeChange: [setPath],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Listing',
          fields: [
            { name: 'title', type: 'text', required: true, admin: { description: 'Page heading' } },
            { name: 'description', type: 'textarea', admin: { description: 'Paragraph under the heading' } },
            {
              name: 'products',
              type: 'relationship',
              relationTo: 'products',
              hasMany: true,
              // Listings fill themselves from the products' Available to buy/rent (src/content/products.ts).
              admin: { hidden: true },
            },
            {
              name: 'sorts',
              type: 'array',
              label: 'Sort options',
              labels: { singular: 'Sort option', plural: 'Sort options' },
              admin: { initCollapsed: true, description: 'Choices in the "Sort by" dropdown; the first is the default' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'label', type: 'text', required: true },
                    {
                      name: 'field',
                      type: 'select',
                      required: true,
                      label: 'Sort by',
                      options: [
                        { label: 'Working height', value: 'working_height' },
                        { label: 'Machine weight', value: 'machine_weight' },
                        { label: 'Max lifting capacity', value: 'mhe_maxliftingcapacity' },
                        { label: 'Max lifting height', value: 'mhe_maxliftingheight' },
                        { label: 'Stowed width (no data, keeps order)', value: 'stowed_dimensions' },
                      ],
                    },
                    {
                      name: 'dir',
                      type: 'select',
                      required: true,
                      label: 'Direction',
                      defaultValue: 'desc',
                      options: [
                        { label: 'Highest first', value: 'desc' },
                        { label: 'Lowest first', value: 'asc' },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              name: 'columns',
              type: 'text',
              hasMany: true,
              admin: { description: 'Spec column names of this listing (reference only)' },
            },
          ],
        },
        {
          label: 'Below the products',
          description:
            'Shown under the page numbers, in the product column, on the first page only (hidden once a visitor filters or moves to page 2). Empty fields are hidden. Each Buy and Rent listing has its own.',
          fields: [
            {
              name: 'bottomContent',
              type: 'richText',
              label: 'Bottom content',
              editor: bottomEditor,
              admin: {
                description:
                  'Comparison table, buying advice, price factors… Start each section with an H2. Bullet lists show in two columns with yellow markers. Add Comparison cards or a Button with the + block menu.',
              },
            },
            {
              name: 'faqs',
              type: 'array',
              label: 'FAQs',
              labels: { singular: 'FAQ', plural: 'FAQs' },
              admin: {
                initCollapsed: true,
                description: 'Shown below the Bottom content as "Frequently asked questions", and given to Google as FAQ data.',
              },
              fields: [
                { name: 'question', type: 'text', required: true },
                { name: 'answer', type: 'richText', required: true },
              ],
            },
          ],
        },
      ],
    },
    {
      name: 'mode',
      type: 'select',
      required: true,
      index: true,
      options: [
        { label: 'Buy', value: 'buy' },
        { label: 'Rent', value: 'rental' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'productCategory',
      type: 'relationship',
      relationTo: 'product-categories',
      required: true,
      label: 'Category',
      admin: { position: 'sidebar' },
    },
    {
      name: 'subcategory',
      type: 'text',
      required: true,
      index: true,
      admin: { position: 'sidebar', description: "The subcategory's slug, as listed on its category (e.g. scissor-lift, not scissor-lifts)" },
    },
    {
      name: 'path',
      type: 'text',
      admin: { position: 'sidebar', readOnly: true, description: 'Page URL (set automatically)' },
    },
    {
      name: 'metaKeywords',
      type: 'text',
      label: 'SEO keywords',
      admin: { position: 'sidebar', description: 'Comma-separated meta keywords' },
    },
  ],
}
