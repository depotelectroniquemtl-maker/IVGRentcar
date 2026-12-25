// Adresses publiques traduites. La clé est le chemin INTERNE (dossier de src/app/[locale]),
// la valeur l'adresse affichée dans chaque langue. Seul l'espagnol a ses propres adresses
// (déc. 2026, référencement en espagnol) : l'anglais et le français gardent les adresses
// historiques, déjà bien classées, pour ne rien perdre. Une ancienne adresse espagnole
// (/es/flotte/quads…) est redirigée en 308 vers la nouvelle par le middleware.
export const PATHNAMES = {
  "/": "/",
  "/flotte": { es: "/flota", en: "/flotte", fr: "/flotte" },
  "/flotte/voitures": { es: "/flota/carros", en: "/flotte/voitures", fr: "/flotte/voitures" },
  "/flotte/quads": { es: "/flota/cuatrimotos", en: "/flotte/quads", fr: "/flotte/quads" },
  "/flotte/scooters": { es: "/flota/pasolas", en: "/flotte/scooters", fr: "/flotte/scooters" },
  "/flotte/[slug]": { es: "/flota/[slug]", en: "/flotte/[slug]", fr: "/flotte/[slug]" },
  "/las-terrenas": "/las-terrenas",
  // Articles « Lieux à découvrir » (déc. 2026). Seule la péninsule a un nom traduit.
  "/las-terrenas/playa-bonita": "/las-terrenas/playa-bonita",
  "/las-terrenas/pueblo-de-los-pescadores": "/las-terrenas/pueblo-de-los-pescadores",
  "/las-terrenas/el-limon": "/las-terrenas/el-limon",
  "/las-terrenas/peninsule-de-samana": {
    es: "/las-terrenas/peninsula-de-samana",
    en: "/las-terrenas/samana-peninsula",
    fr: "/las-terrenas/peninsule-de-samana",
  },
  // Blogue Las Terrenas (déc. 2026) : chaque article a son adresse dans chaque langue ; la clé
  // interne est le slug français (dossier blog/[slug]), voir src/lib/blog.ts.
  "/blog": "/blog",
  "/blog/vivre-a-las-terrenas": {
    es: "/blog/vivir-en-las-terrenas",
    en: "/blog/living-in-las-terrenas",
    fr: "/blog/vivre-a-las-terrenas",
  },
  "/blog/plages-excursions-las-terrenas": {
    es: "/blog/playas-excursiones-las-terrenas",
    en: "/blog/beaches-excursions-las-terrenas",
    fr: "/blog/plages-excursions-las-terrenas",
  },
  "/blog/restaurants-vie-nocturne-las-terrenas": {
    es: "/blog/restaurantes-vida-nocturna-las-terrenas",
    en: "/blog/restaurants-nightlife-las-terrenas",
    fr: "/blog/restaurants-vie-nocturne-las-terrenas",
  },
  "/aeroport-el-catey-las-terrenas": {
    es: "/aeropuerto-el-catey-las-terrenas",
    en: "/aeroport-el-catey-las-terrenas",
    fr: "/aeroport-el-catey-las-terrenas",
  },
  // Pages « réponse » pour les moteurs et assistants IA (déc. 2026). Nouvelles pages : chaque
  // langue a sa propre adresse, l'anglais compris (aucun classement historique à préserver).
  "/location-voiture-automatique-las-terrenas": {
    es: "/alquiler-carro-automatico-las-terrenas",
    en: "/automatic-car-rental-las-terrenas",
    fr: "/location-voiture-automatique-las-terrenas",
  },
  "/location-voiture-au-mois-las-terrenas": {
    es: "/alquiler-carro-por-mes-las-terrenas",
    en: "/monthly-car-rental-las-terrenas",
    fr: "/location-voiture-au-mois-las-terrenas",
  },
  "/guide-quad-las-terrenas": {
    es: "/guia-cuatrimotos-las-terrenas",
    en: "/atv-rental-guide-las-terrenas",
    fr: "/guide-quad-las-terrenas",
  },
  "/guide-location-las-terrenas": {
    es: "/guia-alquiler-las-terrenas",
    en: "/guide-location-las-terrenas",
    fr: "/guide-location-las-terrenas",
  },
  "/faq": { es: "/preguntas-frecuentes", en: "/faq", fr: "/faq" },
  "/contact": { es: "/contacto", en: "/contact", fr: "/contact" },
  "/reservar": "/reservar",
  "/conditions": { es: "/condiciones", en: "/conditions", fr: "/conditions" },
  "/mentions-legales": { es: "/aviso-legal", en: "/mentions-legales", fr: "/mentions-legales" },
  "/confidentialite": { es: "/privacidad", en: "/confidentialite", fr: "/confidentialite" },
} as const;

type Locale = "es" | "en" | "fr";
type Entry = string | Record<Locale, string>;

function templateFor(entry: Entry, locale: Locale): string {
  return typeof entry === "string" ? entry : entry[locale];
}

// "/flotte/[slug]" -> /^\/flotte\/([^/]+)$/ ; les segments fixes passent avant les [param].
function matchTemplate(template: string, path: string): string[] | null {
  const pattern = template.replace(/[.*+?^${}()|\\]/g, "\\$&").replace(/\[[^\]]+\]/g, "([^/]+)");
  const m = new RegExp(`^${pattern}$`).exec(path);
  return m ? m.slice(1) : null;
}

function fillTemplate(template: string, values: string[]): string {
  let i = 0;
  return template.replace(/\[[^\]]+\]/g, () => values[i++] ?? "");
}

const ENTRIES = Object.entries(PATHNAMES as Record<string, Entry>).sort(
  ([a], [b]) => Number(a.includes("[")) - Number(b.includes("[")),
);

function splitSuffix(href: string): [string, string] {
  const i = href.search(/[?#]/);
  return i === -1 ? [href, ""] : [href.slice(0, i), href.slice(i)];
}

// Chemin interne (sans langue) -> adresse publique de la langue, toujours SANS préfixe.
// Ex. localizePath("es", "/flotte/quads#faq") = "/flota/cuatrimotos#faq". Un chemin inconnu
// est rendu tel quel.
export function localizePath(locale: string, href: string): string {
  const [path, suffix] = splitSuffix(href);
  const normalized = path === "" ? "/" : path;
  for (const [internal, entry] of ENTRIES) {
    const values = matchTemplate(internal, normalized);
    if (values) return fillTemplate(templateFor(entry, locale as Locale), values) + suffix;
  }
  return href;
}

// Adresse publique (sans préfixe) d'une langue -> chemin interne. Sert au sélecteur de langue.
export function internalPath(locale: string, externalPath: string): string {
  const [path, suffix] = splitSuffix(externalPath);
  for (const [internal, entry] of ENTRIES) {
    const values = matchTemplate(templateFor(entry, locale as Locale), path);
    if (values) return fillTemplate(internal, values) + suffix;
  }
  return externalPath;
}

// URL relative avec préfixe : "/es/flota/cuatrimotos" ; l'accueil donne "/es".
export function localizedHref(locale: string, href: string): string {
  const path = localizePath(locale, href);
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}
