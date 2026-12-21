// Checklists d'accessoires des contrats IVJ, par modèle (automobile, quad, pasola).
// Les clés sont stockées dans contrats_location.accessoires (jsonb) : ne jamais supprimer
// ni renommer une clé existante, les contrats enregistrés en dépendent. Les libellés
// (espagnols, termes du document) servent au formulaire et au contrat imprimé ;
// « impression » remplace le libellé sur le contrat imprimé quand il diffère.
//
// Automobile : les 23 clés d'origine du contrat papier, dans l'ordre de la grille à
// 4 colonnes (dernière ligne à 3).
export const ACCESSOIRES_CONTRAT = [
  { key: "aire_acondicionado", label: "Aire acondicionado" },
  { key: "documentos", label: "Documentos" },
  { key: "llaveros", label: "Llaveros" },
  { key: "alfombra", label: "Alfombra / tapetes" },
  { key: "encendedor", label: "Encendedor" },
  { key: "micas", label: "Micas (vidrios tintados)" },
  { key: "antena", label: "Antena" },
  { key: "espejos", label: "Espejos" },
  { key: "radios", label: "Radio" },
  { key: "asientos", label: "Asientos" },
  { key: "gato", label: "Gato" },
  { key: "tapa_bocinas", label: "Tapa bocinas" },
  { key: "bateria", label: "Batería" },
  { key: "goma_repuesto", label: "Goma de repuesto" },
  { key: "tapa_gasolina", label: "Tapa de gasolina" },
  { key: "bocinas", label: "Bocinas" },
  { key: "limpia_brisas", label: "Limpiabrisas" },
  { key: "placa", label: "Placa" },
  { key: "cinturones", label: "Cinturones" },
  { key: "logos", label: "Logos" },
  { key: "revistas", label: "Revistas (documentos)" },
  { key: "vidrios", label: "Vidrios" },
  { key: "llaveros_rueda", label: "Llaveros de rueda" },
] as const;

// Quad et pasola : documentos, placa et espejos réutilisent les clés automobile (même
// objet) ; les autres sont des clés nouvelles, dans le même champ jsonb (aucune migration).
// « cascos » : case cochée, la quantité s'écrit à la main sur le contrat.
export const ACCESSOIRES_QUAD = [
  { key: "cascos", label: "Casco(s)", impression: "Casco(s) — cantidad: ____" },
  { key: "llaves", label: "Llaves" },
  { key: "placa", label: "Placa" },
  { key: "espejos", label: "Espejos" },
  { key: "documentos", label: "Documentos" },
  { key: "parrilla", label: "Parrilla (porta equipaje)" },
] as const;

export const ACCESSOIRES_PASOLA = [
  { key: "cascos", label: "Casco(s)", impression: "Casco(s) — cantidad: ____" },
  { key: "llaves", label: "Llaves" },
  { key: "placa", label: "Placa" },
  { key: "espejos", label: "Espejos" },
  { key: "documentos", label: "Documentos" },
  { key: "pata_apoyo", label: "Pata de apoyo" },
  { key: "baul", label: "Baúl (top case)" },
] as const;

export const NIVEAUX_ESSENCE = ["E", "1/4", "1/2", "3/4", "F"] as const;

// Modèle de contrat imprimé, choisi d'après categories_vehicules.type
// (NOT NULL, check in 'voiture' | 'quad' | 'scooter').
export const MODELES_CONTRAT = ["automovil", "quad", "pasola"] as const;
export type ModeleContrat = (typeof MODELES_CONTRAT)[number];

export function isModeleContrat(value: unknown): value is ModeleContrat {
  return typeof value === "string" && (MODELES_CONTRAT as readonly string[]).includes(value);
}

// Noms des modèles tels qu'imprimés (contrat en espagnol), identiques dans les 3 langues.
// Ici et non dans ContratViergeBouton : une constante exportée d'un module "use client"
// n'est pas lisible depuis un Server Component (page Réservations, page contrat vierge).
export const NOMS_MODELES: Record<ModeleContrat, string> = {
  automovil: "Automóvil",
  quad: "Quad",
  pasola: "Pasola",
};

// Repli sur le modèle automobile pour toute valeur absente ou inconnue.
export function modeleContratDeType(type: string | null | undefined): ModeleContrat {
  if (type === "quad") return "quad";
  if (type === "scooter") return "pasola";
  return "automovil";
}

export function accessoiresDuModele(modele: ModeleContrat) {
  if (modele === "quad") return ACCESSOIRES_QUAD;
  if (modele === "pasola") return ACCESSOIRES_PASOLA;
  return ACCESSOIRES_CONTRAT;
}

// Numéro affiché d'un contrat vierge : V-0001, V-0002… (préfixe « V- », jamais confondu
// avec un numéro de réservation, qui est un entier seul).
export function numeroContratVierge(numero: number): string {
  return `V-${String(numero).padStart(4, "0")}`;
}
