// Registre des paiements (migration 0046) : listes fermées et calculs des totaux.
//
// Seul endroit où sont calculés l'encaissé, le reste à payer et la caution détenue (fiche
// réservation, fiche client, reçu). Les montants additionnés sont toujours montant_usd :
// l'équivalent en dollars saisi par l'équipe (égal au montant pour un paiement en USD).
// Un paiement annulé ne compte jamais.

export const TYPES_PAIEMENT = ["acompte", "solde", "caution", "caution_rendue", "remboursement"] as const;
export type TypePaiement = (typeof TYPES_PAIEMENT)[number];

export const MOYENS_PAIEMENT = ["especes", "carte", "virement"] as const;
export type MoyenPaiement = (typeof MOYENS_PAIEMENT)[number];

export const DEVISES = ["usd", "dop"] as const;
export type Devise = (typeof DEVISES)[number];

export type Paiement = {
  type: string;
  montant_usd: number | string;
  annule_le: string | null;
};

export type ResumePaiements = {
  /** Loyer encaissé : acomptes + soldes − remboursements. */
  encaisse: number;
  /** Prix convenu − encaissé (négatif = trop-perçu). Null si aucun prix n'est fixé. */
  reste: number | null;
  /** Cautions reçues − cautions rendues. */
  cautionDetenue: number;
};

const centimes = (x: number | string) => Math.round(Number(x) * 100);

export function resumePaiements(prixTotal: number | string | null, paiements: Paiement[]): ResumePaiements {
  let encaisse = 0;
  let caution = 0;
  for (const p of paiements) {
    if (p.annule_le) continue;
    const c = centimes(p.montant_usd);
    if (p.type === "acompte" || p.type === "solde") encaisse += c;
    else if (p.type === "remboursement") encaisse -= c;
    else if (p.type === "caution") caution += c;
    else if (p.type === "caution_rendue") caution -= c;
  }
  return {
    encaisse: encaisse / 100,
    reste: prixTotal === null || prixTotal === "" ? null : (centimes(prixTotal) - encaisse) / 100,
    cautionDetenue: caution / 100,
  };
}

/** Montant affiché : « US$ 1,234.50 » ou « RD$ 5,000.00 » (séparateurs selon la langue, espace insécable). */
export function formatMontant(montant: number | string, devise: string, locale: string): string {
  const texte = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    Number(montant),
  );
  return `${devise === "dop" ? "RD$" : "US$"}\u00a0${texte}`; // espace insécable
}
