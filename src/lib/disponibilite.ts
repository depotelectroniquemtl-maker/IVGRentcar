// Règle de disponibilité d'un véhicule physique entre deux réservations.
//
// Une nouvelle réservation peut commencer le jour où une autre se termine si la livraison
// a lieu au moins « délai de préparation » après le retour prévu (vérification, nettoyage,
// plein, petit retard). Ce délai dépend de la catégorie (migration 0048,
// categories_vehicules.marge_preparation_minutes) : 2 h par défaut, 0 pour les quads, qui
// peuvent repartir à l'heure exacte de leur retour. Comparaison en date ET heure complètes, heure locale de Las Terrenas
// telle qu'elle est saisie (pas d'heure d'été en République dominicaine : aucune conversion).
//
// Deux réservations A et B du même véhicule sont en conflit si
//   début_A < fin_B + marge  ET  début_B < fin_A + marge.
// Heure absente (aucune heure inventée, comportement sûr) : début à minuit le jour de début ;
// fin = tout le jour de fin (minuit le lendemain), sans marge.
//
// La base applique exactement la même règle (contrainte pas_de_chevauchement, migrations
// 0042 et 0048, délai copié sur chaque réservation) : c'est elle qui tranche en dernier, y
// compris pour deux enregistrements simultanés. Ce module ne sert qu'à expliquer un refus.

/** Délai par défaut (catégorie inconnue, ou migration 0048 pas encore appliquée). */
export const MARGE_PREPARATION_MINUTES = 120;

export type PeriodeReservation = {
  date_debut: string; // AAAA-MM-JJ
  date_fin: string;
  heure_debut: string | null; // HH:MM ou HH:MM:SS
  heure_fin: string | null;
};

const MINUTES_PAR_JOUR = 24 * 60;

function jourEnMinutes(iso: string): number {
  const [a, m, j] = iso.split("-").map(Number);
  return Date.UTC(a, m - 1, j) / 60_000;
}

function heureEnMinutes(heure: string): number {
  const [h, m] = heure.split(":").map(Number);
  return h * 60 + m;
}

/** Début de la réservation, en minutes absolues (heure locale). */
export function debutMinutes(p: PeriodeReservation): number {
  return jourEnMinutes(p.date_debut) + (p.heure_debut ? heureEnMinutes(p.heure_debut) : 0);
}

/** Fin de la réservation marge comprise ; sans heure de retour, minuit le lendemain. */
export function finAvecMargeMinutes(p: PeriodeReservation, marge = MARGE_PREPARATION_MINUTES): number {
  if (!p.heure_fin) return jourEnMinutes(p.date_fin) + MINUTES_PAR_JOUR;
  return jourEnMinutes(p.date_fin) + heureEnMinutes(p.heure_fin) + marge;
}

/** Deux réservations du même véhicule (donc de la même catégorie et du même délai). */
export function enConflit(a: PeriodeReservation, b: PeriodeReservation, marge = MARGE_PREPARATION_MINUTES): boolean {
  return debutMinutes(a) < finAvecMargeMinutes(b, marge) && debutMinutes(b) < finAvecMargeMinutes(a, marge);
}

/** Pour une location d'une journée, l'heure de retour ne peut pas précéder la prise en charge. */
export function heuresCoherentes(p: PeriodeReservation): boolean {
  if (p.date_debut !== p.date_fin || !p.heure_debut || !p.heure_fin) return true;
  return heureEnMinutes(p.heure_fin) >= heureEnMinutes(p.heure_debut);
}

function versDateHeure(minutes: number): { date: string; heure: string } {
  const jour = Math.floor(minutes / MINUTES_PAR_JOUR);
  const reste = minutes - jour * MINUTES_PAR_JOUR;
  const date = new Date(jour * MINUTES_PAR_JOUR * 60_000).toISOString().slice(0, 10);
  const h = String(Math.floor(reste / 60)).padStart(2, "0");
  const m = String(reste % 60).padStart(2, "0");
  return { date, heure: `${h}:${m}` };
}

export type ExplicationConflit =
  // La réservation existante est rendue avant (ou pendant) la nouvelle : livraison possible
  // au plus tôt au retour + marge.
  | { type: "rendu"; retourDate: string; retourHeure: string; possibleDate: string; possibleHeure: string }
  // La réservation existante commence après : retour au plus tard début − marge.
  | { type: "suivante"; debutDate: string; debutHeure: string; limiteDate: string; limiteHeure: string }
  // Heure absente sur la réservation existante : seules les dates peuvent être citées.
  | { type: "dates"; debut: string; fin: string };

export function expliquerConflit(
  nouvelle: PeriodeReservation,
  existante: PeriodeReservation,
  marge = MARGE_PREPARATION_MINUTES,
): ExplicationConflit {
  if (debutMinutes(existante) <= debutMinutes(nouvelle)) {
    if (!existante.heure_fin) return { type: "dates", debut: existante.date_debut, fin: existante.date_fin };
    const possible = versDateHeure(finAvecMargeMinutes(existante, marge));
    return {
      type: "rendu",
      retourDate: existante.date_fin,
      retourHeure: existante.heure_fin.slice(0, 5),
      possibleDate: possible.date,
      possibleHeure: possible.heure,
    };
  }
  if (!existante.heure_debut) return { type: "dates", debut: existante.date_debut, fin: existante.date_fin };
  const limite = versDateHeure(debutMinutes(existante) - marge);
  return {
    type: "suivante",
    debutDate: existante.date_debut,
    debutHeure: existante.heure_debut.slice(0, 5),
    limiteDate: limite.date,
    limiteHeure: limite.heure,
  };
}

// ---------------------------------------------------------------------------------------
// Blocages et état du véhicule (migration 0045)
// ---------------------------------------------------------------------------------------
// Une réservation active ne peut pas chevaucher un blocage du même véhicule, ni porter sur
// un véhicule en maintenance ou hors service. Un blocage occupe des jours entiers, bornes
// incluses : la comparaison se fait sur les jours seulement (daterange '[]' en base, comme
// disponibilite_vehicule), les heures ne comptent pas. La base applique la même règle
// (déclencheurs verifier_reservation_disponible et verifier_blocage_libre) et tranche en
// dernier ; ce module sert à expliquer le refus avant l'enregistrement.

export const ETATS_HORS_SERVICE = ["maintenance", "hors_service"] as const;
export type EtatHorsService = (typeof ETATS_HORS_SERVICE)[number];

export type PeriodeJours = { date_debut: string; date_fin: string }; // AAAA-MM-JJ, bornes incluses

/** Vrai si les deux périodes ont au moins un jour en commun. */
export function joursSeChevauchent(a: PeriodeJours, b: PeriodeJours): boolean {
  return a.date_debut <= b.date_fin && b.date_debut <= a.date_fin;
}

export function estHorsService(etat: string | null | undefined): etat is EtatHorsService {
  return (ETATS_HORS_SERVICE as readonly string[]).includes(etat ?? "");
}

// Codes d'erreur renvoyés par les déclencheurs de la migration 0045.
export const ERREUR_BLOCAGE = "IVJ01"; // réservation sur un blocage ; détail « début|fin »
export const ERREUR_HORS_SERVICE = "IVJ02"; // véhicule en maintenance / hors service ; détail = état
export const ERREUR_RESERVATION_SOUS_BLOCAGE = "IVJ03"; // blocage sur une réservation ; détail « n°|début|fin »

/**
 * Faut-il vérifier blocages et état ? Seulement à la création, au changement de véhicule ou
 * de dates, ou à la réactivation d'une réservation annulée (même règle que la base).
 */
export function controleDisponibiliteRequis(
  avant: (PeriodeJours & { vehicule_id: string; statut: string }) | null,
  apres: PeriodeJours & { vehicule_id: string; statut: string },
): boolean {
  if (apres.statut === "annulee") return false;
  if (!avant || avant.statut === "annulee") return true;
  return (
    avant.vehicule_id !== apres.vehicule_id ||
    avant.date_debut !== apres.date_debut ||
    avant.date_fin !== apres.date_fin
  );
}

export const MOTIFS_ANNULATION = ["client_annule", "non_presente", "vehicule_indisponible", "doublon", "autre"] as const;
export type MotifAnnulation = (typeof MOTIFS_ANNULATION)[number];
export function estMotifAnnulation(v: string | null | undefined): v is MotifAnnulation {
  return (MOTIFS_ANNULATION as readonly string[]).includes(v ?? "");
}
