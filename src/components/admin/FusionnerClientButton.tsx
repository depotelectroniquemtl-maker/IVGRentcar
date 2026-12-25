"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { inputClass, labelClass } from "@/components/admin/form-ui";

type Fiche = { id: string; nom: string; reservations: number; doublon: boolean };

// Fusion de deux fiches (admin, migration 0047) : la fiche ouverte est gardée ; l'autre lui
// donne ses réservations, ses demandes et les champs qui manquent, puis elle est supprimée.
// Irréversible : case à cocher obligatoire. Les doublons probables sont proposés en premier.
export function FusionnerClientButton({ garderId, garderNom, fiches }: { garderId: string; garderNom: string; fiches: Fiche[] }) {
  const router = useRouter();
  const t = useTranslations("admin.clients");
  const tCommon = useTranslations("admin.common");
  const suggestions = fiches.filter((f) => f.doublon);
  const [ouvert, setOuvert] = useState(false);
  const [autreId, setAutreId] = useState(suggestions[0]?.id ?? "");
  const [compris, setCompris] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const autre = fiches.find((f) => f.id === autreId);

  async function fusionner() {
    if (!autre || !compris) return;
    setEnCours(true);
    setErreur(null);
    const { error } = await createClient().rpc("fusionner_clients", { p_garder: garderId, p_supprimer: autre.id });
    setEnCours(false);
    if (error) {
      setErreur(t("fusion_erreur"));
      return;
    }
    setOuvert(false);
    setCompris(false);
    router.refresh();
  }

  if (!ouvert) {
    return (
      <button type="button" onClick={() => setOuvert(true)} className="text-sm font-semibold text-ink-soft hover:text-ink hover:underline">
        {suggestions.length > 0 ? t("fusion_bouton_doublons", { count: suggestions.length }) : t("fusion_bouton")}
      </button>
    );
  }

  return (
    <div className="flex w-full flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
      <p className="font-semibold text-ink">{t("fusion_titre", { nom: garderNom })}</p>
      <label className="block">
        <span className={labelClass}>{t("fusion_choisir")}</span>
        <select
          value={autreId}
          onChange={(e) => {
            setAutreId(e.target.value);
            setCompris(false);
          }}
          className={inputClass}
        >
          <option value="">{tCommon("dash")}</option>
          {suggestions.length > 0 && (
            <optgroup label={t("fusion_groupe_doublons")}>
              {suggestions.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nom} · {t("fusion_nb_reservations", { count: f.reservations })}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label={t("fusion_groupe_autres")}>
            {fiches
              .filter((f) => !f.doublon)
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nom} · {t("fusion_nb_reservations", { count: f.reservations })}
                </option>
              ))}
          </optgroup>
        </select>
      </label>
      {autre && (
        <>
          <ul className="list-disc pl-5 text-ink">
            <li>{t("fusion_effet_reservations", { nom: autre.nom, count: autre.reservations })}</li>
            <li>{t("fusion_effet_champs")}</li>
            <li>{t("fusion_effet_suppression", { nom: autre.nom })}</li>
          </ul>
          <label className="flex items-start gap-2 font-medium text-red-800">
            <input type="checkbox" checked={compris} onChange={(e) => setCompris(e.target.checked)} className="mt-0.5" />
            {t("fusion_irreversible")}
          </label>
        </>
      )}
      {erreur && (
        <p role="alert" className="text-red-700">
          {erreur}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={fusionner}
          disabled={!autre || !compris || enCours}
          className="rounded-md bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          {enCours ? tCommon("saving") : t("fusion_confirmer")}
        </button>
        <button type="button" onClick={() => setOuvert(false)} disabled={enCours} className="text-ink-soft hover:underline">
          {tCommon("cancel")}
        </button>
      </div>
    </div>
  );
}
