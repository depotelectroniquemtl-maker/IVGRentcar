// Délai de préparation par catégorie (migration 0047) : 2 h par défaut, 0 pour les quads.
// Mêmes cas que les tests SQL de supabase/tests/0047_reservation_par_categorie.sql.
// Lancer : node scripts/test-marge-categorie.mjs   (Node 22.18+ : lecture directe du TypeScript)
import assert from "node:assert/strict";
import { test } from "node:test";
import { enConflit, expliquerConflit } from "../src/lib/disponibilite.ts";

const rendu10h = { date_debut: "2027-01-10", date_fin: "2027-01-13", heure_debut: "10:00", heure_fin: "10:00" };
const depart = (heure) => ({ date_debut: "2027-01-13", date_fin: "2027-01-14", heure_debut: heure, heure_fin: "10:00" });

test("voiture (2 h) : départ à 10 h ou 11 h 59 refusé, 12 h accepté", () => {
  assert.equal(enConflit(depart("10:00"), rendu10h), true);
  assert.equal(enConflit(depart("11:59"), rendu10h), true);
  assert.equal(enConflit(depart("12:00"), rendu10h), false);
});

test("quad (0) : départ à l'heure exacte du retour accepté, avant refusé", () => {
  assert.equal(enConflit(depart("10:00"), rendu10h, 0), false);
  assert.equal(enConflit(depart("09:59"), rendu10h, 0), true);
});

test("sans heure de retour : tout le jour de fin, quel que soit le délai", () => {
  const sansHeure = { ...rendu10h, heure_fin: null };
  assert.equal(enConflit(depart("15:00"), sansHeure, 0), true);
  assert.equal(enConflit({ ...depart("10:00"), date_debut: "2027-01-14", date_fin: "2027-01-15" }, sansHeure, 0), false);
});

test("explication : livraison possible au retour + délai de la catégorie", () => {
  const e = expliquerConflit(depart("09:00"), rendu10h, 0);
  assert.equal(e.type, "rendu");
  assert.equal(e.possibleHeure, "10:00");
  const v = expliquerConflit(depart("09:00"), rendu10h);
  assert.equal(v.possibleHeure, "12:00");
});
