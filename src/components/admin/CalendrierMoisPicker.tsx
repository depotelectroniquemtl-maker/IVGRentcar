"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// Sélecteur de mois du calendrier : un bouton « Janvier 2027 ▾ » placé entre les
// flèches ← →, qui ouvre un panneau avec l'année (‹ 2027 ›, un clic par année)
// et les 12 mois en grands boutons. Choisir un mois bascule le calendrier sur la
// vue Mois de ce mois. Remplace l'<input type="month"> natif, dont la fenêtre
// (année à faire défiler, petite grille) était difficile à manipuler.
// Au téléphone, le panneau s'ouvre au milieu de l'écran, sur toute la largeur.
export function CalendrierMoisPicker({
  value,
  today,
  filtre,
  moisNoms,
  labels,
}: {
  value: string; // AAAA-MM affiché
  today: string; // AAAA-MM du jour
  filtre: string;
  moisNoms: string[]; // 12 noms, janvier en premier
  labels: { ouvrir: string; anneePrecedente: string; anneeSuivante: string; ceMois: string };
}) {
  const router = useRouter();
  const annee = Number(value.slice(0, 4));
  const mois = Number(value.slice(5, 7));
  const [ouvert, setOuvert] = useState(false);
  const [anneeVue, setAnneeVue] = useState(annee);
  const boite = useRef<HTMLDivElement>(null);

  // À chaque ouverture, le panneau repart de l'année affichée.
  useEffect(() => {
    if (ouvert) setAnneeVue(annee);
  }, [ouvert, annee]);

  // Fermeture : clic en dehors ou touche Échap.
  useEffect(() => {
    if (!ouvert) return;
    const clic = (e: MouseEvent) => {
      if (boite.current && !boite.current.contains(e.target as Node)) setOuvert(false);
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOuvert(false);
    };
    document.addEventListener("mousedown", clic);
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("mousedown", clic);
      document.removeEventListener("keydown", touche);
    };
  }, [ouvert]);

  function aller(cible: string) {
    if (!/^\d{4}-\d{2}$/.test(cible)) return;
    setOuvert(false);
    const q = new URLSearchParams({ vue: "mois", mois: cible });
    if (filtre !== "tous") q.set("filtre", filtre);
    router.push(`/admin/calendrier?${q.toString()}`);
  }

  const flecheClass =
    "inline-flex h-10 w-10 items-center justify-center rounded text-lg font-medium text-ink hover:bg-black/5";

  return (
    <div ref={boite} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={ouvert}
        aria-label={labels.ouvrir}
        title={labels.ouvrir}
        onClick={() => setOuvert((o) => !o)}
        className={`inline-flex min-h-[36px] min-w-[10rem] items-center justify-between gap-2 rounded border px-3 py-1.5 text-sm font-semibold text-ink hover:bg-black/5 ${
          ouvert ? "border-ink" : "border-black/15"
        }`}
      >
        <span>
          {moisNoms[mois - 1]} {annee}
        </span>
        <span aria-hidden className="text-xs text-ink-soft">
          ▾
        </span>
      </button>

      {ouvert && (
        // Au téléphone : fond grisé derrière le panneau, un toucher le ferme.
        <div aria-hidden className="fixed inset-0 z-20 bg-black/30 sm:hidden" onClick={() => setOuvert(false)} />
      )}
      {ouvert && (
        <div
          role="dialog"
          aria-label={labels.ouvrir}
          className="fixed inset-x-4 top-1/2 z-30 -translate-y-1/2 rounded-lg border border-black/10 bg-white p-3 shadow-xl sm:absolute sm:inset-x-auto sm:left-0 sm:top-full sm:mt-2 sm:w-80 sm:translate-y-0"
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              aria-label={labels.anneePrecedente}
              title={labels.anneePrecedente}
              onClick={() => setAnneeVue((a) => a - 1)}
              className={flecheClass}
            >
              ‹
            </button>
            <span className="text-base font-bold text-ink">{anneeVue}</span>
            <button
              type="button"
              aria-label={labels.anneeSuivante}
              title={labels.anneeSuivante}
              onClick={() => setAnneeVue((a) => a + 1)}
              className={flecheClass}
            >
              ›
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {moisNoms.map((nom, i) => {
              const cible = `${anneeVue}-${String(i + 1).padStart(2, "0")}`;
              const choisi = cible === value;
              const actuel = cible === today;
              return (
                <button
                  key={cible}
                  type="button"
                  aria-current={choisi ? "true" : undefined}
                  onClick={() => aller(cible)}
                  className={`min-h-[44px] rounded px-1 text-sm font-medium transition-colors ${
                    choisi
                      ? "bg-ink text-white"
                      : actuel
                        ? "border border-pink-300 bg-pink-50 text-ink hover:bg-pink-100"
                        : "text-ink hover:bg-black/5"
                  }`}
                >
                  {nom}
                </button>
              );
            })}
          </div>

          <div className="mt-2 border-t border-black/10 pt-2 text-right">
            <button
              type="button"
              onClick={() => aller(today)}
              className="rounded px-3 py-2 text-sm font-medium text-brand hover:bg-black/5"
            >
              {labels.ceMois}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
