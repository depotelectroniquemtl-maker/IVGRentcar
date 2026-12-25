// Articles de la section Las Terrenas (déc. 2026) : trois articles, chacun en espagnol, anglais et français.
// Les textes sont des fichiers Markdown dans content/blog/<langue>/<slug>.md (en-tête YAML simple
// + corps). La clé interne d'un article est son slug FRANÇAIS (dossier las-terrenas/[lieu]) ; l'adresse de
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
  return `/las-terrenas/${slug}`;
}

// Libellés de l'interface du blogue (petits, propres à ces pages).
export const BLOG_UI: Record<
  Locale,
  {
    eyebrow: string;
    home: string;
    readNext: string;
    back: string;
    lasTerrenasTitle: string;
    book: string;
  }
> = {
  es: {
    eyebrow: "Guía de Las Terrenas",
    home: "Inicio",
    readNext: "Lee también",
    back: "Volver a Las Terrenas",
    lasTerrenasTitle: "Nuestras guías de Las Terrenas",
    book: "Reservar",
  },
  en: {
    eyebrow: "Las Terrenas guide",
    home: "Home",
    readNext: "Read next",
    back: "Back to Las Terrenas",
    lasTerrenasTitle: "Our Las Terrenas guides",
    book: "Book now",
  },
  fr: {
    eyebrow: "Guide de Las Terrenas",
    home: "Accueil",
    readNext: "À lire aussi",
    back: "Retour à Las Terrenas",
    lasTerrenasTitle: "Nos guides de Las Terrenas",
    book: "Réserver",
  },
};

export function blogUi(locale: string) {
  return BLOG_UI[(locale in BLOG_UI ? locale : "es") as Locale];
}
