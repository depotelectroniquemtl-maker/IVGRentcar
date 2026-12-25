"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { dangerLinkClass, inputClass } from "@/components/admin/form-ui";
import { MOTIFS_ANNULATION, type MotifAnnulation } from "@/lib/disponibilite";

// Annuler au lieu de supprimer (migration 0045) : la réservation reste enregistrée avec le
// statut « annulee », un motif obligatoire et la date d'annulation (remplie par la base).
// Elle libère le véhicule (exclue de la contrainte pas_de_chevauchement).
export function AnnulerReservationButton({ id }: { id: string }) {
  const router = useRouter();
  const t = useTranslations("admin.reservations");
  const tCommon = useTranslations("admin.common");
  const [ouvert, setOuvert] = useState(false);
  const [motif, setMotif] = useState<MotifAnnulation | "">("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function annuler() {
    if (!motif) {
      setErreur(t("error_motif_annulation"));
      return;
    }
    setEnCours(true);
    setErreur(null);
    const { error } = await createClient()
      .from("reservations")
      .update({ statut: "annulee", motif_annulation: motif })
      .eq("id", id);
    if (error) {
      setEnCours(false);
      setErreur(t("annuler_erreur"));
      return;
    }
    router.push("/admin/reservations");
    router.refresh();
  }

  if (!ouvert) {
    return (
      <button type="button" onClick={() => setOuvert(true)} className={dangerLinkClass}>
        {t("annuler")}
      </button>
    );
  }

  return (
    <div className="flex w-full flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm sm:w-auto">
      <p className="text-red-800">{t("annuler_confirm")}</p>
      <label className="block">
        <span className="mb-1 block font-medium text-ink">{t("field_motif_annulation")}</span>
        <select
          value={motif}
          onChange={(e) => setMotif(e.target.value as MotifAnnulation)}
          className={inputClass}
          aria-invalid={Boolean(erreur) && !motif}
        >
          <option value="" disabled>
            {t("field_motif_annulation_placeholder")}
          </option>
          {MOTIFS_ANNULATION.map((m) => (
            <option key={m} value={m}>
              {t(`motif_annulation_${m}`)}
            </option>
          ))}
        </select>
      </label>
      {erreur && (
        <p role="alert" className="text-red-700">
          {erreur}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={annuler}
          disabled={enCours}
          className="rounded-md bg-red-600 px-3 py-1.5 font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
        >
          {enCours ? tCommon("saving") : t("annuler_confirm_yes")}
        </button>
        <button
          type="button"
          onClick={() => {
            setOuvert(false);
            setErreur(null);
          }}
          disabled={enCours}
          className="text-ink-soft hover:underline"
        >
          {t("annuler_retour")}
        </button>
      </div>
    </div>
  );
}
