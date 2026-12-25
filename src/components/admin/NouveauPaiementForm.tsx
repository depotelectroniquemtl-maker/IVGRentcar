"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { inputClass, labelClass, primaryButtonClass } from "@/components/admin/form-ui";
import { aujourdhui } from "@/lib/calendrier-dates";
import { DEVISES, MOYENS_PAIEMENT, TYPES_PAIEMENT, type Devise, type MoyenPaiement, type TypePaiement } from "@/lib/paiements";

// Ajout d'un paiement (migration 0046). La base impose le compte qui reçoit (recu_par) et,
// pour un paiement en dollars, montant_usd = montant. Pour un paiement en pesos, l'équipe
// saisit l'équivalent en dollars réellement appliqué : aucune conversion automatique.
export function NouveauPaiementForm({
  reservationId,
  resteAPayer,
}: {
  reservationId: string;
  resteAPayer: number | null;
}) {
  const router = useRouter();
  const t = useTranslations("admin.paiements");
  const tCommon = useTranslations("admin.common");
  const [ouvert, setOuvert] = useState(false);
  const [type, setType] = useState<TypePaiement>("acompte");
  const [montant, setMontant] = useState("");
  const [devise, setDevise] = useState<Devise>("usd");
  const [montantUsd, setMontantUsd] = useState("");
  const [moyen, setMoyen] = useState<MoyenPaiement>("especes");
  const [date, setDate] = useState(aujourdhui());
  const [note, setNote] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const positif = (v: string) => v !== "" && Number(v) > 0;
  const valide = positif(montant) && (devise === "usd" || positif(montantUsd)) && Boolean(date);

  async function enregistrer(e: FormEvent) {
    e.preventDefault();
    if (!valide) {
      setErreur(t("erreur_montant"));
      return;
    }
    setEnCours(true);
    setErreur(null);
    const { error } = await createClient()
      .from("paiements")
      .insert({
        reservation_id: reservationId,
        type,
        montant: Number(montant),
        devise,
        montant_usd: devise === "usd" ? Number(montant) : Number(montantUsd),
        moyen,
        date_paiement: date,
        note: note.trim() || null,
      });
    setEnCours(false);
    if (error) {
      setErreur(t("erreur_enregistrement"));
      return;
    }
    setOuvert(false);
    setMontant("");
    setMontantUsd("");
    setNote("");
    router.refresh();
  }

  if (!ouvert) {
    return (
      <div>
        <button type="button" onClick={() => setOuvert(true)} className={primaryButtonClass}>
          {t("ajouter")}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={enregistrer} className="flex flex-col gap-4 rounded-lg border border-black/10 bg-black/[0.02] p-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block text-sm">
          <span className={labelClass}>{t("field_type")}</span>
          <select value={type} onChange={(e) => setType(e.target.value as TypePaiement)} className={inputClass}>
            {TYPES_PAIEMENT.map((x) => (
              <option key={x} value={x}>
                {t(`type_${x}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className={labelClass}>{t("field_montant")}</span>
          <input
            type="number"
            min={0.01}
            step="0.01"
            required
            value={montant}
            onChange={(e) => setMontant(e.target.value)}
            className={inputClass}
          />
          {type === "solde" && resteAPayer !== null && resteAPayer > 0 && devise === "usd" && (
            <button
              type="button"
              onClick={() => setMontant(resteAPayer.toFixed(2))}
              className="mt-1 text-xs font-medium text-ink-soft underline underline-offset-2 hover:text-ink"
            >
              {t("remplir_reste", { reste: resteAPayer.toFixed(2) })}
            </button>
          )}
        </label>
        <label className="block text-sm">
          <span className={labelClass}>{t("field_devise")}</span>
          <select value={devise} onChange={(e) => setDevise(e.target.value as Devise)} className={inputClass}>
            {DEVISES.map((x) => (
              <option key={x} value={x}>
                {t(`devise_${x}`)}
              </option>
            ))}
          </select>
        </label>
        {devise !== "usd" && (
          <label className="block text-sm sm:col-span-3">
            <span className={labelClass}>{t("field_montant_usd")}</span>
            <input
              type="number"
              min={0.01}
              step="0.01"
              required
              value={montantUsd}
              onChange={(e) => setMontantUsd(e.target.value)}
              className={`${inputClass} sm:max-w-xs`}
            />
            <span className="mt-1 block text-xs text-ink-soft">{t("field_montant_usd_hint")}</span>
          </label>
        )}
        <label className="block text-sm">
          <span className={labelClass}>{t("field_moyen")}</span>
          <select value={moyen} onChange={(e) => setMoyen(e.target.value as MoyenPaiement)} className={inputClass}>
            {MOYENS_PAIEMENT.map((x) => (
              <option key={x} value={x}>
                {t(`moyen_${x}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className={labelClass}>{t("field_date")}</span>
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
        </label>
        <label className="block text-sm">
          <span className={labelClass}>{t("field_note")}</span>
          <input type="text" value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
        </label>
      </div>
      {erreur && (
        <p role="alert" className="text-sm text-red-600">
          {erreur}
        </p>
      )}
      <p className="text-xs text-ink-soft">{t("aide_definitif")}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={enCours} className={primaryButtonClass}>
          {enCours ? tCommon("saving") : t("enregistrer")}
        </button>
        <button
          type="button"
          onClick={() => {
            setOuvert(false);
            setErreur(null);
          }}
          disabled={enCours}
          className="text-sm text-ink-soft hover:underline"
        >
          {tCommon("cancel")}
        </button>
      </div>
    </form>
  );
}
