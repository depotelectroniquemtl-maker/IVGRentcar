import type { CategorieAvecTarifs, TypeVehicule } from "@/lib/types";

// Calculs de prix des pages « réponse » (voir components/site/AnswerPage.tsx). Tout part de la
// grille tarifaire en base (catalogue public) : changer un tarif dans /admin/tarifs met ces pages
// à jour sans toucher aux textes.

// Nombre de jours d'un « mois » sur la page location au mois : 30 jours au tarif 15 jours et +.
export const JOURS_MOIS = 30;

export function categoriesDuType(catalogue: CategorieAvecTarifs[], type: TypeVehicule) {
  return catalogue
    .filter((c) => c.type === type)
    .sort((a, b) => (a.tarifs["1_3_jours"] ?? Infinity) - (b.tarifs["1_3_jours"] ?? Infinity));
}

// Plus bas et plus haut prix par jour, tous paliers confondus, pour un type de véhicule.
export function fourchetteParJour(catalogue: CategorieAvecTarifs[], type: TypeVehicule) {
  const prix = catalogue
    .filter((c) => c.type === type)
    .flatMap((c) => Object.values(c.tarifs))
    .filter((v): v is number => v !== null);
  if (prix.length === 0) return null;
  return { min: Math.min(...prix), max: Math.max(...prix) };
}

// Lignes du tableau « prix pour 30 jours » : une par catégorie ayant un tarif 15 jours et +,
// de la moins chère à la plus chère.
export function lignesMois(catalogue: CategorieAvecTarifs[]) {
  return catalogue
    .filter((c) => c.tarifs["15_plus_jours"] !== null)
    .map((c) => {
      const parJour = c.tarifs["15_plus_jours"] as number;
      return { categorie: c, parJour, total: parJour * JOURS_MOIS };
    })
    .sort((a, b) => a.total - b.total);
}

// Total mensuel le plus bas et le plus haut d'un type de véhicule (null si aucun tarif).
export function fourchetteMois(catalogue: CategorieAvecTarifs[], type: TypeVehicule) {
  const totaux = lignesMois(catalogue)
    .filter((l) => l.categorie.type === type)
    .map((l) => l.total);
  if (totaux.length === 0) return null;
  return { min: Math.min(...totaux), max: Math.max(...totaux) };
}

// Montant affiché dans les textes : séparateur de milliers de la langue (1 350, 1,350, 1350).
export function formatMontant(locale: string, value: number) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
}
