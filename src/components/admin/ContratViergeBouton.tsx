"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { MODELES_CONTRAT, type ModeleContrat } from "@/lib/contrat-accessoires";
import { inputClass, secondaryLinkClass } from "@/components/admin/form-ui";

// Noms des modèles tels qu'imprimés (contrat en espagnol), identiques dans les 3 langues.
export const NOMS_MODELES: Record<ModeleContrat, string> = {
  automovil: "Automóvil",
  quad: "Quad",
  pasola: "Pasola",
};

// « Imprimir contrato en blanco » : attribue un numéro unique (table contrats_vierges,
// V-0001…) puis ouvre la page imprimable de ce contrat vierge. Aucune réservation ni
// client créé. Réimprimer la page ouverte ne consomme pas de nouveau numéro.
export function ContratViergeBouton() {
  const router = useRouter();
  const t = useTranslations("admin.contrats");
  const [modele, setModele] = useState<ModeleContrat>("automovil");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function creer() {
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("contrats_vierges")
      .insert({ type_modele: modele })
      .select("numero")
      .single();

    if (error || !data) {
      setError(t("vierge_error"));
      setLoading(false);
      return;
    }
    router.push(`/admin/contrats/vierge/${data.numero}`);
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor="modele-contrat-vierge">
          {t("vierge_type")}
        </label>
        <select
          id="modele-contrat-vierge"
          value={modele}
          onChange={(e) => setModele(e.target.value as ModeleContrat)}
          className={`${inputClass} w-auto`}
          disabled={loading}
        >
          {MODELES_CONTRAT.map((m) => (
            <option key={m} value={m}>
              {NOMS_MODELES[m]}
            </option>
          ))}
        </select>
        <button type="button" onClick={creer} disabled={loading} className={`${secondaryLinkClass} whitespace-nowrap`}>
          {loading ? t("vierge_creando") : t("vierge_bouton")}
        </button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
