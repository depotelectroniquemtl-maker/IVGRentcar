import { BUSINESS_ID, SITE_URL } from "@/lib/constants";
import { absoluteUrl } from "@/lib/seo";

type Crumb = { name: string; path: string };

// BreadcrumbList (toutes les pages flotte).
export function BreadcrumbJsonLd({ locale, crumbs }: { locale: string; crumbs: Crumb[] }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: absoluteUrl(locale, c.path),
    })),
  };
  return <JsonLd data={data} />;
}

// Product + une Offer par palier de prix (USD, PAR JOUR : le prix total est le tarif du palier
// multiplié par le nombre de jours, voir calculer_prix_total), rattaché au LocalBusiness
// existant par son @id. Aucune note, aucun avis, aucune disponibilité : rien de tout cela
// n'est publié.
export function ProductJsonLd({
  locale,
  path,
  name,
  description,
  images,
  offers,
}: {
  locale: string;
  path: string;
  name: string;
  description: string;
  images: string[];
  offers: { name: string; price: number }[];
}) {
  const url = absoluteUrl(locale, path);
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description,
    image: images.map((src) => `${SITE_URL}${src}`),
    url,
    offers: offers.map((o) => ({
      "@type": "Offer",
      name: o.name,
      price: o.price.toFixed(2),
      priceCurrency: "USD",
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: o.price.toFixed(2),
        priceCurrency: "USD",
        unitCode: "DAY",
        referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: "DAY" },
      },
      url,
      seller: { "@id": BUSINESS_ID },
    })),
  };
  return <JsonLd data={data} />;
}

// Lieu touristique (pages « Lieux à découvrir »). Aucune date ni aucun auteur : rien de tel
// n'est publié pour ces pages.
export function PlaceJsonLd({
  locale,
  path,
  type,
  name,
  description,
  image,
}: {
  locale: string;
  path: string;
  type: "TouristAttraction" | "TouristDestination";
  name: string;
  description: string;
  image: string | null;
}) {
  const data = {
    "@context": "https://schema.org",
    "@type": type,
    name,
    description,
    url: absoluteUrl(locale, path),
    ...(image ? { image: `${SITE_URL}${image}` } : {}),
    address: {
      "@type": "PostalAddress",
      addressRegion: "Samaná",
      addressCountry: "DO",
    },
  };
  return <JsonLd data={data} />;
}

// BlogPosting (articles du blogue Las Terrenas), publié par l'entreprise (LocalBusiness par @id).
export function BlogPostingJsonLd({
  locale,
  path,
  headline,
  description,
  image,
  datePublished,
}: {
  locale: string;
  path: string;
  headline: string;
  description: string;
  image: string;
  datePublished: string;
}) {
  const data = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline,
    description,
    image: `${SITE_URL}${image}`,
    datePublished,
    inLanguage: locale,
    mainEntityOfPage: absoluteUrl(locale, path),
    author: { "@id": BUSINESS_ID },
    publisher: { "@id": BUSINESS_ID },
  };
  return <JsonLd data={data} />;
}

function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      // eslint-disable-next-line react/no-danger -- JSON.stringify d'un objet interne (messages, base), aucune entrée utilisateur.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
