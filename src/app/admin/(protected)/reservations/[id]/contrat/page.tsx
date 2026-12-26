import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getAdminLocale, getAdminTranslator, getContratTranslator } from "@/lib/admin-i18n";
import { lireSignatureGerante } from "@/lib/signature-gerante";
import { ContratImpression } from "@/components/admin/ContratImpression";
import { modeleContratDeType } from "@/lib/contrat-accessoires";
import { PrintButton } from "@/components/admin/PrintButton";
import { secondaryLinkClass } from "@/components/admin/form-ui";
import { joursLocation } from "@/lib/calendrier-dates";
import { montantAssurance, prixJourDepuisTotal, soldeAImprimer } from "@/lib/prix-reservation";
import { lireContenuFige } from "@/lib/contrat-fige";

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
  // Recto et verso toujours en espagnol, quelle que soit la langue du panneau.
  const tImprimible = getContratTranslator();
  const locale = await getAdminLocale();

  const { data: reservation } = await supabase
    .from("reservations")
    .select(
      "id, numero, date_debut, date_fin, heure_debut, heure_fin, prix_total_usd, assurance, clients(nom, adresse, telephone, nationalite, cedula, residencia, passeport, passeport_expiration, numero_permis, permis_expiration), vehicules(plaque, couleur, categories_vehicules(nom, type))",
    )
    .eq("id", id)
    .single();

  if (!reservation || !reservation.clients || !reservation.vehicules) notFound();

  const { data: contratActuel } = await supabase
    .from("contrats_location")
    .select(
      "heure_remise, couleur_vehicule, deducible_usd, abono_usd, solde_usd, niveau_essence, accessoires, garant_nom, garant_adresse, garant_cedula, garant_telephone, signature_client, signe_a",
    )
    .eq("reservation_id", id)
    .maybeSingle();

  // Contrat signé : la copie figée à la signature (migration 0046) remplace les données
  // actuelles de la réservation, du client, du véhicule et du contrat. Lue à part : si la
  // colonne n'existe pas encore, la requête échoue seule et la page affiche les données actuelles.
  const { data: ligneFigee } = contratActuel?.signe_a
    ? await supabase.from("contrats_location").select("contenu_fige").eq("reservation_id", id).maybeSingle()
    : { data: null };
  const fige = lireContenuFige(ligneFigee?.contenu_fige);
  const source = fige ? fige.reservation : reservation;
  const contrat = contratActuel && fige ? { ...contratActuel, ...fige.contrat } : contratActuel;

  const documentTitle = `Contrato IVJ #${source.numero} - ${source.clients.nom}`;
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
  const masquerPrixJour = fige
    ? fige.reservation.masquer_prix_jour === true
    : optionContrat?.masquer_prix_jour === true;

  // Prix de l'assurance par jour (migration 0051), lu à part comme masquer_prix_jour.
  // Contrat signé : le prix de la copie figée (absent des copies faites avant la migration).
  const { data: optionAssurance } = fige
    ? { data: null }
    : await supabase.from("reservations").select("assurance_prix_jour_usd").eq("id", id).maybeSingle();
  const assuranceJour = fige
    ? (fige.reservation.assurance_prix_jour_usd ?? null)
    : (optionAssurance?.assurance_prix_jour_usd ?? null);

  // Mêmes fonctions que le formulaire de réservation : jours loués et prix par jour = total ÷ jours.
  const dias = joursLocation(source.date_debut, source.date_fin);
  const precioPorDia =
    source.prix_total_usd != null ? prixJourDepuisTotal(source.prix_total_usd, dias) : null;
  const totalAssurance = montantAssurance(assuranceJour, dias);

  // Modèle imprimé selon le type de la catégorie du véhicule (voiture / quad / scooter) ;
  // repli sur le modèle automobile si le type manque.
  const modele = modeleContratDeType(source.vehicules.categories_vehicules?.type);

  const donnees = {
    modele,
    numero: String(source.numero),
    signatureClient: contrat?.signature_client ?? null,
    signatureGerante: await lireSignatureGerante(),
    cliente: {
      nom: source.clients.nom,
      adresse: source.clients.adresse,
      telephone: source.clients.telephone,
      nationalite: source.clients.nationalite,
      cedula: source.clients.cedula,
      residencia: source.clients.residencia,
      passeport: source.clients.passeport,
      passeportExpiration: source.clients.passeport_expiration,
      numeroPermis: source.clients.numero_permis,
      permisExpiration: source.clients.permis_expiration,
    },
    vehicule: {
      categorieNom: source.vehicules.categories_vehicules?.nom ?? "",
      plaque: source.vehicules.plaque,
      couleur: source.vehicules.couleur,
    },
    reservation: {
      dateDebut: source.date_debut,
      heureDebut: source.heure_debut,
      dateFin: source.date_fin,
      heureFin: source.heure_fin,
      diasRentado: dias,
      precioPorDia,
      masquerPrixJour,
      precioTotal: source.prix_total_usd,
      assurance: source.assurance,
      montantAssurance: totalAssurance,
      // Solde quand aucun contrat n'est encore enregistré : location + assurance.
      saldo: soldeAImprimer(null, source.prix_total_usd, null, totalAssurance),
    },
    contrat: contrat
      ? {
          heureRemise: contrat.heure_remise,
          couleurVehicule: contrat.couleur_vehicule,
          deducibleUsd: contrat.deducible_usd,
          abonoUsd: contrat.abono_usd,
          soldeUsd: soldeAImprimer(contrat.solde_usd, source.prix_total_usd, contrat.abono_usd, totalAssurance),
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
          {fechaFirma && <span className="text-xs text-ink-soft">{t("fige_note")}</span>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link href={`/admin/reservations/${id}`} className={secondaryLinkClass}>
            {t("back_to_reservation")}
          </Link>
          <div className="flex gap-3">
            {/* Contrat signé : figé, plus de modification ni de nouvelle signature. */}
            {!contrat?.signe_a && (
              <>
                <Link href={`/admin/reservations/${id}/contrat/editar`} className={secondaryLinkClass}>
                  {t("edit_link")}
                </Link>
                <Link href={`/admin/reservations/${id}/contrat/firmar`} className={secondaryLinkClass}>
                  {t("action_firmar")}
                </Link>
              </>
            )}
            <PrintButton>{t("print_button")}</PrintButton>
          </div>
        </div>
      </div>

      <ContratImpression data={donnees} t={tImprimible} />
    </div>
  );
}
