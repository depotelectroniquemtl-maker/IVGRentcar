// Tarification du formulaire de réservation (admin) : nombre de jours, prix par jour, prix total.
//
// Logique pure, sans React ni base de données, pour pouvoir la tester seule
// (scripts/test-prix-reservation.ts). Le formulaire l'utilise avec useReducer.
//
// Règles :
//  - Le nombre de jours vient de joursLocation (calendrier-dates.ts), la même règle que la base
//    et le contrat. Le tarif automatique par jour vient de calculer_prix_total (base) ÷ jours,
//    ce qui redonne exactement le tarif du palier de la catégorie.
//  - Mode « jour » : prix total = jours × prix par jour, recalculé à chaque changement.
//  - Mode « total » : le prix total a été saisi à la main (forfait, remise globale). Il ne
//    bouge plus quand les dates ou le véhicule changent ; le prix par jour affiché est
//    total ÷ jours, arrondi à 2 décimales (même calcul que le contrat).
//  - « manuel » (prix négocié) : le prix par jour diffère du tarif automatique, ou le total
//    a été saisi à la main. Un changement de dates ou de véhicule ne remplace alors jamais
//    le prix ; sinon le prix par jour suit le tarif automatique.
//  - Ouverture d'une réservation existante (ou préremplie) : rien n'est recalculé, le prix
//    total enregistré reste identique au centime.
//  - Rien n'est enregistré en plus en base : seul le prix total l'est (prix_total_usd).

export type ModePrix = "jour" | "total";

export type EtatPrix = {
  jours: number | null;
  autoJour: number | null;
  prixJour: string;
  total: string;
  mode: ModePrix;
  manuel: boolean;
  // Le premier tarif automatique reçu (ouverture) n'a pas encore été traité.
  ouvertureEnAttente: boolean;
  // À l'ouverture, un total vide est rempli avec le tarif automatique (nouvelle réservation,
  // y compris conversion d'une demande). Jamais pour une réservation existante.
  remplirSiVide: boolean;
};

export type ActionPrix =
  | { type: "jours"; jours: number | null }
  | { type: "auto"; autoJour: number | null }
  | { type: "prixJour"; valeur: string }
  | { type: "total"; valeur: string }
  | { type: "revenirAuto" };

// Arrondi au centime, identique à l'ancien calcul du contrat (Math.round(x × 100) / 100) :
// le prix par jour affiché sur les contrats existants ne change pas d'un centime.
export function arrondi2(x: number): number {
  return Math.round(x * 100) / 100;
}

// Comparaison au centime près (le champ accepte deux décimales, la base renvoie un numeric).
export function memePrix(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.005;
}

function nombre(valeur: string): number | null {
  if (valeur.trim() === "") return null;
  const n = Number(valeur);
  return Number.isFinite(n) ? n : null;
}

function texte(x: number): string {
  return String(arrondi2(x));
}

// Prix total = jours × prix par jour, au centime.
export function totalDepuisPrixJour(jours: number, prixJour: number): number {
  return arrondi2(jours * prixJour);
}

// Prix par jour = total ÷ jours, arrondi à 2 décimales (même calcul que le contrat).
export function prixJourDepuisTotal(total: number, jours: number): number {
  return arrondi2(total / jours);
}

export function etatInitial({
  total,
  jours,
  remplirSiVide,
}: {
  total: string;
  jours: number | null;
  remplirSiVide: boolean;
}): EtatPrix {
  const base = { jours, autoJour: null, total, ouvertureEnAttente: true, remplirSiVide };
  const t = nombre(total);
  if (t === null || jours === null) {
    return { ...base, prixJour: "", mode: "jour", manuel: t !== null };
  }
  const pj = prixJourDepuisTotal(t, jours);
  // Total qui tombe juste au centime : on l'affiche comme jours × prix par jour.
  // Sinon (ex. 500 US$ sur 3 jours) : c'est un total convenu.
  if (memePrix(totalDepuisPrixJour(jours, pj), t)) {
    return { ...base, prixJour: texte(pj), mode: "jour", manuel: true };
  }
  return { ...base, prixJour: "", mode: "total", manuel: true };
}

function avecTotalRecalcule(etat: EtatPrix): EtatPrix {
  const pj = nombre(etat.prixJour);
  if (etat.jours === null || pj === null) return etat;
  return { ...etat, total: texte(totalDepuisPrixJour(etat.jours, pj)) };
}

function appliquerAuto(etat: EtatPrix, autoJour: number): EtatPrix {
  return avecTotalRecalcule({ ...etat, prixJour: texte(autoJour), mode: "jour", manuel: false });
}

export function reducerPrix(etat: EtatPrix, action: ActionPrix): EtatPrix {
  switch (action.type) {
    case "jours": {
      if (action.jours === etat.jours) return etat;
      const suivant = { ...etat, jours: action.jours };
      // Mode total : le total convenu ne bouge pas, seul le prix par jour affiché change.
      return suivant.mode === "jour" ? avecTotalRecalcule(suivant) : suivant;
    }
    case "auto": {
      const { autoJour } = action;
      if (etat.ouvertureEnAttente) {
        const suivant = { ...etat, autoJour, ouvertureEnAttente: false };
        if (autoJour === null) return suivant;
        if (nombre(etat.total) === null) {
          return etat.remplirSiVide ? appliquerAuto(suivant, autoJour) : { ...suivant, manuel: false };
        }
        // Prix enregistré : jamais modifié. Il est « négocié » s'il diffère du tarif.
        if (suivant.mode === "jour") {
          const pj = nombre(suivant.prixJour);
          return { ...suivant, manuel: pj === null || !memePrix(pj, autoJour) };
        }
        return suivant;
      }
      const suivant = { ...etat, autoJour };
      if (autoJour === null || etat.manuel) return suivant;
      return appliquerAuto(suivant, autoJour);
    }
    case "prixJour": {
      const pj = nombre(action.valeur);
      const suivant: EtatPrix = {
        ...etat,
        prixJour: action.valeur,
        mode: "jour",
        manuel: action.valeur.trim() !== "" && (etat.autoJour === null || pj === null || !memePrix(pj, etat.autoJour)),
      };
      if (pj === null) return { ...suivant, total: "" };
      return avecTotalRecalcule(suivant);
    }
    case "total":
      return { ...etat, total: action.valeur, mode: "total", manuel: true };
    case "revenirAuto":
      return etat.autoJour === null ? etat : appliquerAuto(etat, etat.autoJour);
  }
}

// Prix par jour à afficher : la saisie en mode jour, total ÷ jours en mode total.
export function prixJourAffiche(etat: EtatPrix): string {
  if (etat.mode === "jour") return etat.prixJour;
  const t = nombre(etat.total);
  if (t === null || etat.jours === null) return "";
  return texte(prixJourDepuisTotal(t, etat.jours));
}

export type ErreurPrix = "jours" | "prix_jour" | null;

// Validation : nombre de jours ≥ 1 et prix par jour > 0.
export function erreurPrix(etat: EtatPrix): ErreurPrix {
  if (etat.jours === null || etat.jours < 1) return "jours";
  const pj = nombre(prixJourAffiche(etat));
  if (pj === null || pj <= 0) return "prix_jour";
  return null;
}

// Le bouton « Revenir au tarif automatique » n'a de sens que s'il change quelque chose.
export function peutRevenirAuto(etat: EtatPrix): boolean {
  if (etat.autoJour === null) return false;
  if (etat.mode === "total") return true;
  const pj = nombre(etat.prixJour);
  return pj === null || !memePrix(pj, etat.autoJour);
}

// Assurance (migration 0051) : prix par jour saisi dans la réservation, colonne
// reservations.assurance_prix_jour_usd. Le montant de l'assurance = prix par jour × jours ;
// il n'est jamais compris dans prix_total_usd (prix de la location seule) mais s'ajoute au
// montant à payer (solde du contrat, paiements, reçus).

/** Montant de l'assurance pour la location, au centime. Null si aucun prix d'assurance. */
export function montantAssurance(
  assuranceJour: number | string | null | undefined,
  jours: number | null,
): number | null {
  if (assuranceJour === null || assuranceJour === undefined || assuranceJour === "" || jours === null) return null;
  const pj = Number(assuranceJour);
  if (!Number.isFinite(pj) || pj <= 0) return null;
  return totalDepuisPrixJour(jours, pj);
}

/** Montant à payer = prix de la location + assurance. Null si aucun prix de location. */
export function montantAPayer(
  prixTotal: number | string | null | undefined,
  assuranceJour: number | string | null | undefined,
  jours: number | null,
): number | null {
  if (prixTotal === null || prixTotal === undefined || prixTotal === "") return null;
  return arrondi2(Number(prixTotal) + (montantAssurance(assuranceJour, jours) ?? 0));
}

/**
 * Solde à imprimer quand un prix d'assurance existe. Le solde enregistré au contrat
 * (contrats_location.solde_usd) a pu être calculé avant la saisie de l'assurance
 * (prix de la location − acompte) : dans ce cas seulement, l'assurance lui est ajoutée.
 * Un solde modifié à la main (autre valeur) est imprimé tel quel.
 */
export function soldeAvecAssurance(
  soldeEnregistre: number | string | null | undefined,
  prixTotal: number | string | null | undefined,
  abono: number | string | null | undefined,
  assurance: number | null,
): number | null {
  if (soldeEnregistre === null || soldeEnregistre === undefined || soldeEnregistre === "") return null;
  const solde = Number(soldeEnregistre);
  if (assurance === null || prixTotal === null || prixTotal === undefined || prixTotal === "") return solde;
  const sansAssurance = Number(prixTotal) - (abono === null || abono === undefined || abono === "" ? 0 : Number(abono));
  return memePrix(solde, sansAssurance) ? arrondi2(solde + assurance) : solde;
}

/**
 * Solde imprimé sur le contrat. Solde enregistré : voir soldeAvecAssurance. Aucun solde
 * enregistré (contrat pas encore finalisé, ou acompte jamais saisi) : location + assurance
 * − acompte. Null seulement sans prix de location.
 */
export function soldeAImprimer(
  soldeEnregistre: number | string | null | undefined,
  prixTotal: number | string | null | undefined,
  abono: number | string | null | undefined,
  assurance: number | null,
): number | null {
  if (soldeEnregistre !== null && soldeEnregistre !== undefined && soldeEnregistre !== "") {
    return soldeAvecAssurance(soldeEnregistre, prixTotal, abono, assurance);
  }
  if (prixTotal === null || prixTotal === undefined || prixTotal === "") return null;
  const acompte = abono === null || abono === undefined || abono === "" ? 0 : Number(abono);
  return arrondi2(Number(prixTotal) + (assurance ?? 0) - acompte);
}
