import type { CategorieAvecTarifs } from "@/lib/types";

// Pages publiques « véhicule » et « hub » (SEO local). La catégorie d'une page est retrouvée
// par categories_vehicules.slug (stable, voir migration 0033) et non par son nom : renommer
// une catégorie ne change donc pas l'URL. Catégorie inactive ou sans slug → 404, jamais de
// page pour un véhicule que la base ne confirme pas.
export type FleetHub = "quads" | "voitures" | "scooters";

export const FLEET_HUBS: FleetHub[] = ["quads", "voitures", "scooters"];

export function isFleetHub(value: string): value is FleetHub {
  return (FLEET_HUBS as string[]).includes(value);
}

// Clés de messages (fleetPages.ui) du libellé de chaque page de catégorie et de son lien « voir tout ».
export const FLEET_HUB_LABEL_KEY: Record<FleetHub, string> = {
  quads: "hub_quads",
  voitures: "hub_voitures",
  scooters: "hub_scooters",
};
export const FLEET_HUB_SEE_ALL_KEY: Record<FleetHub, string> = {
  quads: "see_all_quads",
  voitures: "see_all_cars",
  scooters: "see_all_scooters",
};

export const FLEET_PAGE_SLUGS = [
  "quad-300cc",
  "kia-seltos",
  "kia-picanto",
  "suzuki-xl7",
  "hyundai-tucson-4x4",
  "changan",
  "pasola-175cc",
] as const;

export type FleetPageSlug = (typeof FLEET_PAGE_SLUGS)[number];

export type FleetPhoto = { src: string; width: number; height: number };

type FleetPageConfig = {
  // null : pas de page de catégorie ; la fiche se rattache alors à /flotte.
  hub: FleetHub | null;
  // Nom affiché (identique dans les 3 langues : nom de modèle).
  label: string;
  photos: FleetPhoto[];
  related: FleetPageSlug[];
};

export const FLEET_PAGES: Record<FleetPageSlug, FleetPageConfig> = {
  "quad-300cc": {
    hub: "quads",
    label: "Quad 300cc",
    photos: [
      { src: "/fleet/quads-beach.JPG", width: 1800, height: 1013 },
      { src: "/fleet/quad-group.JPG", width: 1800, height: 1013 },
      { src: "/fleet/quad-road.JPG", width: 1800, height: 1013 },
    ],
    related: [],
  },
  "kia-seltos": {
    hub: "voitures",
    label: "Kia Seltos",
    photos: [
      { src: "/fleet/kia-seltos-2027-front.jpg", width: 1500, height: 1125 },
      { src: "/fleet/kia-seltos-2027-toit.jpg", width: 1500, height: 1125 },
      { src: "/fleet/kia-seltos-2027-sunroof.jpg", width: 1500, height: 1125 },
      { src: "/fleet/kia-seltos-2027-trunk.jpg", width: 1500, height: 1125 },
      { src: "/fleet/kia-seltos-2027-rear.jpg", width: 1500, height: 1125 },
    ],
    related: ["suzuki-xl7", "hyundai-tucson-4x4"],
  },
  "kia-picanto": {
    hub: "voitures",
    label: "Kia Picanto 2027",
    photos: [
      { src: "/fleet/kia-picanto-front.jpg", width: 1500, height: 1125 },
      { src: "/fleet/kia-picanto-side.jpg", width: 1500, height: 1125 },
      { src: "/fleet/kia-picanto-angle.jpg", width: 1500, height: 1125 },
    ],
    related: ["kia-seltos", "suzuki-xl7"],
  },
  "suzuki-xl7": {
    hub: "voitures",
    label: "Suzuki XL7",
    photos: [{ src: "/fleet/suzuki-black.jpg", width: 1024, height: 1536 }],
    related: ["kia-seltos", "hyundai-tucson-4x4"],
  },
  "hyundai-tucson-4x4": {
    hub: "voitures",
    label: "Hyundai Tucson 4x4",
    // Photos réelles du véhicule (déc. 2026).
    photos: [
      { src: "/fleet/hyundai-tucson-las-terrenas-principale.jpg", width: 1500, height: 1125 },
      { src: "/fleet/hyundai-tucson-las-terrenas-trois-quarts-avant.jpg", width: 1500, height: 1125 },
      { src: "/fleet/hyundai-tucson-las-terrenas-face.jpg", width: 1500, height: 1125 },
    ],
    related: ["kia-seltos", "suzuki-xl7"],
  },
  changan: {
    hub: "voitures",
    label: "Changan",
    // Photos réelles du véhicule (déc. 2026). Modèle et année non confirmés : absents des noms.
    photos: [
      { src: "/fleet/changan-rouge-las-terrenas-principale.jpg", width: 960, height: 720 },
      { src: "/fleet/changan-rouge-las-terrenas-avant-droit.jpg", width: 840, height: 630 },
      { src: "/fleet/changan-rouge-las-terrenas-trois-quarts-avant.jpg", width: 912, height: 684 },
    ],
    related: ["kia-picanto", "kia-seltos"],
  },
  "pasola-175cc": {
    hub: "scooters",
    label: "Pasola 175cc",
    photos: [{ src: "/fleet/BWS-175-Lateral-derecho.png", width: 1080, height: 1080 }],
    related: ["quad-300cc"],
  },
};

// Caution (garantie contre les dégâts) affichée sur chaque fiche, en US$. Il n'existe aucune
// caution par véhicule ou par catégorie en base (reservations.caution_usd est une saisie
// manuelle par réservation) : ces montants publiés vivent donc ici, à garder alignés avec la
// page Conditions de location (messages/*.json, legal.conditions). null = aucune caution.
export const FLEET_DEPOSIT_USD: Record<FleetPageSlug, number | null> = {
  "kia-seltos": 1000,
  "kia-picanto": 500,
  "suzuki-xl7": 500,
  "hyundai-tucson-4x4": 500,
  changan: 500,
  "quad-300cc": 300,
  "pasola-175cc": 200,
};

// Montant en US$ écrit comme sur la page Conditions : « 1 000 US$ », « US$1,000 », « US$ 1,000 ».
export function formatDepositUsd(amount: number, locale: string): string {
  if (locale === "fr") {
    const n = String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
    return `${n}\u00a0US$`;
  }
  const n = String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return locale === "es" ? `US$ ${n}` : `US$${n}`;
}

export function isFleetPageSlug(value: string): value is FleetPageSlug {
  return (FLEET_PAGE_SLUGS as readonly string[]).includes(value);
}

// Slug de page d'une catégorie (undefined = pas de page publique pour elle).
export function slugForCategory(categorie: { slug: string | null }): FleetPageSlug | undefined {
  return categorie.slug && isFleetPageSlug(categorie.slug) ? categorie.slug : undefined;
}

// Catégorie active correspondant à un slug (undefined = page indisponible → 404).
export function categoryForSlug(
  slug: FleetPageSlug,
  catalogue: CategorieAvecTarifs[],
): CategorieAvecTarifs | undefined {
  return catalogue.find((c) => c.slug === slug);
}

export function slugsForHub(hub: FleetHub): FleetPageSlug[] {
  return FLEET_PAGE_SLUGS.filter((slug) => FLEET_PAGES[slug].hub === hub);
}
