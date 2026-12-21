import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getAdminLocale, getAdminTranslator } from "@/lib/admin-i18n";
import { ContratPrintable } from "@/components/admin/ContratPrintable";
import { ContratCondicionesPrintable } from "@/components/admin/ContratCondicionesPrintable";
import { PrintButton } from "@/components/admin/PrintButton";
import { secondaryLinkClass } from "@/components/admin/form-ui";
import { joursLocation } from "@/lib/calendrier-dates";
import { prixJourDepuisTotal } from "@/lib/prix-reservation";

// Titre de document dédié pour cette page : sert de fallback si l'utilisateur imprime
// avec les en-têtes/pieds de page du navigateur activés, et surtout Chrome s'en sert
// comme nom de fichier suggéré pour "Enregistrer en PDF" — d'où le format
// "Contrato IVJ #142 - Nom Client" plutôt que le titre générique du layout admin.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const supabase = createClient();
  const { data: reservation } = await supabase
    .from("reservations")
    .select("numero, clients(nom)")
    .eq("id", id)
    .single();

  if (!reservation) return {};

  return {
    title: `Contrato IVJ #${reservation.numero} - ${reservation.clients?.nom ?? ""}`,
  };
}

export default async function ContratImprimablePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = createClient();
  const t = await getAdminTranslator("admin.contrats");
  const tImprimible = await getAdminTranslator("admin.contratoImprimible");
  const locale = await getAdminLocale();

  const { data: reservation } = await supabase
    .from("reservations")
    .select(
      "id, numero, date_debut, date_fin, prix_total_usd, assurance, clients(nom, adresse, telephone, nationalite, cedula, residencia, passeport, passeport_expiration, numero_permis, permis_expiration), vehicules(plaque, couleur, categories_vehicules(nom))",
    )
    .eq("id", id)
    .single();

  if (!reservation || !reservation.clients || !reservation.vehicules) notFound();

  const { data: contrat } = await supabase
    .from("contrats_location")
    .select(
      "heure_remise, couleur_vehicule, deducible_usd, abono_usd, solde_usd, niveau_essence, accessoires, garant_nom, garant_adresse, garant_cedula, garant_telephone, signature_client, signe_a",
    )
    .eq("reservation_id", id)
    .maybeSingle();

  const documentTitle = `Contrato IVJ #${reservation.numero} - ${reservation.clients.nom}`;
  const fechaFirma = contrat?.signe_a
    ? new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(contrat.signe_a))
    : null;

  // Option « Masquer le prix par jour » (migration 0043). Lue à part : si la colonne
  // n'existe pas encore, la requête échoue seule et le prix par jour reste affiché.
  const { data: optionContrat } = await supabase
    .from("reservations")
    .select("masquer_prix_jour")
    .eq("id", id)
    .maybeSingle();
  const masquerPrixJour = optionContrat?.masquer_prix_jour === true;

  // Mêmes fonctions que le formulaire de réservation : jours loués et prix par jour = total ÷ jours.
  const dias = joursLocation(reservation.date_debut, reservation.date_fin);
  const precioPorDia =
    reservation.prix_total_usd != null ? prixJourDepuisTotal(reservation.prix_total_usd, dias) : null;

  const donnees = {
    numero: reservation.numero,
    signatureClient: contrat?.signature_client ?? null,
    cliente: {
      nom: reservation.clients.nom,
      adresse: reservation.clients.adresse,
      telephone: reservation.clients.telephone,
      nationalite: reservation.clients.nationalite,
      cedula: reservation.clients.cedula,
      residencia: reservation.clients.residencia,
      passeport: reservation.clients.passeport,
      passeportExpiration: reservation.clients.passeport_expiration,
      numeroPermis: reservation.clients.numero_permis,
      permisExpiration: reservation.clients.permis_expiration,
    },
    vehicule: {
      categorieNom: reservation.vehicules.categories_vehicules?.nom ?? "",
      plaque: reservation.vehicules.plaque,
      couleur: reservation.vehicules.couleur,
    },
    reservation: {
      dateDebut: reservation.date_debut,
      dateFin: reservation.date_fin,
      diasRentado: dias,
      precioPorDia,
      masquerPrixJour,
      precioTotal: reservation.prix_total_usd,
      assurance: reservation.assurance,
    },
    contrat: contrat
      ? {
          heureRemise: contrat.heure_remise,
          couleurVehicule: contrat.couleur_vehicule,
          deducibleUsd: contrat.deducible_usd,
          abonoUsd: contrat.abono_usd,
          soldeUsd: contrat.solde_usd,
          niveauEssence: contrat.niveau_essence,
          accessoires: (contrat.accessoires as Record<string, boolean>) ?? {},
          garantNom: contrat.garant_nom,
          garantAdresse: contrat.garant_adresse,
          garantCedula: contrat.garant_cedula,
          garantTelephone: contrat.garant_telephone,
        }
      : null,
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-ink">{documentTitle}</h1>
          {fechaFirma && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {t("firma_signed_badge", { fecha: fechaFirma })}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link href={`/admin/reservations/${id}`} className={secondaryLinkClass}>
            {t("back_to_reservation")}
          </Link>
          <div className="flex gap-3">
            <Link href={`/admin/reservations/${id}/contrat/editar`} className={secondaryLinkClass}>
              {t("edit_link")}
            </Link>
            <Link href={`/admin/reservations/${id}/contrat/firmar`} className={secondaryLinkClass}>
              {t("action_firmar")}
            </Link>
            <PrintButton>{t("print_button")}</PrintButton>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-8 print:gap-0">
        <div className="print:break-after-page">
          <ContratPrintable
            data={{ ...donnees, copyLabel: "cliente" }}
            t={tImprimible}
            locale={locale}
          />
        </div>
        <div className="print:break-after-page">
          <ContratCondicionesPrintable t={tImprimible} />
        </div>
        <div className="print:break-after-page">
          <ContratPrintable
            data={{ ...donnees, copyLabel: "compania" }}
            t={tImprimible}
            locale={locale}
          />
        </div>
        <ContratCondicionesPrintable t={tImprimible} />
      </div>
    </div>
  );
}
