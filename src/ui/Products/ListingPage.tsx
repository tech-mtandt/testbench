import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { redirectLegacy } from "@/content/legacy-redirects";
import { categoryHref, getCatalog, resolveSegments, getListing, hasListing, listingHref, subcategoryHref, summarize, type FacetKey, type Mode } from "@/content/products";
import { landingConfig } from "@/content/landing";
import { Breadcrumbs } from "@/ui/PageChrome";
import ListingBottom from "./ListingBottom";
import ListingView, { type FacetGroup, type NavOption } from "./ListingView";

export type ListingParams = { params: Promise<{ category: string; subcategory: string }> };

const segs = (p: { category: string; subcategory: string }) => [p.category, p.subcategory] as const;

const GROUPS: { key: FacetKey; title: string; showAll?: boolean }[] = [
  { key: "condition", title: "Product Condition", showAll: true },
  { key: "country", title: "Country", showAll: true },
  { key: "primaryType", title: "Primary Type" },
  { key: "powerType", title: "Power Type", showAll: true },
  { key: "application", title: "Application", showAll: true },
  { key: "industry", title: "Industries", showAll: true },
  // No "Brands" filter: supplier names are kept off the site.
];

const label = (mode: Mode) => (mode === "buy" ? "Buy" : "Rent");

export async function listingMetadata(mode: Mode, { params }: ListingParams): Promise<Metadata> {
  const { category, subcategory } = resolveSegments(...segs(await params));
  const l = await getListing(mode, category, subcategory);
  if (!l) return {};
  return {
    title: { absolute: l.meta.title || `${l.title} for ${mode === "buy" ? "Sale" : "Rent"} | Mtandt` },
    description: l.meta.description || l.description || undefined,
    keywords: l.meta.keywords,
    alternates: { canonical: listingHref(mode, category, subcategory) },
    openGraph: l.meta.image ? { images: [l.meta.image] } : undefined,
  };
}

export default async function ListingPage({ mode, params }: ListingParams & { mode: Mode }) {
  const { category, subcategory, canonical } = resolveSegments(...segs(await params));
  if (!canonical) permanentRedirect(listingHref(mode, category, subcategory));
  const [l, catalog] = await Promise.all([getListing(mode, category, subcategory), getCatalog()]);
  if (!l) {
    redirectLegacy(`/product-category-${mode}/${category}/${subcategory}`);
    notFound();
  }
  const other: Mode = mode === "buy" ? "rental" : "buy";

  // A category saved before it has any subcategories has nowhere to link to yet.
  const categoryNav: NavOption[] = catalog.categories.filter((c) => c.subcategories.length).map((c) => {
    const first = c.subcategories.find((s) => hasListing(catalog, mode, c.slug, s.slug));
    return {
      label: c.crumb || c.title,
      href: listingHref(mode, c.slug, (first ?? c.subcategories[0]).slug),
      active: c.slug === category,
      disabled: !first && c.slug !== category,
    };
  });
  const subcategoryNav: NavOption[] = l.category.subcategories.map((s) => ({
    label: s.name,
    href: listingHref(mode, category, s.slug),
    active: s.slug === subcategory,
  }));
  const products = l.products.map(summarize);
  const groups: FacetGroup[] = GROUPS.filter(
    (g) => g.showAll || products.some((p) => p.facets[g.key]?.length),
  ).map((g) => ({
    ...g,
    options: Object.entries(catalog.facets[g.key] ?? {}).map(([id, name]) => ({ id, label: name })),
  }));

  return (
    <div className="default-margin pb-16">
      <div className="flex flex-col gap-3 py-3 sm:flex-row sm:items-start sm:justify-between">
        <Breadcrumbs
          items={[
            { label: l.category.crumb || l.category.title, href: categoryHref(category) },
            {
              label: landingConfig(category, subcategory)?.label ?? l.subcategory.name,
              href: subcategoryHref(category, subcategory),
            },
            { label: label(mode) },
          ]}
        />
        <Link href={listingHref(other, category, subcategory)} className="btn-yellow self-start text-xs no-underline shadow-sm sm:mt-2">
          Browse for {label(other)}
        </Link>
      </div>
      <ListingView
        key={`${mode}/${category}/${subcategory}`}
        mode={mode}
        title={l.title}
        description={l.description}
        products={products}
        groups={groups}
        categoryNav={categoryNav}
        subcategoryNav={subcategoryNav}
        sorts={l.sorts}
        below={
          <ListingBottom
            bottom={l.bottom}
            faqs={l.faqs ?? []}
            product={landingConfig(category, subcategory)?.product ?? l.subcategory.name}
          />
        }
      />
    </div>
  );
}
