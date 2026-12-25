// Tests de la phase 4 du CRM : totaux des paiements et lecture du contrat figé (données
// fictives). Mêmes règles que les tests SQL de la migration 0046.
// Lancer : node scripts/test-paiements.mjs   (Node 22.18+ : lecture directe du TypeScript)
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatMontant, resumePaiements } from "../src/lib/paiements.ts";
import { lireContenuFige } from "../src/lib/contrat-fige.ts";

const p = (type, montant_usd, annule_le = null) => ({ type, montant_usd, annule_le });

test("aucun paiement : tout reste à payer", () => {
  assert.deepEqual(resumePaiements(200, []), { encaisse: 0, reste: 200, cautionDetenue: 0 });
});

test("acompte + solde en dollars et en pesos (équivalent saisi)", () => {
  const r = resumePaiements(200, [p("acompte", 50), p("solde", "85.00")]);
  assert.deepEqual(r, { encaisse: 135, reste: 65, cautionDetenue: 0 });
});

test("un paiement annulé ne compte pas", () => {
  const r = resumePaiements(200, [p("acompte", 50, "2027-01-10T12:00:00Z"), p("acompte", 60)]);
  assert.equal(r.encaisse, 60);
  assert.equal(r.reste, 140);
});

test("la caution est suivie à part du loyer", () => {
  const r = resumePaiements(200, [p("solde", 200), p("caution", 300), p("caution_rendue", 250)]);
  assert.deepEqual(r, { encaisse: 200, reste: 0, cautionDetenue: 50 });
});

test("remboursement et trop-perçu", () => {
  assert.equal(resumePaiements(200, [p("solde", 230)]).reste, -30, "trop-perçu");
  assert.equal(resumePaiements(200, [p("solde", 230), p("remboursement", 30)]).reste, 0);
});

test("pas d'erreur d'arrondi sur les centimes", () => {
  const r = resumePaiements("100.30", [p("acompte", "0.10"), p("acompte", "0.20"), p("solde", "100.00")]);
  assert.equal(r.encaisse, 100.3);
  assert.equal(r.reste, 0);
});

test("sans prix convenu, pas de reste à payer", () => {
  assert.equal(resumePaiements(null, [p("acompte", 50)]).reste, null);
});

test("affichage des montants", () => {
  assert.equal(formatMontant(1234.5, "usd", "en"), "US$\u00a01,234.50");
  assert.equal(formatMontant("5000", "dop", "en"), "RD$\u00a05,000.00");
});

test("contrat figé : contenu valide ou rien", () => {
  const fige = {
    reservation: { numero: 1, clients: { nom: "Client Fictif" }, vehicules: { plaque: null } },
    contrat: { abono_usd: 50 },
  };
  assert.equal(lireContenuFige(fige)?.reservation.clients.nom, "Client Fictif");
  assert.equal(lireContenuFige(null), null, "contrat non signé");
  assert.equal(lireContenuFige({ reservation: {} }), null, "contenu incomplet");
  assert.equal(lireContenuFige("texte"), null);
});
