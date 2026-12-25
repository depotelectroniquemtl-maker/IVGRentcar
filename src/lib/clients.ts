// Fiche client 360° (migration 0047) : listes fermées, chiffres de l'en-tête, chronologie et
// repérage des doublons. Fonctions pures : la page lit les données, ce module les met en forme.
//
// Une seule source de vérité par règle :
//   - total encaissé : resumePaiements (src/lib/paiements.ts) ;
//   - doublons : téléphone normalisé ou courriel identique, comme trouverCandidats
//     (src/lib/demandes/correspondance.ts) ;
//   - « aujourd'hui » : jour de Las Terrenas, fourni par l'appelant (aujourdhui()).
import { courrielNormalise, telephoneNormalise } from "@/lib/demandes/correspondance";
import { SOURCES } from "@/lib/demandes/libelles";
import { resumePaiements, type Paiement } from "@/lib/paiements";
import { jourLocal } from "@/lib/calendrier-dates";

export const ETIQUETTES = ["vip", "recurrent", "a_eviter", "agence"] as const;
export type Etiquette = (typeof ETIQUETTES)[number];
export const estEtiquette = (v: string): v is Etiquette => (ETIQUETTES as readonly string[]).includes(v);

// Mêmes valeurs que la source d'une demande, plus trois origines propres au client.
export const SOURCES_CLIENT = [...SOURCES, "recommandation", "agence", "reseaux_sociaux"] as const;
export type SourceClient = (typeof SOURCES_CLIENT)[number];
export const estSourceClient = (v: string | null | undefined): v is SourceClient =>
  !!v && (SOURCES_CLIENT as readonly string[]).includes(v);

// ---------------------------------------------------------------------------------------
// En-tête : chiffres clés
// ---------------------------------------------------------------------------------------
export type ReservationClient = {
  id: string;
  numero: number;
  date_debut: string;
  date_fin: string;
  statut: string;
  created_at: string;
  annulee_le?: string | null;
  motif_annulation?: string | null;
  date_retour_reelle?: string | null;
  categorie?: string | null;
};

export type ChiffresClient = {
  locations: number; // réservations non annulées
  totalEncaisse: number; // loyers encaissés, toutes réservations
  derniereLocation: string | null; // date de début de la dernière location commencée
  prochaineLocation: string | null; // date de début de la prochaine location
};

export function chiffresClient(reservations: ReservationClient[], paiements: Paiement[], aujourdhui: string): ChiffresClient {
  const actives = reservations.filter((r) => r.statut !== "annulee");
  const commencees = actives.filter((r) => r.date_debut <= aujourdhui).map((r) => r.date_debut).sort();
  const aVenir = actives.filter((r) => r.date_debut > aujourdhui).map((r) => r.date_debut).sort();
  return {
    locations: actives.length,
    totalEncaisse: resumePaiements(null, paiements).encaisse,
    derniereLocation: commencees.at(-1) ?? null,
    prochaineLocation: aVenir[0] ?? null,
  };
}

// ---------------------------------------------------------------------------------------
// Chronologie
// ---------------------------------------------------------------------------------------
export type EvenementClient = {
  quand: string; // horodatage ISO, pour le tri
  type:
    | "fiche_creee"
    | "fiche_modifiee"
    | "demande"
    | "reservation_creee"
    | "reservation_annulee"
    | "contrat_signe"
    | "retour"
    | "paiement"
    | "paiement_annule";
  // Données affichées (libellés traduits par la page).
  reservationId?: string;
  numero?: number;
  detail?: Record<string, string | number | null>;
};

export type DonneesChronologie = {
  client: { created_at: string };
  demandes: { id: string; created_at: string; statut: string; source: string }[];
  reservations: ReservationClient[];
  contrats: { reservation_id: string; signe_a: string | null }[];
  paiements: (Paiement & {
    reservation_id: string;
    numero: number;
    created_at: string;
    montant: number | string;
    devise: string;
    annule_motif?: string | null;
  })[];
  // Journal (admins seulement) : modifications de la fiche.
  modifications: { created_at: string; nom_utilisateur: string | null; champs: string[] }[];
};

export function chronologieClient(d: DonneesChronologie): EvenementClient[] {
  const numeros = new Map(d.reservations.map((r) => [r.id, r.numero]));
  const ev: EvenementClient[] = [{ quand: d.client.created_at, type: "fiche_creee" }];
  // Modifications regroupées : une ligne par personne et par jour (Las Terrenas), avec les
  // champs distincts modifiés ce jour-là ; l'heure affichée est celle de la dernière.
  const groupes = new Map<string, { quand: string; par: string | null; champs: Set<string> }>();
  for (const m of d.modifications) {
    const cle = `${jourLocal(m.created_at)}|${m.nom_utilisateur ?? ""}`;
    const g = groupes.get(cle) ?? { quand: m.created_at, par: m.nom_utilisateur, champs: new Set<string>() };
    if (m.created_at > g.quand) g.quand = m.created_at;
    m.champs.forEach((c) => g.champs.add(c));
    groupes.set(cle, g);
  }
  for (const g of groupes.values()) {
    ev.push({ quand: g.quand, type: "fiche_modifiee", detail: { par: g.par, champs: g.champs.size } });
  }
  for (const x of d.demandes) {
    ev.push({ quand: x.created_at, type: "demande", detail: { statut: x.statut, source: x.source } });
  }
  for (const r of d.reservations) {
    const base = { reservationId: r.id, numero: r.numero };
    ev.push({
      ...base,
      quand: r.created_at,
      type: "reservation_creee",
      detail: { debut: r.date_debut, fin: r.date_fin, categorie: r.categorie ?? null },
    });
    if (r.statut === "annulee" && r.annulee_le) {
      ev.push({ ...base, quand: r.annulee_le, type: "reservation_annulee", detail: { motif: r.motif_annulation ?? null } });
    }
    if (r.date_retour_reelle) {
      ev.push({ ...base, quand: r.date_retour_reelle, type: "retour" });
    }
  }
  for (const c of d.contrats) {
    if (c.signe_a) {
      ev.push({ reservationId: c.reservation_id, numero: numeros.get(c.reservation_id), quand: c.signe_a, type: "contrat_signe" });
    }
  }
  for (const p of d.paiements) {
    const base = { reservationId: p.reservation_id, numero: numeros.get(p.reservation_id) };
    const detail = { type: p.type, montant: Number(p.montant), devise: p.devise, recu: p.numero };
    ev.push({ ...base, quand: p.created_at, type: "paiement", detail });
    if (p.annule_le) {
      ev.push({ ...base, quand: p.annule_le, type: "paiement_annule", detail: { ...detail, motif: p.annule_motif ?? null } });
    }
  }
  return ev.sort((a, b) => (a.quand < b.quand ? 1 : a.quand > b.quand ? -1 : 0));
}

// Champs réellement modifiés entre deux versions d'une fiche (journal), hors horodatages.
const CHAMPS_IGNORES = new Set(["updated_at", "created_at", "created_by"]);
export function champsModifies(avant: unknown, apres: unknown): string[] {
  if (!avant || !apres || typeof avant !== "object" || typeof apres !== "object") return [];
  const a = avant as Record<string, unknown>;
  const b = apres as Record<string, unknown>;
  return Object.keys(b).filter((k) => !CHAMPS_IGNORES.has(k) && JSON.stringify(a[k]) !== JSON.stringify(b[k]));
}

// ---------------------------------------------------------------------------------------
// Doublons
// ---------------------------------------------------------------------------------------
export type FicheContact = { id: string; telephone: string | null; email: string | null };

// Fiches qui partagent un téléphone normalisé ou un courriel avec au moins une autre fiche.
export function idsEnDoublon(fiches: FicheContact[]): Set<string> {
  const parCle = new Map<string, string[]>();
  for (const f of fiches) {
    const cles = [telephoneNormalise(f.telephone), courrielNormalise(f.email)].filter((c): c is string => !!c);
    for (const c of new Set(cles)) parCle.set(c, [...(parCle.get(c) ?? []), f.id]);
  }
  const ids = new Set<string>();
  for (const groupe of parCle.values()) if (groupe.length > 1) groupe.forEach((id) => ids.add(id));
  return ids;
}
