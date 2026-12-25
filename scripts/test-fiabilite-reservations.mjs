// Tests de la phase 1 du CRM : blocages, véhicule hors service, annulation, jour de Las
// Terrenas (données fictives). Mêmes cas que les tests SQL de la migration 0045.
// Lancer : node scripts/test-fiabilite-reservations.mjs   (Node 22.18+ : lecture directe du TypeScript)
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  controleDisponibiliteRequis,
  estHorsService,
  estMotifAnnulation,
  joursSeChevauchent,
} from "../src/lib/disponibilite.ts";
import { jourLocal } from "../src/lib/calendrier-dates.ts";

const resa = { date_debut: "2027-01-10", date_fin: "2027-01-12" };

test("blocage : jours entiers, bornes incluses", () => {
  assert.equal(joursSeChevauchent(resa, { date_debut: "2027-01-11", date_fin: "2027-01-11" }), true);
  assert.equal(joursSeChevauchent(resa, { date_debut: "2027-01-12", date_fin: "2027-01-12" }), true, "jour du retour");
  assert.equal(joursSeChevauchent(resa, { date_debut: "2027-01-10", date_fin: "2027-01-10" }), true, "jour de départ");
  assert.equal(joursSeChevauchent(resa, { date_debut: "2027-01-13", date_fin: "2027-01-15" }), false, "lendemain du retour");
  assert.equal(joursSeChevauchent(resa, { date_debut: "2027-01-01", date_fin: "2027-01-09" }), false, "veille du départ");
  assert.equal(joursSeChevauchent(resa, { date_debut: "2027-01-01", date_fin: "2027-01-31" }), true, "blocage englobant");
  assert.equal(
    joursSeChevauchent({ date_debut: "2026-12-30", date_fin: "2027-01-02" }, { date_debut: "2027-01-01", date_fin: "2027-01-01" }),
    true,
    "à cheval sur deux années",
  );
});

test("véhicule hors service", () => {
  assert.equal(estHorsService("maintenance"), true);
  assert.equal(estHorsService("hors_service"), true);
  assert.equal(estHorsService("disponible"), false);
  assert.equal(estHorsService(null), false);
  assert.equal(estHorsService(undefined), false);
});

test("contrôle seulement si véhicule, dates ou statut actif changent", () => {
  const avant = { vehicule_id: "v1", date_debut: "2027-01-10", date_fin: "2027-01-12", statut: "confirmee" };
  assert.equal(controleDisponibiliteRequis(null, avant), true, "création");
  assert.equal(controleDisponibiliteRequis(avant, { ...avant }), false, "notes ou prix modifiés");
  assert.equal(controleDisponibiliteRequis(avant, { ...avant, statut: "en_attente" }), false, "confirmée → en attente");
  assert.equal(controleDisponibiliteRequis(avant, { ...avant, date_fin: "2027-01-13" }), true, "dates");
  assert.equal(controleDisponibiliteRequis(avant, { ...avant, vehicule_id: "v2" }), true, "véhicule");
  assert.equal(controleDisponibiliteRequis(avant, { ...avant, statut: "annulee" }), false, "annulation");
  assert.equal(controleDisponibiliteRequis({ ...avant, statut: "annulee" }, avant), true, "réactivation");
  assert.equal(controleDisponibiliteRequis(null, { ...avant, statut: "annulee" }), false, "création déjà annulée");
});

test("motifs d'annulation", () => {
  for (const m of ["client_annule", "non_presente", "vehicule_indisponible", "doublon", "autre"]) {
    assert.equal(estMotifAnnulation(m), true, m);
  }
  assert.equal(estMotifAnnulation("nimporte"), false);
  assert.equal(estMotifAnnulation(null), false);
});

test("jour civil de Las Terrenas (UTC-4, sans heure d'été)", () => {
  assert.equal(jourLocal("2027-01-11T03:59:00Z"), "2027-01-10", "23 h 59 la veille à Las Terrenas");
  assert.equal(jourLocal("2027-01-11T04:00:00Z"), "2027-01-11", "minuit à Las Terrenas");
  assert.equal(jourLocal("2027-07-01T02:00:00+00:00"), "2027-06-30", "été : pas de changement d'heure");
  assert.equal(jourLocal(new Date("2027-01-01T01:00:00Z")), "2026-12-31", "nouvel an");
});
