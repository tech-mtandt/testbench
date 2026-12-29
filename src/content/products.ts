import { cache } from "react";
import type { CollectionSlug, PopulateType, SelectType, Where } from "payload";
import taxonomy from "@/content/scraped/product-categories.json";
import productsJson from "@/content/scraped/products.json";
import renamedProducts from "@/content/renamed-products.json";
import { addressSlug, cleanSlug } from "@/lib/slug";
import { cached, fileUrl, html, markCmsFailure, str } from "@/cms/read";
import { categorySegment, modernizeDeep, modernizeHref, subcategoryHref, subcategorySegment, subcategorySlug } from "@/content/urls";
import { payloadClient } from "@/lib/payload";
import type {
  Product as ProductDoc,
  ProductAttribute as AttributeDoc,
  ProductCategory as CategoryDoc,
  ProductListing as ListingDoc,
} from "@/payload-types";

/**
 * The standard-equipment catalogue: categories, listings, filter values and products.
 * Read from Payload (`product-categories`, `product-listings`, `product-attributes`,
 * `products` available to buy and/or rent), mapped back into the shape of the scraped JSON
 * (migration/scrape/extract_products.py), which stays the fallback until the content is
 * imported or when the database is unreachable.
 *
 * Caching: the taxonomy and a light product index (no description/feature HTML) are
 * cached as two entries; full product pages are cached per slug.
 */

export type Mode = "buy" | "rental";
export type Meta = { title?: string; description?: string; keywords?: string; image?: string | null };
export type Faq = { q: string; a: string };
export type Subcategory = {
  slug: string;
  name: string;
  html: string;
  button: { label: string; href?: string; choose?: boolean } | null;
  faqs: Faq[];
};
export type Category = {
  slug: string;
  title: string;
  intro: string;
  crumb: string;
  meta: Meta;
  subcategories: Subcategory[];
};
export type SortOption = { label: string; field: string; dir: string };
export type FacetKey = "condition" | "country" | "primaryType" | "powerType" | "application" | "industry" | "brand";
export type Product = {
  slug: string;
  legacyId: number | null;
  dbId: number | null;
  title: string;
  model: string;
  /** Available to buy / to rent: one page per machine, with a Buy | Rent switch when both. */
  buy: boolean;
  rent: boolean;
  /** Old addresses (slugs) that redirect here; `rent` ones open with Rent selected. */
  former: { slug: string; rent: boolean }[];
  /** The slug exactly as saved in the CMS, when it differs from `slug` (see cleanSlug). */
  storedSlug?: string;
  category: string | null;
  subcategory: string | null;
  categoryName: string;
  subcategoryName: string;
  image: string | null;
  gallery: string[];
  descriptionHtml: string;
  specs: [string, string][];
  featuresHtml: string;
  optionsHtml: string;
  applications: string[];
  download: string | null;
  charts: string[];
  related: string[];
  meta: Meta;
  row: [string, string][];
  facets: Partial<Record<FacetKey, string[]>>;
  num: Partial<Record<string, number>>;
};

/** A product of the scraped fallback catalogue, which has a separate page per buy/rent copy. */
export type ScrapedProduct = Omit<Product, "buy" | "rent" | "former"> & { mode: "buy" | "rent" };

/** A product as held in the catalogue index: no page-only HTML, plus plain text for search. */
export type CatalogProduct = Omit<
  Product,
  "descriptionHtml" | "featuresHtml" | "optionsHtml" | "gallery" | "applications" | "download" | "charts" | "meta"
> & { text: string };

/** What a listing row / card needs on the client. */
export type ProductSummary = Pick<
  Product,
  | "slug"
  | "title"
  | "model"
  | "image"
  | "row"
  | "facets"
  | "num"
  | "buy"
  | "rent"
  | "category"
  | "subcategory"
  | "categoryName"
  | "subcategoryName"
>;

export type Listing = {
  mode: Mode;
  category: Category;
  subcategory: Subcategory;
  title: string;
  description: string;
  columns: string[];
  sorts: SortOption[];
  meta: Meta;
  /** "Below the products" (admin): rich text as saved, rendered by ui/Products/ListingBottom. */
  bottom?: unknown;
  faqs?: { q: string; a: unknown }[];
  products: CatalogProduct[];
};

type RawListing = Omit<Listing, "mode" | "category" | "subcategory" | "products">;

type Taxonomy = {
  categories: Category[];
  aliases: Record<string, string>;
  listings: Record<string, RawListing>;
  facets: Record<FacetKey, Record<string, string>>;
};

export type Catalog = Taxonomy & {
  products: CatalogProduct[];
  bySlug: Map<string, CatalogProduct>;
};

const FACETS: FacetKey[] = ["condition", "country", "primaryType", "powerType", "application", "industry", "brand"];

// ---------- scraped JSON (fallback) ----------

const json = taxonomy as unknown as Taxonomy;
const jsonProducts = (productsJson as unknown as ScrapedProduct[]).map(
  ({ mode, ...p }): Product => ({ ...p, buy: mode === "buy", rent: mode === "rent", former: [] }),
);
const jsonBySlug = new Map(jsonProducts.map((p) => [p.slug, p]));

const strip = (h: string) => h.replace(/<[^>]+>/g, " ");

function toEntry(p: Product): CatalogProduct {
  const {
    descriptionHtml,
    featuresHtml: _f,
    optionsHtml: _o,
    gallery: _g,
    applications: _a,
    download: _d,
    charts: _c,
    meta: _m,
    ...rest
  } = p;
  return { ...rest, text: strip(descriptionHtml) };
}

// ---------- CMS -> JSON shape ----------

async function find<T>(
  collection: CollectionSlug,
  args: { where?: Where; sort?: string | string[]; depth?: number; select?: SelectType; populate?: PopulateType },
): Promise<T[] | null> {
  try {
    const payload = await payloadClient();
    const { docs } = await payload.find({ collection, limit: 0, pagination: false, depth: 1, ...args });
    return docs.length ? (docs as T[]) : null;
  } catch (err) {
    console.error(`[cms] collection "${collection}" read failed`, err);
    markCmsFailure();
    return null;
  }
}

const obj = <T>(v: number | T | null | undefined): T | null => (v && typeof v === "object" ? v : null);
const text = (v: unknown) => str(v) ?? undefined;
const facetId = (a: Pick<AttributeDoc, "id" | "legacyId">) => a.legacyId || `cms-${a.id}`;

// Populated relations only need a few fields.
const POPULATE = {
  "product-categories": { slug: true, title: true, subcategories: { slug: true, name: true } },
  "product-attributes": { legacyId: true },
  products: { slug: true },
} as PopulateType;

function mapProduct(d: ProductDoc): Product {
  const cat = obj(d.productCategory);
  const num: Partial<Record<string, number>> = {};
  const nums: [string, number | null | undefined][] = [
    ["working_height", d.workingHeight],
    ["machine_weight", d.machineWeight],
    ["mhe_maxliftingcapacity", d.maxLiftingCapacity],
    ["mhe_maxliftingheight", d.maxLiftingHeight],
  ];
  for (const [k, v] of nums) if (typeof v === "number") num[k] = v;
  const facets: Partial<Record<FacetKey, string[]>> = {};
  for (const key of FACETS) {
    const ids = (d.facets?.[key] ?? []).map((a) => obj(a)).flatMap((a) => (a ? [facetId(a)] : []));
    if (ids.length) facets[key] = ids;
  }
  const charts = (d.charts ?? []).map((c) => fileUrl(c.image)).filter((x): x is string => !!x);
  const chart = fileUrl(d.chartImage);
  return {
    slug: cleanSlug(d.slug),
    ...(cleanSlug(d.slug) !== d.slug ? { storedSlug: d.slug } : {}),
    legacyId: d.legacyId ?? null,
    dbId: d.id,
    title: d.title,
    model: d.modelNo ?? "",
    buy: !!d.forSale,
    rent: !!d.forRent,
    former: (d.formerSlugs ?? []).map((f) => ({ slug: cleanSlug(f.slug), rent: !!f.rent })),
    category: cat?.slug ?? null,
    // Editors may type the address form ("boom-lifts"): normalise to the slug ("boom-lift").
    subcategory: d.subcategory ? subcategorySlug(d.subcategory) : null,
    categoryName: cat?.title ?? "",
    subcategoryName: cat?.subcategories?.find((s) => s.slug === (d.subcategory && subcategorySlug(d.subcategory)))?.name ?? "",
    image: fileUrl(d.featuredImage),
    gallery: (d.gallery ?? []).map((g) => fileUrl(g.image)).filter((x): x is string => !!x),
    descriptionHtml: html(d.content),
    specs: (d.specifications ?? []).map((s) => [s.label, s.value]),
    featuresHtml: html(d.features),
    optionsHtml: html(d.optionsContent),
    applications: (d.applications ?? []).map((a) => a.application),
    download: fileUrl(d.downloads?.[0]?.file),
    charts: charts.length || !chart ? charts : [chart],
    related: (d.related ?? []).flatMap((r) => (obj(r)?.slug ? [cleanSlug(obj(r)!.slug)] : [])),
    meta: {
      title: text(d.meta?.title),
      description: text(d.meta?.description),
      keywords: text(d.metaKeywords),
      image: fileUrl(d.meta?.image),
    },
    row: (d.listingRow ?? []).map((r) => [r.label, r.value]),
    facets,
    num,
  };
}

function mapCategory(d: CategoryDoc): Category {
  return {
    slug: d.slug,
    title: d.title,
    intro: d.intro ?? "",
    crumb: d.crumb ?? "",
    meta: {
      title: text(d.meta?.title),
      description: text(d.meta?.description),
      // Empty string (not undefined) keeps today's empty keywords tag.
      keywords: d.metaKeywords ?? "",
      image: fileUrl(d.meta?.image),
    },
    subcategories: (d.subcategories ?? []).map((s) => ({
      slug: s.slug,
      name: s.name,
      html: html(s.html),
      button: s.button?.label
        ? {
            label: s.button.label,
            ...(str(s.button.href) ? { href: s.button.href! } : {}),
            ...(s.button.choose ? { choose: true } : {}),
          }
        : null,
      faqs: (s.faqs ?? []).map((f) => ({ q: f.q, a: html(f.a) })),
    })),
  };
}

function mapListing(d: ListingDoc): [string, RawListing] | null {
  const cat = obj(d.productCategory);
  if (!cat) return null;
  return [
    `${d.mode}/${cat.slug}/${subcategorySlug(d.subcategory)}`,
    {
      title: d.title,
      description: d.description ?? "",
      columns: d.columns ?? [],
      sorts: (d.sorts ?? []).map((s) => ({ label: s.label, field: s.field, dir: s.dir })),
      meta: {
        title: text(d.meta?.title),
        description: text(d.meta?.description),
        keywords: text(d.metaKeywords),
        image: fileUrl(d.meta?.image),
      },
      bottom: d.bottomContent ?? null,
      faqs: (d.faqs ?? []).map((f) => ({ q: f.question, a: f.answer })),
    },
  ];
}

// ---------- cached reads ----------

/**
 * Listing records. Their old hand-made product lists aren't read (listings fill themselves from
 * the products, see listingProducts). Until admin > Apply database updates has added the "Below
 * the products" fields (migration 20261229_120000_listing_bottom), reading them fails: the
 * listings are then read without them, so the pages keep their CMS headings meanwhile.
 */
async function readListings(): Promise<ListingDoc[] | null> {
  const args = {
    collection: "product-listings" as CollectionSlug,
    limit: 0,
    pagination: false,
    depth: 1,
    populate: { "product-categories": { slug: true } } as PopulateType,
  };
  try {
    const payload = await payloadClient();
    try {
      const { docs } = await payload.find({ ...args, select: { products: false } as SelectType });
      return docs.length ? (docs as unknown as ListingDoc[]) : null;
    } catch (err) {
      console.warn('[cms] product listings read without "Below the products" (run Apply database updates)', (err as Error).message);
      const { docs } = await payload.find({ ...args, select: { products: false, bottomContent: false, faqs: false } as SelectType });
      return docs.length ? (docs as unknown as ListingDoc[]) : null;
    }
  } catch (err) {
    console.error('[cms] collection "product-listings" read failed', err);
    markCmsFailure();
    return null;
  }
}

const readTaxonomy = cached(async (): Promise<Taxonomy> => {
  const [cats, attrs, lists] = await Promise.all([
    find<CategoryDoc>("product-categories", { depth: 0, sort: ["order", "id"] }),
    find<AttributeDoc>("product-attributes", { depth: 0, sort: "id" }),
    readListings(),
  ]);

  let categories = json.categories;
  let aliases = json.aliases;
  if (cats) {
    categories = cats.map(mapCategory);
    aliases = {};
    for (const c of cats) {
      aliases[c.slug] = c.slug;
      for (const a of c.aliases ?? []) aliases[a] = c.slug;
    }
  }

  let facets = json.facets;
  if (attrs) {
    facets = Object.fromEntries(FACETS.map((k) => [k, {}])) as Taxonomy["facets"];
    for (const a of attrs) facets[a.type][facetId(a)] = a.label;
  }

  const listings = lists
    ? Object.fromEntries(lists.map(mapListing).filter((x): x is [string, RawListing] => !!x))
    : json.listings;

  return { categories, aliases, listings, facets };
  // Key carries the shape version (listings gained bottom content and FAQs).
}, "products:taxonomy:v2");

/** On the site catalogue: available to buy or to rent (merged rent pages are neither). */
const LISTED: Where = { or: [{ forSale: { equals: true } }, { forRent: { equals: true } }] };

const readIndex = cached(async (): Promise<{ products: CatalogProduct[]; cms: boolean }> => {
  const docs = await find<ProductDoc>("products", {
    where: LISTED,
    sort: ["order", "id"],
    // Page-only content stays out of the index (see readProduct).
    select: {
      features: false,
      optionsContent: false,
      gallery: false,
      charts: false,
      downloads: false,
      applications: false,
      meta: false,
      standardFeatures: false,
      options: false,
    } as SelectType,
    populate: POPULATE,
  });
  if (!docs) return { products: jsonProducts.map(toEntry), cms: false };
  return { products: docs.map((d) => toEntry(mapProduct(d))), cms: true };
  // Cache keys carry the shape version: the data cache outlives deploys, and an entry from
  // before buy/rent became flags (mode), or before slugs were cleaned, would linger.
}, "products:index:v3");

const readProduct = cached(async (slug: string): Promise<Product | null> => {
  const docs = await find<ProductDoc>("products", {
    where: { and: [{ slug: { equals: slug } }, LISTED] },
    populate: POPULATE,
  });
  return docs?.[0] ? mapProduct(docs[0]) : null;
}, "products:detail:v3");

/** Taxonomy + product index, once per request. */
/**
 * Many CMS products have no category relation (and some no subcategory either), but every
 * product needs both for its address (/<category>/<subcategory>/<slug>). Fill the gaps from
 * the subcategory (its parent category), else from the scraped catalogue.
 */
function placeProduct<P extends Pick<Product, "slug" | "category" | "subcategory" | "categoryName" | "subcategoryName">>(
  p: P,
  categories: Category[],
): P {
  const scraped = jsonBySlug.get(p.slug);
  const subcategory = p.subcategory || scraped?.subcategory || null;
  const cat =
    categories.find((c) => c.slug === p.category) ??
    categories.find((c) => !!subcategory && c.subcategories.some((s) => s.slug === subcategory)) ??
    categories.find((c) => c.slug === scraped?.category) ??
    null;
  if (p.category === (cat?.slug ?? p.category) && p.subcategory === subcategory) return p;
  return {
    ...p,
    category: cat?.slug ?? p.category,
    subcategory,
    categoryName: p.categoryName || cat?.title || "",
    subcategoryName: p.subcategoryName || cat?.subcategories.find((s) => s.slug === subcategory)?.name || "",
  };
}

export const getCatalog = cache(async (): Promise<Catalog & { cms: boolean }> => {
  const [tax, idx] = await Promise.all([readTaxonomy(), readIndex()]);
  const products = idx.products.map((p) => placeProduct(p, tax.categories));
  return {
    ...tax,
    // Write-ups/FAQs saved with old-site catalogue links point at the current addresses.
    categories: modernizeDeep(tax.categories),
    ...idx,
    products,
    bySlug: new Map(products.map((p) => [p.slug, p])),
  };
});

// ---------- helpers ----------

export const getCategories = async () => (await getCatalog()).categories;
export const getFacetNames = async () => (await getCatalog()).facets;

const findCategory = (c: Catalog, slug: string) => c.categories.find((x) => x.slug === slug) ?? null;

export const getCategory = async (slug: string) => findCategory(await getCatalog(), slug);

export async function categoryAlias(slug: string) {
  const c = await getCatalog();
  return c.aliases[slug] ?? (findCategory(c, slug) ? slug : null);
}

/** Full product as stored (page content included). */
async function readProductPage(slug: string): Promise<Product | null> {
  const c = await getCatalog();
  if (!c.cms) return jsonBySlug.get(slug) ?? null;
  const entry = c.bySlug.get(slug);
  if (!entry) return null;
  // The index lists it, so a miss here is a failed read: fall back to the scraped copy.
  return (await readProduct(entry.storedSlug ?? slug)) ?? jsonBySlug.get(slug) ?? null;
}

/**
 * Products renamed in the October 2026 catalogue update (supplier names out of slugs,
 * renamed models), old slug -> new slug. The fallback catalogue already uses the new slugs;
 * the CMS does once the admin import task has run, so lookups try both directions.
 */
const renamedTo = renamedProducts as Record<string, string>;
const renamedFrom = Object.fromEntries(Object.entries(renamedTo).map(([a, b]) => [b, a]));

/** A product by slug, or by its former/new slug when it was renamed (callers redirect). */
export async function getProductOrRenamed(slug: string): Promise<Product | null> {
  return (
    (await getProduct(slug)) ??
    (renamedTo[slug] ? await getProduct(renamedTo[slug]) : null) ??
    (renamedFrom[slug] ? await getProduct(renamedFrom[slug]) : null)
  );
}

/**
 * The product an address belongs to: its own slug, a renamed one, or one of its Old addresses
 * (e.g. the separate rent page it was merged from). `rent`: the address was a rent page, so it
 * should open with Rent selected (see productLink).
 */
export async function resolveProduct(
  address: string,
  where?: { category: string; subcategory: string },
): Promise<{ p: Product; rent: boolean } | null> {
  const slug = addressSlug(address);
  const p = await getProductOrRenamed(slug);
  if (p) return { p, rent: false };
  const c = await getCatalog();
  const owner = c.products.find((x) => x.former.some((f) => f.slug === slug));
  if (owner) {
    const full = await getProduct(owner.slug);
    if (full) return { p: full, rent: owner.former.some((f) => f.slug === slug && f.rent) };
  }
  const moved = launchAddressOwner(c.products, slug) ?? modelCodeOwner(c.products, slug, where);
  const full = moved && (await getProduct(moved.slug));
  return full ? { p: full, rent: false } : null;
}

/**
 * A product's slug at launch (the bundled catalogue) or from the October rename list, followed
 * to the same machine today by its CMS id or old-site id, however often it was renamed since.
 * Covers renames made in the admin without adding an Old address.
 */
function launchAddressOwner(products: CatalogProduct[], slug: string): CatalogProduct | null {
  for (const s of [slug, renamedFrom[slug], renamedTo[slug]]) {
    const launched = s ? jsonBySlug.get(s) : undefined;
    if (!launched) continue;
    const now =
      (launched.dbId != null && products.find((p) => p.dbId === launched.dbId)) ||
      (launched.legacyId != null && products.find((p) => p.legacyId === launched.legacyId));
    if (now) return now;
  }
  return null;
}

/** The model code an address ends with ("…-scissor-lift-mdx12dw" -> "mdx12dw"), if it has one. */
const modelCode = (slug: string) => {
  const last = slug.split("-").pop() ?? "";
  return last.length >= 4 && /\d/.test(last) && /[a-z]/.test(last) ? last : null;
};

/**
 * Last resort for an address renamed in between (e.g. "…-electric-scissor-lift-mdx12dw" once
 * the machine became "…-diesel-scissor-lift-mdx12dw") or moved to another range ("boom-lifts/
 * crawler-boom-lift-mgcl24", now a spider lift): the one product whose address ends with the
 * same model code, in the same range, else in the whole catalogue. Never a guess between two.
 */
function modelCodeOwner(
  products: CatalogProduct[],
  slug: string,
  where?: { category: string; subcategory: string },
): CatalogProduct | null {
  const code = modelCode(slug);
  if (!code) return null;
  const all = products.filter((p) => modelCode(p.slug) === code);
  const same = where ? all.filter((p) => p.category === where.category && p.subcategory === where.subcategory) : [];
  if (same.length === 1) return same[0];
  return same.length === 0 && all.length === 1 ? all[0] : null;
}

/**
 * A product address from the launch catalogue whose machine is no longer on the site (removed
 * in the CMS): such pages redirect to their range instead of showing "not found".
 */
/**
 * The range (category, subcategory) of a launch-catalogue product address, for old links with
 * no range in them (/product-detail/<slug>) whose machine is no longer on the site.
 */
export function launchRange(address: string): { category: string; subcategory: string; rent: boolean } | null {
  const slug = addressSlug(address);
  for (const s of [slug, renamedTo[slug], renamedFrom[slug]]) {
    const p = s ? jsonBySlug.get(s) : undefined;
    if (p?.category && p.subcategory) return { category: p.category, subcategory: p.subcategory, rent: p.rent && !p.buy };
  }
  return null;
}

/**
 * The range of a product that is still in the CMS but no longer on the site (neither for sale
 * nor for rent, e.g. the scissor lifts replaced by the MDXS models on 30 Nov 2026), found by its
 * slug or one of its Old addresses: such addresses redirect to the range instead of 404ing.
 */
export async function retiredProductRange(address: string): Promise<{ category: string; subcategory: string; rent: boolean } | null> {
  const slug = addressSlug(address);
  try {
    const payload = await payloadClient();
    const { docs } = await payload.find({
      collection: "products",
      where: { or: [{ slug: { equals: slug } }, { slug: { equals: address } }, { "formerSlugs.slug": { equals: slug } }] },
      limit: 1,
      depth: 1,
      select: { slug: true, subcategory: true, productCategory: true, forRent: true, forSale: true } as SelectType,
      populate: { "product-categories": { slug: true } } as PopulateType,
    });
    const d = docs[0] as unknown as ProductDoc | undefined;
    const cat = d && obj(d.productCategory);
    const sub = d?.subcategory ? subcategorySlug(d.subcategory) : null;
    if (!d || !sub) return null;
    const category = cat?.slug ?? (await getCatalog()).categories.find((c) => c.subcategories.some((s) => s.slug === sub))?.slug;
    return category ? { category, subcategory: sub, rent: /-rent$/.test(slug) } : null;
  } catch (err) {
    console.error("[cms] retired product lookup failed", err);
    return null;
  }
}

export const isLaunchAddress = (address: string) => {
  const slug = addressSlug(address);
  return jsonBySlug.has(slug) || slug in renamedTo || slug in renamedFrom;
};


/** Full product (page content included). */
export async function getProduct(address: string): Promise<Product | null> {
  const p = await readProductPage(addressSlug(address));
  return p && modernizeDeep(placeProduct(p, (await getCatalog()).categories));
}

export const allProducts = async () => (await getCatalog()).products;

export { categoryHref, listingHref, productHref, productLink, productPath, resolveSegments, subcategoryHref } from "@/content/urls";

/** Height that orders a range: working height, or lifting height for material handling. */
export const heightOf = (p: Pick<Product, "num">) => p.num.working_height ?? p.num.mhe_maxliftingheight ?? null;

/** A range's products available to buy (or rent), lowest first; the index order breaks ties. */
const listingProducts = (c: Catalog, mode: Mode, cat: string, sub: string) =>
  c.products
    .filter((p) => p.category === cat && p.subcategory === sub && (mode === "buy" ? p.buy : p.rent))
    .sort((a, b) => (heightOf(a) ?? Infinity) - (heightOf(b) ?? Infinity));

/**
 * A buy or rent listing: every product of the range available that way (no hand-made list), with
 * the listing record's heading, text, sort options and SEO.
 */
export async function getListing(mode: Mode, cat: string, sub: string): Promise<Listing | null> {
  const c = await getCatalog();
  const category = findCategory(c, cat);
  const subcategory = category?.subcategories.find((s) => s.slug === sub);
  if (!category || !subcategory) return null;
  const raw = c.listings[`${mode}/${cat}/${sub}`];
  return {
    mode,
    category,
    subcategory,
    title: raw?.title || subcategory.name,
    description: raw?.description ?? "",
    columns: raw?.columns ?? ["Model No", "Working Height", "Platform Height"],
    sorts: raw?.sorts ?? [],
    meta: raw?.meta ?? {},
    bottom: raw?.bottom ?? null,
    faqs: raw?.faqs ?? [],
    products: listingProducts(c, mode, cat, sub),
  };
}

/** Route params (address segments) for every category/subcategory. */
export const listingParams = async () =>
  (await getCategories()).flatMap((c) =>
    c.subcategories.map((s) => ({ category: categorySegment(c.slug), subcategory: subcategorySegment(s.slug) })),
  );

export const hasListing = (c: Catalog, mode: Mode, cat: string, sub: string) =>
  c.products.some((p) => p.category === cat && p.subcategory === sub && (mode === "buy" ? p.buy : p.rent));

export const summarize = (p: ProductSummary): ProductSummary => ({
  slug: p.slug,
  title: p.title,
  model: p.model,
  image: p.image,
  row: p.row,
  facets: p.facets,
  num: p.num,
  buy: p.buy,
  rent: p.rent,
  category: p.category,
  subcategory: p.subcategory,
  categoryName: p.categoryName,
  subcategoryName: p.subcategoryName,
});

export async function relatedProducts(p: Pick<Product, "slug" | "related" | "subcategory">) {
  const { products, bySlug } = await getCatalog();
  const rel = p.related.map((s) => bySlug.get(s)).filter((x): x is CatalogProduct => !!x);
  if (rel.length) return rel;
  return products.filter((x) => x.slug !== p.slug && x.subcategory === p.subcategory).slice(0, 12);
}

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export type SearchResult = {
  products: CatalogProduct[];
  subcategories: { category: Category; subcategory: Subcategory; href: string }[];
};

const has = (hay: string, w: string) => hay.includes(w) || hay.replace(/ /g, "").includes(w);

/**
 * Title-first search: products containing every query word (title, model, category, specs,
 * description). If none match all words, falls back to the products matching the most words.
 */
export async function searchProducts(q: string): Promise<SearchResult> {
  const words = fold(q).split(" ").filter(Boolean);
  if (!words.length) return { products: [], subcategories: [] };
  const catalog = await getCatalog();
  const scored = catalog.products
    .map((p) => {
      const title = fold(`${p.title} ${p.model}`);
      const hay = fold(`${title} ${p.subcategoryName} ${p.categoryName} ${p.specs.map((s) => s[1]).join(" ")} ${p.text}`);
      const hits = words.filter((w) => has(hay, w)).length;
      const score = words.filter((w) => has(title, w)).length * 2 + (title.includes(words.join(" ")) ? 3 : 0);
      return { p, hits, score };
    })
    .filter((x) => x.hits > 0);
  const best = Math.max(0, ...scored.map((x) => x.hits));
  const need = best === words.length ? best : Math.max(2, best);
  const ranked = scored
    .filter((x) => x.hits >= need)
    .sort((a, b) => b.hits - a.hits || b.score - a.score || a.p.title.localeCompare(b.p.title));
  const subs = catalog.categories.flatMap((category) =>
    category.subcategories
      .filter((s) => words.every((w) => has(fold(`${s.name} ${category.title}`), w)))
      .map((subcategory) => ({
        category,
        subcategory,
        href: subcategory.button?.href
          ? modernizeHref(subcategory.button.href)
          : subcategoryHref(category.slug, subcategory.slug),
      })),
  );
  return { products: ranked.map((x) => x.p), subcategories: subs };
}
