import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import { LinkJSXConverter, RichText, type JSXConvertersFunction } from "@payloadcms/richtext-lexical/react";
import Link from "next/link";
import { fileUrl, html } from "@/cms/read";
import Img from "@/ui/Img";
import QuoteButton from "./QuoteButton";

type Card = { image?: unknown; heading: string; text?: string | null };
type ComparisonCardsNode = { fields: { cards?: Card[] } };
type ButtonNode = { fields: { label?: string; action?: "quote" | "link"; href?: string | null } };
type DocLink = { relationTo: string; value: { slug?: string } | number | string };

const hasContent = (v: unknown): v is SerializedEditorState =>
  Boolean((v as SerializedEditorState | null)?.root?.children?.some((c) => {
    const n = c as { type?: string; children?: unknown[] };
    return n.type !== "paragraph" || (n.children?.length ?? 0) > 0;
  }));

/** Links to CMS documents (the editor's "internal link") -> their page on the site. */
function internalHref({ linkNode }: { linkNode: { fields: { doc?: DocLink | null } } }) {
  const doc = linkNode.fields.doc;
  const slug = doc && typeof doc.value === "object" ? doc.value.slug : null;
  if (!doc || !slug) return "#";
  if (doc.relationTo === "products") return `/product-detail/${slug}`; // redirects to its page
  if (doc.relationTo === "blogs") return `/blogs/${slug}`;
  if (doc.relationTo === "services") return `/services/${slug}`;
  return "#";
}

function converters(product: string): JSXConvertersFunction {
  return ({ defaultConverters }) => ({
    ...defaultConverters,
    ...LinkJSXConverter({ internalDocToHref: internalHref as never }),
    blocks: {
      comparisonCards: ({ node }: { node: ComparisonCardsNode }) => {
        const cards = node.fields.cards ?? [];
        return (
          <div className={`not-prose my-6 grid gap-4 ${cards.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
            {cards.map((c, i) => {
              const src = fileUrl(c.image as Parameters<typeof fileUrl>[0]);
              return (
                <div key={i} className="flex gap-4 rounded-md bg-surface p-4">
                  {src && (
                    <span className="flex h-28 w-24 shrink-0 items-center justify-center rounded bg-white p-2">
                      <Img src={src} alt="" sizes="96px" className="max-h-full max-w-full object-contain" />
                    </span>
                  )}
                  <div>
                    <h3 className="text-base font-bold text-ink">{c.heading}</h3>
                    {c.text && <p className="mt-1 text-sm leading-relaxed text-ink-soft">{c.text}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        );
      },
      button: ({ node }: { node: ButtonNode }) => {
        const { label = "Get a quote", action = "quote", href } = node.fields;
        if (action === "link" && href) {
          return (
            <div className="not-prose my-5">
              {href.startsWith("/") ? (
                <Link href={href} className="btn-yellow text-xs no-underline">{label}</Link>
              ) : (
                <a href={href} className="btn-yellow text-xs no-underline">{label}</a>
              )}
            </div>
          );
        }
        return (
          <div className="not-prose my-5">
            <QuoteButton label={label} product={product} />
          </div>
        );
      },
    },
  });
}

/** Plain text of a rich-text answer, for the FAQ structured data. */
const plain = (v: unknown) => html(v).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

/**
 * A listing's "Below the products" (admin > Product Listings): Bottom content, then FAQs. Rendered
 * on the server so all the text is in the page HTML; null when both are empty. ListingView shows
 * it under the page numbers on the first page while no filter is set.
 */
export default function ListingBottom({ bottom, faqs, product }: { bottom: unknown; faqs: { q: string; a: unknown }[]; product: string }) {
  const items = faqs.filter((f) => f.q?.trim() && hasContent(f.a));
  if (!hasContent(bottom) && !items.length) return null;
  const faqData = items.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: plain(f.a) } })),
      }
    : null;
  return (
    <div className="listing-bottom mt-12 space-y-10">
      {hasContent(bottom) && <RichText data={bottom} converters={converters(product)} className="listing-bottom__content" />}
      {items.length > 0 && (
        <section aria-labelledby="listing-faqs">
          <h2 id="listing-faqs" className="text-xl font-bold text-ink md:text-2xl">Frequently asked questions</h2>
          <div className="mt-4 space-y-3">
            {items.map((f, i) => (
              // <details>: the answer stays in the HTML while closed.
              <details key={i} className="group rounded-md bg-surface px-4 py-3" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
                  <h3 className="text-sm font-bold text-ink md:text-base">{f.q}</h3>
                  <span aria-hidden className="text-lg leading-none text-ink transition-transform group-open:rotate-45">+</span>
                </summary>
                <RichText data={f.a as SerializedEditorState} converters={converters(product)} className="listing-bottom__answer mt-2 text-sm text-ink-soft" />
              </details>
            ))}
          </div>
          {faqData && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqData).replace(/</g, "\\u003c") }} />}
        </section>
      )}
    </div>
  );
}
