/**
 * Site chrome content scraped from www.mtandt.com (2026-09-25).
 * Editable in the `site-settings` global ("Header & Footer"); the static values below
 * are the import source and the fallback until that global is saved.
 */
import { landingConfig } from "@/content/landing";
import { categoryHref, listingHref, modernizeHref, resolveSegments, subcategoryHref } from "@/content/urls";
import { cached, fileUrl, readGlobal } from "@/cms/read";
import type { SiteSetting } from "@/payload-types";

export const contact = {
  phone: "+91 9090 1010 65",
  phoneHref: "tel:+919090101065",
  email: "marketing@mtandt.com",
  whatsapp: "https://wa.me/919090101065",
};

export type SocialKey = "linkedin" | "facebook" | "instagram" | "twitter" | "youtube";

export const socials: { key: SocialKey; label: string; href: string }[] = [
  { key: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/company/3908621/" },
  { key: "facebook", label: "Facebook", href: "https://www.facebook.com/MtandtLimited" },
  { key: "instagram", label: "Instagram", href: "https://www.instagram.com/mtandtgroup/" },
  { key: "twitter", label: "Twitter", href: "https://twitter.com/Mtandt_Group" },
  { key: "youtube", label: "YouTube", href: "https://www.youtube.com/c/MtandtGroup" },
];

export type NavLink = { label: string; href: string };
export type NavGroup = { label: string; href?: string; links: NavLink[] };

const buyRent = (mode: "buy" | "rental"): NavGroup[] => {
  // Ranges with a campaign landing page link to it (the hub); the rest to the buy/rent listing.
  const std = (cat: string, sub: string) =>
    landingConfig(cat, sub) ? subcategoryHref(cat, sub) : listingHref(mode, cat, sub);
  const custom = (cat: string, sub: string) => `/custom-product-detail-buy/${cat}/${sub}`;
  const groups: NavGroup[] = [
    {
      label: "Aerial Work Platforms",
      href: categoryHref("aerial-work-platform"),
      links: [
        { label: "Boom Lift", href: std("aerial-work-platform", "boom-lift") },
        { label: "Scissor Lift", href: std("aerial-work-platform", "scissor-lift") },
        { label: "Vertical Lift", href: std("aerial-work-platform", "vertical-lift") },
        { label: "Spider Lift", href: std("aerial-work-platform", "spider-lift") },
      ],
    },
    {
      label: "Material Handling Equipment",
      href: categoryHref("material-handling-equipment"),
      links: [
        { label: "Duct Lifter", href: std("material-handling-equipment", "duct-lifter") },
        { label: "Order Picker", href: std("material-handling-equipment", "order-picker") },
        ...(mode === "rental"
          ? [{ label: "Knuckle Boom Crane", href: std("material-handling-equipment", "knuckle-boom-crane") }]
          : []),
      ],
    },
    {
      label: "Aluminium Scaffolding",
      href: categoryHref("aluminium-scaffold"),
      links: [
        { label: "Ladder Series", href: std("aluminium-scaffold", "ladder-series") },
        { label: "Stairway Series", href: std("aluminium-scaffold", "stairway-series") },
        { label: "Special", href: std("aluminium-scaffold", "special") },
        { label: "Low Reach Platform", href: std("aluminium-scaffold", "low-reach-platform") },
      ],
    },
  ];
  if (mode === "rental") {
    groups.push({
      label: "Temporary Road Mats",
      href: categoryHref("temporary-road-mats"),
      links: [
        { label: "PortaDeck", href: "/custom-product-detail-rental/temporary-road-mats/porta-deck" },
        { label: "PortaMat", href: "/custom-product-detail-rental/temporary-road-mats/porta-mat" },
      ],
    });
    return groups;
  }
  groups.push(
    {
      label: "Under-Deck & Net Systems",
      href: categoryHref("web-systems-international"),
      links: [
        { label: "WEB Deck®", href: custom("web-systems-international", "web-deck") },
        { label: "WEB Net®", href: custom("web-systems-international", "web-net") },
        { label: "WEB Catch®", href: custom("web-systems-international", "web-catch") },
      ],
    },
    {
      label: "Fall Protection Lifeline Systems",
      href: categoryHref("fall-protection-lifeline-systems"),
      links: [
        { label: "Horizontal Lifeline System", href: custom("fall-protection-lifeline-systems", "horizontal-lifeline-system-roof-lifeline-system") },
        { label: "Vertical Lifeline System", href: custom("fall-protection-lifeline-systems", "vertical-lifeline-system") },
        { label: "Overhead Lifeline System", href: custom("fall-protection-lifeline-systems", "overhead-lifeline-system-fall-arrester-system") },
        { label: "Barricade System", href: custom("fall-protection-lifeline-systems", "barricade-system") },
        { label: "Flowlok Ladder System", href: custom("fall-protection-lifeline-systems", "flowlok-ladder-system") },
        { label: "Aluminium Walkway System", href: custom("fall-protection-lifeline-systems", "aluminium-walkway-system") },
        { label: "Skylight Mesh", href: custom("fall-protection-lifeline-systems", "skylight-mesh") },
        { label: "Safety Barrier System", href: custom("fall-protection-lifeline-systems", "safety-barrier-system") },
      ],
    },
    {
      label: "MLIT",
      href: categoryHref("mlit"),
      links: [
        { label: "Mobile Light Tower", href: std("mlit", "mobile-light-tower") },
        { label: "Battery Power Stations", href: std("mlit", "battery-power-stations") },
      ],
    },
    {
      label: "Temporary Road Mats",
      href: categoryHref("temporary-road-mats"),
      links: [
        { label: "PortaDeck", href: custom("temporary-road-mats", "porta-deck") },
        { label: "PortaMat", href: custom("temporary-road-mats", "porta-mat") },
        { label: "PortaPad", href: custom("temporary-road-mats", "porta-pad") },
      ],
    },
    {
      label: "Tools and Supplies",
      href: categoryHref("tools-and-supplies"),
      links: [
        { label: "Personal Protective Equipment", href: custom("tools-and-supplies", "personal-protective-equipment") },
        { label: "Tools, Tackles and Consumables", href: custom("tools-and-supplies", "tools-tackles-and-consumables") },
        { label: "Material Handling Solutions", href: custom("tools-and-supplies", "material-handling-solutions") },
        { label: "Traffic Management Solutions", href: custom("tools-and-supplies", "traffic-management-solutions") },
        { label: "Measuring Equipment and Meters", href: custom("tools-and-supplies", "measuring-equipment-and-meters") },
        { label: "First Aid and Rescue Solutions", href: custom("tools-and-supplies", "first-aid-and-rescue-solutions") },
        { label: "Ladders and Climbing Solutions", href: custom("tools-and-supplies", "ladders-and-climbing-solutions") },
        { label: "Innovative Products and Solutions", href: custom("tools-and-supplies", "innovative-products-and-solutions") },
      ],
    },
  );
  return groups;
};

export type NavItem =
  | { label: string; href: string; kind: "link" }
  | { label: string; kind: "mega"; groups: NavGroup[] }
  | { label: string; kind: "dropdown"; groups: NavGroup[] };

export const mainNav: NavItem[] = [
  { label: "Buy", kind: "mega", groups: buyRent("buy") },
  { label: "Rent", kind: "mega", groups: buyRent("rental") },
  {
    label: "Services",
    kind: "mega",
    groups: [
      {
        label: "Training & Certifications",
        href: "/services/cesl",
        links: [
          { label: "Work at Height Training", href: "/services/work-at-height-training" },
          { label: "MEWP Operator Training", href: "/services/mewp-operator-training" },
          { label: "GWO Training", href: "/services/gwo-basic-safety-training" },
        ],
      },
      {
        label: "Equipment Management",
        href: "/services/equipr",
        links: [
          { label: "Yard Services", href: "/services/yard-services" },
          { label: "Maintenance Services", href: "/services/maintenance-services" },
          { label: "Repair Services", href: "/services/repair-services" },
          { label: "Remote Monitoring System", href: "/services/remote-monitoring-system-telematics" },
        ],
      },
      {
        label: "Industrial Rope Access Specialist",
        href: "/services/eat",
        links: [
          { label: "Offshore and Onshore Solutions", href: "/services/offshore-and-onshore-solutions" },
          { label: "Inspection and Survey", href: "/services/inspection-and-survey" },
          { label: "Maintenance and Repairs", href: "/services/maintenance-and-repairs" },
          { label: "Consultancy and Training", href: "/services/consultancy-and-training" },
        ],
      },
    ],
  },
  { label: "Catalogues", kind: "link", href: "/catalogues" },
  {
    label: "Media",
    kind: "dropdown",
    groups: [
      {
        label: "Media",
        links: [
          { label: "Blogs", href: "/media" },
          { label: "Press", href: "/media/press" },
          { label: "Events", href: "/media/events" },
          { label: "Gallery", href: "/media/gallery" },
        ],
      },
    ],
  },
  {
    label: "Partner",
    kind: "dropdown",
    groups: [
      {
        label: "Partner",
        links: [
          { label: "Dealer", href: "/dealer" },
          { label: "Vendor", href: "/vendors" },
          { label: "Customer", href: "/customers" },
        ],
      },
    ],
  },
  {
    label: "About Us",
    kind: "dropdown",
    groups: [
      {
        label: "About Us",
        links: [
          { label: "Who We Are", href: "/about-us#whoweare" },
          { label: "Group Principles", href: "/about-us#group-principle" },
          { label: "Powering Progress", href: "/about-us#PoweringProgress" },
          { label: "Business Units", href: "/about-us#bussiness-unit" },
          { label: "Our Team", href: "/about-us#team" },
          { label: "Why Mtandt?", href: "/about-us#WhyMTandT" },
          { label: "Our Journey", href: "/about-us#OurJourney" },
          { label: "Accreditations", href: "/about-us#accreditations" },
          { label: "Awards", href: "/about-us#awards" },
        ],
      },
    ],
  },
  { label: "Contact Us", kind: "link", href: "/contact-us" },
];

export const footer = {
  blurb:
    "[em-tee-and-tee] The absolute one-stop destination for your safety needs. Delivering the best of our products & services for five decades.",
  pronunciationAudio: "/legacy/imageFile/1651491975.mp3",
  columns: [
    {
      title: "Important Links",
      links: [
        { label: "Careers", href: "/career" },
        { label: "Events", href: "/media/events" },
        { label: "Privacy Policy", href: "/pages/privacy-policy" },
        { label: "Customer Credit Application Form", href: "/customers" },
        { label: "Dealer Application Form", href: "/dealer" },
        { label: "Vendor Application Form", href: "/vendors" },
        { label: "Investor Relations", href: "/investor-relations" },
      ],
    },
    {
      title: "Products",
      links: [
        { label: "Aerial Work Platforms", href: categoryHref("aerial-work-platform") },
        { label: "Material Handling Equipment", href: categoryHref("material-handling-equipment") },
        { label: "Aluminum Scaffolding", href: categoryHref("aluminium-scaffold") },
        { label: "MLIT", href: categoryHref("mlit") },
        { label: "Temporary Road Mats", href: categoryHref("temporary-road-mats") },
        { label: "Fall Protection Lifeline Systems", href: categoryHref("fall-protection-lifeline-systems") },
        { label: "Under-Deck Access Systems", href: categoryHref("web-systems-international") },
        { label: "Tool and Supplies", href: categoryHref("tools-and-supplies") },
      ],
    },
    {
      title: "Our Services",
      links: [
        { label: "Equipment Operator Training", href: "/services/equipment-operator-training" },
        { label: "Equipment AMC", href: "/services/amc" },
        { label: "Equipment Manpower", href: "/services/equipment-manpower" },
        { label: "Competency Certifications", href: "/services/competency-certifications" },
        { label: "Industrial Safety Training", href: "/services/industrial-safety-training" },
        { label: "Rope Access Operations and Services", href: "/services/rope-access-operations-and-services" },
        { label: "Rope Access Training", href: "/services/rope-access-training" },
      ],
    },
  ],
  legal: [
    { label: "Privacy Policy", href: "/pages/privacy-policy" },
    { label: "Terms and Conditions", href: "/pages/term-conditions" },
  ],
};

/** Site-wide defaults used by the root layout's metadata. */
export const siteDefaults = {
  title: "Industrial & Safety Equipment Rental | Scaffolding & AWP",
  description:
    "Mtandt Group — India's one-stop destination for aerial work platforms, aluminium scaffolding, material handling equipment, fall protection systems and safety training since 1974.",
};

export type SiteData = {
  contact: typeof contact;
  socials: typeof socials;
  mainNav: NavItem[];
  footer: typeof footer;
  defaults: typeof siteDefaults;
};

// Links saved in the CMS may use old-site catalogue addresses: map them to the current ones,
// and ranges with a campaign landing page to that page.
const hub = (href: string) => {
  const url = modernizeHref(href);
  const m = url.match(/^\/([^/]+)\/([^/]+)\/(?:buy|rent)$/);
  if (!m) return url;
  const { category, subcategory } = resolveSegments(m[1], m[2]);
  return landingConfig(category, subcategory) ? subcategoryHref(category, subcategory) : url;
};

// The Annual Returns page became Investor Relations; links saved in the CMS follow it.
const renamed: Record<string, NavLink> = {
  "/annual-returns": { label: "Investor Relations", href: "/investor-relations" },
};

const links = (v: { label: string; href: string }[] | null | undefined): NavLink[] =>
  (v ?? []).map(({ label, href }) => renamed[href] ?? { label, href });

/**
 * Menu and footer links as the site serves them (hub, renamed). Applied on every request, after
 * the cache: the data cache outlives deploys, so mapping inside it kept new landing pages (spider
 * and vertical lifts) out of the menu until the cached copy expired.
 */
const withCurrentLinks = (site: SiteData): SiteData => {
  const link = (l: NavLink): NavLink => renamed[l.href] ?? { ...l, href: hub(l.href) };
  return {
    ...site,
    mainNav: site.mainNav.map((item): NavItem =>
      item.kind === "link"
        ? { ...item, href: hub(item.href) }
        : { ...item, groups: item.groups.map((g) => ({ ...g, ...(g.href ? { href: hub(g.href) } : {}), links: g.links.map(link) })) },
    ),
    footer: { ...site.footer, columns: site.footer.columns.map((c) => ({ ...c, links: c.links.map(link) })), legal: site.footer.legal.map(link) },
  };
};

const readSite = cached(async (): Promise<SiteData> => {
  const doc = await readGlobal<SiteSetting>("site-settings");
  if (!doc) return { contact, socials, mainNav, footer, defaults: siteDefaults };
  const { phone, phoneHref, email, whatsapp } = doc.contact;
  return {
    contact: { phone, phoneHref, email, whatsapp },
    socials: (doc.socials ?? []).map(({ key, label, href }) => ({ key, label, href })),
    mainNav: (doc.mainNav ?? []).map((item): NavItem => {
      if (item.kind === "link") return { label: item.label, kind: "link", href: item.href ?? "" };
      const groups = (item.groups ?? []).map((g): NavGroup => ({
        label: g.label,
        ...(g.href ? { href: g.href } : {}),
        links: links(g.links),
      }));
      return { label: item.label, kind: item.kind, groups };
    }),
    footer: {
      blurb: doc.footer.blurb,
      pronunciationAudio: fileUrl(doc.footer.pronunciationAudio) ?? footer.pronunciationAudio,
      columns: (doc.footer.columns ?? []).map((c) => ({ title: c.title, links: links(c.links) })),
      legal: links(doc.footer.legal),
    },
    defaults: { title: doc.defaults.title, description: doc.defaults.description },
  };
  // Key versioned with the stored shape: entries cached before v2 hold already-mapped links.
}, "site-settings:v2");

/** Header/footer/contact content from the CMS, or the static values above until it is saved. */
export async function getSite(): Promise<SiteData> {
  return withCurrentLinks(await readSite());
}
