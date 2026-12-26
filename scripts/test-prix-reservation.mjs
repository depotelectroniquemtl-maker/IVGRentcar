// Tests de la tarification du formulaire de réservation (données fictives).
// Lancer : node scripts/test-prix-reservation.mjs   (Node 22.18+ : lecture directe du TypeScript)
import assert from "node:assert/strict";
import { test } from "node:test";
import { joursLocation } from "../src/lib/calendrier-dates.ts";
import {
  erreurPrix,
  etatInitial,
  montantAPayer,
  montantAssurance,
  peutRevenirAuto,
  prixJourAffiche,
  prixJourDepuisTotal,
  reducerPrix,
  soldeAImprimer,
  soldeAvecAssurance,
  totalDepuisPrixJour,
} from "../src/lib/prix-reservation.ts";

// Tarifs fictifs (US$ par jour) : paliers 1–3 / 4–14 / 15+ jours.
const TARIFS = { berline: [75, 70, 60], suv: [95, 90, 80] };
function tarifAuto(categorie, jours) {
  const [a, b, c] = TARIFS[categorie];
  return jours >= 15 ? c : jours >= 4 ? b : a;
}
// Comme calculer_prix_total en base : palier × jours, puis ÷ jours dans le formulaire.
function autoJour(categorie, jours) {
  return prixJourDepuisTotal(tarifAuto(categorie, jours) * jours, jours);
}
const run = (etat, ...actions) => actions.reduce(reducerPrix, etat);

test("nombre de jours : fin − début, minimum 1, à cheval sur deux mois", () => {
  assert.equal(joursLocation("2027-03-01", "2027-03-10"), 9);
  assert.equal(joursLocation("2027-03-01", "2027-03-01"), 1);
  assert.equal(joursLocation("2027-01-28", "2027-02-02"), 5);
  assert.equal(joursLocation("2027-12-30", "2028-01-02"), 3);
});

test("1. nouvelle réservation : prix par jour pré-rempli avec le bon palier", () => {
  for (const [jours, attendu] of [[2, 75], [9, 70], [20, 60]]) {
    const e = run(etatInitial({ total: "", jours, remplirSiVide: true }), { type: "auto", autoJour: autoJour("berline", jours) });
    assert.equal(e.prixJour, String(attendu));
    assert.equal(e.total, String(attendu * jours));
    assert.equal(e.manuel, false);
    assert.equal(erreurPrix(e), null);
  }
});

test("2. modification du prix par jour : 9 jours × 65 = 585", () => {
  const e = run(
    etatInitial({ total: "", jours: 9, remplirSiVide: true }),
    { type: "auto", autoJour: 70 },
    { type: "prixJour", valeur: "65" },
  );
  assert.equal(e.total, "585");
  assert.equal(e.manuel, true);
  assert.equal(prixJourAffiche(e), "65");
});

test("3. changement de dates après négociation : jours recalculés, prix négocié conservé", () => {
  let e = run(
    etatInitial({ total: "", jours: 9, remplirSiVide: true }),
    { type: "auto", autoJour: 70 },
    { type: "prixJour", valeur: "65" },
    { type: "jours", jours: 12 },
    { type: "auto", autoJour: 70 },
  );
  assert.equal(e.prixJour, "65");
  assert.equal(e.total, "780");
  // Passage au palier 15+ : le prix négocié ne bouge toujours pas.
  e = run(e, { type: "jours", jours: 16 }, { type: "auto", autoJour: 60 });
  assert.equal(e.prixJour, "65");
  assert.equal(e.total, "1040");
});

test("3 bis. sans négociation, un changement de dates suit le palier", () => {
  const e = run(
    etatInitial({ total: "", jours: 3, remplirSiVide: true }),
    { type: "auto", autoJour: 75 },
    { type: "jours", jours: 9 },
    { type: "auto", autoJour: 70 },
  );
  assert.equal(e.prixJour, "70");
  assert.equal(e.total, "630");
});

test("4. changement de véhicule : tarif du nouveau véhicule sans négociation, prix conservé sinon", () => {
  const base = run(etatInitial({ total: "", jours: 9, remplirSiVide: true }), { type: "auto", autoJour: 70 });
  const sans = run(base, { type: "auto", autoJour: autoJour("suv", 9) });
  assert.equal(sans.prixJour, "90");
  assert.equal(sans.total, "810");
  const avec = run(base, { type: "prixJour", valeur: "65" }, { type: "auto", autoJour: autoJour("suv", 9) });
  assert.equal(avec.prixJour, "65");
  assert.equal(avec.total, "585");
});

test("5. « Revenir au tarif automatique »", () => {
  let e = run(
    etatInitial({ total: "", jours: 9, remplirSiVide: true }),
    { type: "auto", autoJour: 70 },
    { type: "prixJour", valeur: "65" },
  );
  assert.equal(peutRevenirAuto(e), true);
  e = run(e, { type: "revenirAuto" });
  assert.equal(e.prixJour, "70");
  assert.equal(e.total, "630");
  assert.equal(e.manuel, false);
  assert.equal(peutRevenirAuto(e), false);
  // Depuis un total convenu aussi.
  e = run(e, { type: "total", valeur: "600" }, { type: "revenirAuto" });
  assert.equal(e.mode, "jour");
  assert.equal(e.total, "630");
});

test("6. prix total modifié à la main : prix par jour = total ÷ jours, total conservé", () => {
  let e = run(
    etatInitial({ total: "", jours: 9, remplirSiVide: true }),
    { type: "auto", autoJour: 70 },
    { type: "total", valeur: "600" },
  );
  assert.equal(e.mode, "total");
  assert.equal(prixJourAffiche(e), "66.67");
  assert.equal(e.total, "600");
  // Dates ou véhicule changés : le forfait ne bouge pas, le prix par jour affiché suit.
  e = run(e, { type: "jours", jours: 10 }, { type: "auto", autoJour: 70 }, { type: "auto", autoJour: 90 });
  assert.equal(e.total, "600");
  assert.equal(prixJourAffiche(e), "60");
  // Retaper un prix par jour revient au calcul jours × prix par jour.
  e = run(e, { type: "prixJour", valeur: "62" });
  assert.equal(e.mode, "jour");
  assert.equal(e.total, "620");
});

test("7. réservation existante ouverte : prix total identique, aucun recalcul", () => {
  for (const total of ["630", "585", "500", "1234.56", "0.01"]) {
    const jours = total === "500" ? 3 : 9;
    const e = run(
      etatInitial({ total, jours, remplirSiVide: false }),
      { type: "jours", jours },
      { type: "auto", autoJour: 70 },
    );
    assert.equal(Number(e.total), Number(total), total);
  }
  // 500 US$ sur 3 jours ne tombe pas juste : ouverte en « total convenu ».
  const forfait = etatInitial({ total: "500", jours: 3, remplirSiVide: false });
  assert.equal(forfait.mode, "total");
  assert.equal(prixJourAffiche(forfait), "166.67");
  // 585 sur 9 jours : 65 par jour, négocié (tarif 70).
  const negocie = run(etatInitial({ total: "585", jours: 9, remplirSiVide: false }), { type: "auto", autoJour: 70 });
  assert.equal(negocie.prixJour, "65");
  assert.equal(negocie.manuel, true);
  // Réservation existante sans prix : pas rempli automatiquement.
  const vide = run(etatInitial({ total: "", jours: 9, remplirSiVide: false }), { type: "auto", autoJour: 70 });
  assert.equal(vide.total, "");
  assert.equal(erreurPrix(vide), "prix_jour");
});

test("8. conversion d'une demande : le prix estimé est conservé", () => {
  const e = run(etatInitial({ total: "600", jours: 9, remplirSiVide: true }), { type: "auto", autoJour: 70 });
  assert.equal(e.total, "600");
  assert.equal(e.mode, "total");
  const auto = run(etatInitial({ total: "630", jours: 9, remplirSiVide: true }), { type: "auto", autoJour: 70 });
  assert.equal(auto.prixJour, "70");
  assert.equal(auto.manuel, false);
});

test("9. contrat : prix par jour × jours = total", () => {
  assert.equal(prixJourDepuisTotal(630, joursLocation("2027-03-01", "2027-03-10")), 70);
  assert.equal(totalDepuisPrixJour(9, 65), 585);
  assert.equal(totalDepuisPrixJour(3, 19.99), 59.97);
});

test("validation : prix par jour > 0, jours ≥ 1", () => {
  const base = run(etatInitial({ total: "", jours: 9, remplirSiVide: true }), { type: "auto", autoJour: 70 });
  assert.equal(erreurPrix(run(base, { type: "prixJour", valeur: "0" })), "prix_jour");
  assert.equal(erreurPrix(run(base, { type: "prixJour", valeur: "" })), "prix_jour");
  assert.equal(erreurPrix(run(base, { type: "total", valeur: "0" })), "prix_jour");
  assert.equal(erreurPrix(run(base, { type: "jours", jours: null })), "jours");
});

test("assurance : prix par jour × jours, ajoutée au montant à payer, jamais au prix de la location", () => {
  assert.equal(montantAssurance(15, 4), 60);
  assert.equal(montantAssurance("15", 4), 60);
  assert.equal(montantAssurance(12.5, 3), 37.5);
  assert.equal(montantAssurance(null, 4), null);
  assert.equal(montantAssurance("", 4), null);
  assert.equal(montantAssurance(0, 4), null);
  assert.equal(montantAssurance(15, null), null);
  assert.equal(montantAPayer(240, 15, 4), 300);
  assert.equal(montantAPayer("240", null, 4), 240);
  assert.equal(montantAPayer(null, 15, 4), null);
});

test("solde du contrat : l'assurance s'ajoute seulement à un solde calculé sans elle", () => {
  // Solde enregistré = 240 − 100 (calculé avant l'assurance) : 140 + 60.
  assert.equal(soldeAvecAssurance(140, 240, 100, 60), 200);
  // Sans acompte.
  assert.equal(soldeAvecAssurance(240, 240, null, 60), 300);
  // Solde déjà calculé avec l'assurance, ou modifié à la main : inchangé.
  assert.equal(soldeAvecAssurance(200, 240, 100, 60), 200);
  assert.equal(soldeAvecAssurance(90, 240, 100, 60), 90);
  // Pas d'assurance ou pas de solde : comme avant.
  assert.equal(soldeAvecAssurance(140, 240, 100, null), 140);
  assert.equal(soldeAvecAssurance(null, 240, 100, 60), null);
});

test("solde imprimé : calculé quand aucun solde n'est enregistré", () => {
  assert.equal(soldeAImprimer(null, 240, null, 60), 300);
  assert.equal(soldeAImprimer(null, 240, 100, 60), 200);
  assert.equal(soldeAImprimer("", "240.00", null, null), 240);
  assert.equal(soldeAImprimer(null, null, null, 60), null);
  assert.equal(soldeAImprimer(140, 240, 100, 60), 200);
  assert.equal(soldeAImprimer(90, 240, 100, 60), 90);
});
