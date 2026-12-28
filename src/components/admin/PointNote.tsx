"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

export type NoteInterne = {
  cle: string;
  origine: string;
  texte: string;
  href: string;
};

// Point violet à côté du nom du client (listes Réservations et Clients) quand une note
// interne existe. Le survol n'affiche que « Note interne », jamais le texte : la note ne
// s'ouvre qu'au clic, dans une fenêtre. Lecture seule : aucune écriture dans Supabase.
export function PointNote({ client, notes }: { client: string; notes: NoteInterne[] }) {
  const t = useTranslations("admin.point_note");
  const [ouvert, setOuvert] = useState(false);
  const pointRef = useRef<HTMLButtonElement>(null);
  const fermerRef = useRef<HTMLButtonElement>(null);
  const fenetreRef = useRef<HTMLDivElement>(null);
  const titreId = useId();

  useEffect(() => {
    if (!ouvert) return;
    fermerRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") fermer();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ouvert]);

  function fermer() {
    setOuvert(false);
    // Le focus revient sur le point, pour reprendre la navigation au clavier là où elle était.
    requestAnimationFrame(() => pointRef.current?.focus());
  }

  if (notes.length === 0) return null;

  const aria = t("aria", { client });

  return (
    <>
      <button
        ref={pointRef}
        type="button"
        onClick={() => setOuvert(true)}
        aria-label={aria}
        aria-haspopup="dialog"
        title={t("titre")}
        className="-my-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600"
      >
        <span aria-hidden="true" className="block h-2.5 w-2.5 rounded-full bg-violet-600" />
      </button>

      {ouvert && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          onMouseDown={(e) => {
            if (!fenetreRef.current?.contains(e.target as Node)) fermer();
          }}
        >
          <div
            ref={fenetreRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titreId}
            className="flex max-h-[85vh] w-full max-w-md flex-col rounded-lg bg-white p-6 text-left font-normal shadow-xl"
          >
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-violet-700">
              <span aria-hidden="true" className="block h-2.5 w-2.5 rounded-full bg-violet-600" />
              {t("titre")}
            </p>
            <h2 id={titreId} className="mt-1 break-words text-lg font-bold text-ink">
              {client}
            </h2>

            <ul className="mt-4 flex min-h-0 flex-col gap-4 overflow-y-auto">
              {notes.map((n) => (
                <li key={n.cle} className="rounded-md border border-black/10 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">
                      {n.origine}
                    </p>
                    <Link
                      href={n.href}
                      className="shrink-0 text-sm font-semibold text-brand underline"
                    >
                      {t("modifier")}
                    </Link>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink">{n.texte}</p>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex justify-end">
              <button
                ref={fermerRef}
                type="button"
                onClick={fermer}
                className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-black/15 px-4 py-2 text-sm font-medium text-ink hover:bg-black/5"
              >
                {t("fermer")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
