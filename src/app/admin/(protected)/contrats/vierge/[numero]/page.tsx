import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getAdminTranslator, getContratTranslator } from "@/lib/admin-i18n";
import { lireSignatureGerante } from "@/lib/signature-gerante";
import { ContratImpression } from "@/components/admin/ContratImpression";
import { PrintButton } from "@/components/admin/PrintButton";
import { secondaryLinkClass } from "@/components/admin/form-ui";
import { NOMS_MODELES, isModeleContrat, numeroContratVierge } from "@/lib/contrat-accessoires";

// Contrat vierge déjà numéroté (table contrats_vierges) : recto + verso en espagnol,
// champs vides, signature d'Isabel. Ouvrir ou réimprimer cette page ne crée rien.
async function lireContratVierge(numeroParam: string) {
  const numero = Number(numeroParam);
  if (!Number.isInteger(numero) || numero <= 0) return null;
  const supabase = createClient();
  const { data } = await supabase
    .from("contrats_vierges")
    .select("numero, type_modele")
    .eq("numero", numero)
    .maybeSingle();
  if (!data || !isModeleContrat(data.type_modele)) return null;
  return { numero: numeroContratVierge(data.numero), modele: data.type_modele };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ numero: string }>;
}): Promise<Metadata> {
  const { numero } = await params;
  const vierge = await lireContratVierge(numero);
  if (!vierge) return {};
  // Nom de fichier suggéré par « Enregistrer en PDF ».
  return { title: `Contrato IVJ ${vierge.numero} en blanco - ${NOMS_MODELES[vierge.modele]}` };
}

export default async function ContratViergePage({
  params,
}: {
  params: Promise<{ numero: string }>;
}) {
  const { numero: numeroParam } = await params;
  const vierge = await lireContratVierge(numeroParam);
  if (!vierge) notFound();

  const t = await getAdminTranslator("admin.contrats");
  const tImprimible = getContratTranslator();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 print:hidden">
        <h1 className="text-2xl font-bold text-ink">
          {t("vierge_title", { numero: vierge.numero })} · {NOMS_MODELES[vierge.modele]}
        </h1>
        <p className="text-sm text-ink-soft">{t("vierge_intro")}</p>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/admin/reservations" className={secondaryLinkClass}>
            {t("vierge_volver")}
          </Link>
          <PrintButton>{t("print_button")}</PrintButton>
        </div>
      </div>

      <ContratImpression
        vierge
        t={tImprimible}
        data={{
          modele: vierge.modele,
          numero: vierge.numero,
          signatureClient: null,
          signatureGerante: await lireSignatureGerante(),
          cliente: null,
          vehicule: null,
          reservation: null,
          contrat: null,
        }}
      />
    </div>
  );
}
