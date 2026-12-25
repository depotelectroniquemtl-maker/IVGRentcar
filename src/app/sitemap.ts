import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { absoluteUrl } from "@/lib/seo";
import { getCatalogue } from "@/lib/data/catalogue";
import { FLEET_HUBS, FLEET_PAGE_SLUGS, categoryForSlug } from "@/lib/fleet-pages";
import { PLACE_SLUGS, placePath } from "@/lib/places";
import { BLOG_SLUGS, blogPath } from "@/lib/blog-config";

// Segment SANS préfixe de langue — chaque page publique du site, préfixée ensuite par
// chacune des 3 locales (y compris "es", la langue par défaut, qui garde son préfixe
// puisque le routing next-intl est en localePrefix "always").
const STATIC_PATHS = [
  "",
  "/flotte",
  ...FLEET_HUBS.map((hub) => `/flotte/${hub}`),
  "/las-terrenas",
  ...PLACE_SLUGS.map(placePath),
  "/aeroport-el-catey-las-terrenas",
  "/guide-location-las-terrenas",
  "/location-voiture-automatique-las-terrenas",
  "/location-voiture-au-mois-las-terrenas",
  "/guide-quad-las-terrenas",
  "/blog",
  ...BLOG_SLUGS.map(blogPath),
  "/faq",
  "/contact",
  "/reservar",
  "/conditions",
  "/mentions-legales",
  "/confidentialite",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Pages véhicule : seulement celles dont la catégorie est active (les autres répondent 404).
  const catalogue = await getCatalogue();
  const vehiclePaths = FLEET_PAGE_SLUGS.filter((slug) => categoryForSlug(slug, catalogue)).map(
    (slug) => `/flotte/${slug}`,
  );

  return [...STATIC_PATHS, ...vehiclePaths].flatMap((path) =>
    routing.locales.map((locale) => ({
      url: absoluteUrl(locale, path),
      // Pas de lastModified : aucune date de modification fiable n'existe pour ces pages (le
      // catalogue lu ne la fournit pas, les textes sont dans le code). `new Date()` changeait à
      // chaque génération, ce que les moteurs apprennent à ignorer.
      alternates: {
        languages: Object.fromEntries(
          routing.locales.map((l) => [l, absoluteUrl(l, path)]),
        ),
      },
    })),
  );
}
