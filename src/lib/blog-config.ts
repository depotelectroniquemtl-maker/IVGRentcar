// Blogue « Las Terrenas » (déc. 2026) : trois articles, chacun en espagnol, anglais et français.
// Les textes sont des fichiers Markdown dans content/blog/<langue>/<slug>.md (en-tête YAML simple
// + corps). La clé interne d'un article est son slug FRANÇAIS (dossier [slug]) ; l'adresse de
// chaque langue est déclarée dans src/i18n/pathnames.ts. Photos : drone du client, dans
// public/blog (1600 px, WebP, données GPS retirées). Lus au build (pages statiques).

export const BLOG_POSTS = [
  {
    slug: "vivre-a-las-terrenas",
    slugs: { es: "vivir-en-las-terrenas", en: "living-in-las-terrenas", fr: "vivre-a-las-terrenas" },
  },
  {
    slug: "plages-excursions-las-terrenas",
    slugs: {
      es: "playas-excursiones-las-terrenas",
      en: "beaches-excursions-las-terrenas",
      fr: "plages-excursions-las-terrenas",
    },
  },
  {
    slug: "restaurants-vie-nocturne-las-terrenas",
    slugs: {
      es: "restaurantes-vida-nocturna-las-terrenas",
      en: "restaurants-nightlife-las-terrenas",
      fr: "restaurants-vie-nocturne-las-terrenas",
    },
  },
] as const;

export type BlogSlug = (typeof BLOG_POSTS)[number]["slug"];
type Locale = "es" | "en" | "fr";

export const BLOG_SLUGS = BLOG_POSTS.map((p) => p.slug) as BlogSlug[];

export function isBlogSlug(value: string): value is BlogSlug {
  return (BLOG_SLUGS as string[]).includes(value);
}

export function blogPath(slug: BlogSlug): string {
  return `/blog/${slug}`;
}

// Libellés de l'interface du blogue (petits, propres à ces pages).
export const BLOG_UI: Record<
  Locale,
  {
    nav: string;
    title: string;
    seoTitle: string;
    description: string;
    lead: string;
    eyebrow: string;
    home: string;
    readMore: string;
    readNext: string;
    back: string;
    lasTerrenasTitle: string;
    book: string;
  }
> = {
  es: {
    nav: "Blog",
    title: "Blog: guía de Las Terrenas",
    seoTitle: "Blog: guía de Las Terrenas | IVJ Rentcar",
    description:
      "Vivir en Las Terrenas, sus playas, excursiones, restaurantes y vida nocturna: nuestras guías para disfrutar de la península de Samaná.",
    lead: "Consejos de quienes viven aquí para disfrutar del pueblo, las playas y las mejores mesas de Las Terrenas.",
    eyebrow: "Guía de Las Terrenas",
    home: "Inicio",
    readMore: "Leer el artículo",
    readNext: "Lee también",
    back: "Todos los artículos",
    lasTerrenasTitle: "Nuestras guías de Las Terrenas",
    book: "Reservar",
  },
  en: {
    nav: "Blog",
    title: "Blog: Las Terrenas Guide",
    seoTitle: "Blog: Las Terrenas Guide | IVJ Rentcar",
    description:
      "Living in Las Terrenas, its beaches, day trips, restaurants and nightlife: our guides to enjoying the Samaná peninsula.",
    lead: "Tips from people who live here, to enjoy the village, the beaches and the best tables in Las Terrenas.",
    eyebrow: "Las Terrenas guide",
    home: "Home",
    readMore: "Read the article",
    readNext: "Read next",
    back: "All articles",
    lasTerrenasTitle: "Our Las Terrenas guides",
    book: "Book now",
  },
  fr: {
    nav: "Blogue",
    title: "Blogue : guide de Las Terrenas",
    seoTitle: "Blogue : guide de Las Terrenas | IVJ Rentcar",
    description:
      "Vivre à Las Terrenas, ses plages, excursions, restaurants et sa vie nocturne : nos guides pour profiter de la péninsule de Samaná.",
    lead: "Les conseils de ceux qui vivent ici pour profiter du village, des plages et des meilleures tables de Las Terrenas.",
    eyebrow: "Guide de Las Terrenas",
    home: "Accueil",
    readMore: "Lire l'article",
    readNext: "À lire aussi",
    back: "Tous les articles",
    lasTerrenasTitle: "Nos guides de Las Terrenas",
    book: "Réserver",
  },
};

export function blogUi(locale: string) {
  return BLOG_UI[(locale in BLOG_UI ? locale : "es") as Locale];
}
