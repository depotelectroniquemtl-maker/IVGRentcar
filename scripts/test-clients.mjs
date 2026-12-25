// Tests de la phase 2 du CRM : chiffres de la fiche 360°, chronologie et doublons (données
// fictives). Lancer : node scripts/test-clients.mjs   (Node 22.18+ : lecture directe du TypeScript)
import assert from "node:assert/strict";
import { test } from "node:test";
import { register } from "node:module";

// Imports « @/… » du code de l'application : résolus comme le fait Next.js.
register("./resolution-alias.mjs", import.meta.url);
const { champsModifies, chiffresClient, chronologieClient, estEtiquette, estSourceClient, idsEnDoublon } = await import(
  "../src/lib/clients.ts"
);

const resa = (numero, date_debut, date_fin, statut = "confirmee", extra = {}) => ({
  id: `r${numero}`, numero, date_debut, date_fin, statut, created_at: `${date_debut}T10:00:00Z`, ...extra,
});

test("chiffres : locations non annulées, dernière et prochaine location", () => {
  const r = [resa(1, "2026-11-01", "2026-11-03"), resa(2, "2026-12-20", "2026-12-28"), resa(3, "2027-01-10", "2027-01-12"), resa(4, "2026-12-01", "2026-12-02", "annulee")];
  const c = chiffresClient(r, [], "2026-12-24");
  assert.equal(c.locations, 3);
  assert.equal(c.derniereLocation, "2026-12-20", "location en cours = dernière commencée");
  assert.equal(c.prochaineLocation, "2027-01-10");
});

test("chiffres : total encaissé = même règle que le bloc Paiements", () => {
  const p = [
    { type: "acompte", montant_usd: 100, annule_le: null },
    { type: "solde", montant_usd: "85.00", annule_le: null },
    { type: "solde", montant_usd: 50, annule_le: "2026-12-23T10:00:00Z" },
    { type: "caution", montant_usd: 300, annule_le: null },
    { type: "remboursement", montant_usd: 20, annule_le: null },
  ];
  assert.equal(chiffresClient([], p, "2026-12-24").totalEncaisse, 165);
});

test("chiffres : client sans historique", () => {
  assert.deepEqual(chiffresClient([], [], "2026-12-24"), { locations: 0, totalEncaisse: 0, derniereLocation: null, prochaineLocation: null });
});

test("chronologie : tous les événements, du plus récent au plus ancien", () => {
  const ev = chronologieClient({
    client: { created_at: "2026-10-01T12:00:00Z" },
    demandes: [{ id: "d1", created_at: "2026-10-02T12:00:00Z", statut: "convertie", source: "whatsapp" }],
    reservations: [resa(1, "2026-11-01", "2026-11-03", "confirmee", { created_at: "2026-10-03T12:00:00Z", date_retour_reelle: "2026-11-03T15:30:00+00:00" }),
                   resa(2, "2026-12-01", "2026-12-02", "annulee", { created_at: "2026-10-04T12:00:00Z", annulee_le: "2026-10-05T12:00:00Z", motif_annulation: "client_annule" })],
    contrats: [{ reservation_id: "r1", signe_a: "2026-11-01T14:00:00Z" }, { reservation_id: "r2", signe_a: null }],
    paiements: [{ reservation_id: "r1", numero: 7, type: "solde", montant: 5000, devise: "dop", montant_usd: 85, created_at: "2026-11-01T15:00:00Z", annule_le: "2026-11-02T09:00:00Z", annule_motif: "Erreur" }],
    modifications: [{ created_at: "2026-10-06T12:00:00Z", nom_utilisateur: "Admin Démo", champs: ["telephone"] }],
  });
  assert.deepEqual(ev.map((e) => e.type), [
    "retour", "paiement_annule", "paiement", "contrat_signe", "fiche_modifiee", "reservation_annulee",
    "reservation_creee", "reservation_creee", "demande", "fiche_creee",
  ]);
  assert.equal(ev.find((e) => e.type === "paiement").numero, 1, "numéro de réservation du paiement");
});

test("chronologie : modifications regroupées par personne et par jour (Las Terrenas)", () => {
  const ev = chronologieClient({
    client: { created_at: "2026-10-01T12:00:00Z" }, demandes: [], reservations: [], contrats: [], paiements: [],
    modifications: [
      { created_at: "2026-10-06T23:00:00Z", nom_utilisateur: "Admin Démo", champs: ["telephone"] },
      { created_at: "2026-10-06T14:00:00Z", nom_utilisateur: "Admin Démo", champs: ["telephone", "email"] },
      { created_at: "2026-10-07T03:30:00Z", nom_utilisateur: "Admin Démo", champs: ["notes"] }, // 23:30 le 6 à Las Terrenas
      { created_at: "2026-10-07T14:00:00Z", nom_utilisateur: "Admin Démo", champs: ["notes"] },
      { created_at: "2026-10-06T15:00:00Z", nom_utilisateur: "Employé Démo", champs: ["adresse"] },
    ],
  });
  const modifs = ev.filter((e) => e.type === "fiche_modifiee");
  assert.equal(modifs.length, 3);
  const premier = modifs.find((e) => e.detail.par === "Admin Démo" && e.quand === "2026-10-07T03:30:00Z");
  assert.equal(premier.detail.champs, 3, "téléphone, courriel, notes le 6 octobre");
});

test("champs modifiés : horodatages ignorés", () => {
  assert.deepEqual(champsModifies({ nom: "A", telephone: "+1", updated_at: "x" }, { nom: "A", telephone: "+2", updated_at: "y" }), ["telephone"]);
  assert.deepEqual(champsModifies({ etiquettes: ["vip"] }, { etiquettes: ["vip"] }), []);
  assert.deepEqual(champsModifies(null, { nom: "A" }), []);
});

test("doublons : téléphone normalisé ou courriel, jamais deviné", () => {
  const ids = idsEnDoublon([
    { id: "a", telephone: "+18095550101", email: null },
    { id: "b", telephone: "+1 809 555 0101", email: null },
    { id: "c", telephone: null, email: "Fictif@Example.test " },
    { id: "d", telephone: "+33600000000", email: "fictif@example.test" },
    { id: "e", telephone: "809 555 0101", email: null }, // national : pays inconnu, pas comparé
    { id: "f", telephone: "+18095550199", email: null },
  ]);
  assert.deepEqual([...ids].sort(), ["a", "b", "c", "d"]);
});

test("listes fermées", () => {
  assert.equal(estEtiquette("vip"), true);
  assert.equal(estEtiquette("ami"), false);
  assert.equal(estSourceClient("comptoir"), true, "même valeur que la source d'une demande");
  assert.equal(estSourceClient("recommandation"), true);
  assert.equal(estSourceClient("radio"), false);
  assert.equal(estSourceClient(null), false);
});
