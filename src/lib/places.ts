// Pages « Lieux à découvrir » (déc. 2026) : un article par lieu, rattaché à /las-terrenas.
// La clé est le slug INTERNE (dossier [lieu]) ; l'adresse de chaque langue est dans
// src/i18n/pathnames.ts (seule la péninsule a un nom traduit). Les textes sont dans
// src/messages/*.json, sous placePages.pages.<slug>.

export type PlacePhoto = {
  src: string;
  width: number;
  height: number;
  // Crédit obligatoire des licences Creative Commons, affiché sous la photo (lien vers la page
  // Wikimedia Commons, qui donne la licence). Photos redimensionnées à 1280 px et passées en WebP.
  // Absent pour les photos du client.
  credit?: { author: string; license: string; sourceUrl: string };
};

export type Place = {
  // Quads seulement autour de Las Terrenas (règle du client) ; El Limón confirmé le 24 déc. 2026.
  quads: boolean;
  schemaType: "TouristAttraction" | "TouristDestination";
  photo: PlacePhoto | null;
};

// Ordre d'affichage des listes (page Las Terrenas, bandeau de l'accueil, « Autres lieux »).
export const PLACE_SLUGS = [
  "playa-bonita",
  "pueblo-de-los-pescadores",
  "el-limon",
  "peninsule-de-samana",
] as const;

export type PlaceSlug = (typeof PLACE_SLUGS)[number];

export const PLACES: Record<PlaceSlug, Place> = {
  "playa-bonita": {
    quads: true,
    schemaType: "TouristAttraction",
    photo: { src: "/blog/plage-rochers-palmiers-las-terrenas.webp", width: 1600, height: 900 },
  },
  "pueblo-de-los-pescadores": {
    quads: true,
    schemaType: "TouristAttraction",
    photo: { src: "/blog/baie-las-terrenas-bateaux-pecheurs.webp", width: 1600, height: 900 },
  },
  "el-limon": {
    quads: true,
    schemaType: "TouristAttraction",
    photo: {
      src: "/places/salto-el-limon.webp",
      width: 1280,
      height: 960,
      credit: {
        author: "-wuppertaler",
        license: "CC BY 4.0",
        sourceUrl:
          "https://commons.wikimedia.org/wiki/File:DOM_Santa_B%C3%A1rbara_de_Saman%C3%A1,_El_Lim%C3%B3n,_Monumento_Natural_Salto_El_Lim%C3%B3n_0014.jpg",
      },
    },
  },
  "peninsule-de-samana": {
    quads: false,
    schemaType: "TouristDestination",
    photo: {
      src: "/places/playa-rincon-samana.webp",
      width: 1280,
      height: 853,
      credit: {
        author: "Thomas Berwing",
        license: "CC BY-SA 4.0",
        sourceUrl:
          "https://commons.wikimedia.org/wiki/File:20220124-DJI_0200.jpg",
      },
    },
  },
};

export function isPlaceSlug(value: string): value is PlaceSlug {
  return Object.prototype.hasOwnProperty.call(PLACES, value);
}

export function placePath(slug: PlaceSlug): string {
  return `/las-terrenas/${slug}`;
}
