// Règle de disponibilité d'un véhicule physique entre deux réservations.
//
// Une nouvelle réservation peut commencer le jour où une autre se termine si la livraison
// a lieu au moins MARGE_PREPARATION_MINUTES après le retour prévu (vérification, nettoyage,
// plein, petit retard). Comparaison en date ET heure complètes, heure locale de Las Terrenas
// telle qu'elle est saisie (pas d'heure d'été en République dominicaine : aucune conversion).
//
// Deux réservations A et B du même véhicule sont en conflit si
//   début_A < fin_B + marge  ET  début_B < fin_A + marge.
// Heure absente (aucune heure inventée, comportement sûr) : début à minuit le jour de début ;
// fin = tout le jour de fin (minuit le lendemain), sans marge.
//
// La base applique exactement la même règle (contrainte pas_de_chevauchement, migration
// 0042, fonction public.marge_preparation()) : c'est elle qui tranche en dernier, y compris
// pour deux enregistrements simultanés. Ce module ne sert qu'à expliquer un refus.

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
export function finAvecMargeMinutes(p: PeriodeReservation): number {
  if (!p.heure_fin) return jourEnMinutes(p.date_fin) + MINUTES_PAR_JOUR;
  return jourEnMinutes(p.date_fin) + heureEnMinutes(p.heure_fin) + MARGE_PREPARATION_MINUTES;
}

export function enConflit(a: PeriodeReservation, b: PeriodeReservation): boolean {
  return debutMinutes(a) < finAvecMargeMinutes(b) && debutMinutes(b) < finAvecMargeMinutes(a);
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
): ExplicationConflit {
  if (debutMinutes(existante) <= debutMinutes(nouvelle)) {
    if (!existante.heure_fin) return { type: "dates", debut: existante.date_debut, fin: existante.date_fin };
    const possible = versDateHeure(finAvecMargeMinutes(existante));
    return {
      type: "rendu",
      retourDate: existante.date_fin,
      retourHeure: existante.heure_fin.slice(0, 5),
      possibleDate: possible.date,
      possibleHeure: possible.heure,
    };
  }
  if (!existante.heure_debut) return { type: "dates", debut: existante.date_debut, fin: existante.date_fin };
  const limite = versDateHeure(debutMinutes(existante) - MARGE_PREPARATION_MINUTES);
  return {
    type: "suivante",
    debutDate: existante.date_debut,
    debutHeure: existante.heure_debut.slice(0, 5),
    limiteDate: limite.date,
    limiteHeure: limite.heure,
  };
}
