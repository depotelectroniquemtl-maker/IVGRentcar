"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { inputClass } from "@/components/admin/form-ui";

// Annulation d'un paiement erroné (admin, migration 0046) : le paiement reste dans le
// registre, barré, avec le motif ; il ne compte plus dans les totaux. Un paiement ne se
// modifie ni ne se supprime.
export function AnnulerPaiementButton({ id }: { id: string }) {
  const router = useRouter();
  const t = useTranslations("admin.paiements");
  const tCommon = useTranslations("admin.common");
  const [ouvert, setOuvert] = useState(false);
  const [motif, setMotif] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function annuler() {
    if (!motif.trim()) {
      setErreur(t("erreur_motif"));
      return;
    }
    setEnCours(true);
    setErreur(null);
    const { error } = await createClient()
      .from("paiements")
      .update({ annule_le: new Date().toISOString(), annule_motif: motif.trim() })
      .eq("id", id);
    setEnCours(false);
    if (error) {
      setErreur(t("erreur_annulation"));
      return;
    }
    setOuvert(false);
    router.refresh();
  }

  if (!ouvert) {
    return (
      <button type="button" onClick={() => setOuvert(true)} className="text-sm font-semibold text-red-600 hover:underline">
        {t("annuler")}
      </button>
    );
  }

  return (
    <span className="flex w-full flex-col gap-2 rounded-md sm:w-auto sm:min-w-[220px] border border-red-200 bg-red-50 p-3 text-left text-sm">
      <span className="text-red-800">{t("annuler_confirm")}</span>
      <input
        type="text"
        value={motif}
        onChange={(e) => setMotif(e.target.value)}
        placeholder={t("annuler_motif_placeholder")}
        aria-label={t("annuler_motif_placeholder")}
        className={inputClass}
      />
      {erreur && (
        <span role="alert" className="text-red-700">
          {erreur}
        </span>
      )}
      <span className="flex items-center gap-3">
        <button
          type="button"
          onClick={annuler}
          disabled={enCours}
          className="rounded-md bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700 disabled:opacity-60"
        >
          {enCours ? tCommon("saving") : t("annuler_confirm_yes")}
        </button>
        <button type="button" onClick={() => setOuvert(false)} disabled={enCours} className="text-ink-soft hover:underline">
          {t("annuler_retour")}
        </button>
      </span>
    </span>
  );
}
