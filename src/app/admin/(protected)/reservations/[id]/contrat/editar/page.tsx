import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAdminTranslator } from "@/lib/admin-i18n";
import { getCurrentProfile } from "@/lib/supabase/queries/profile";
import { ContratForm } from "@/components/admin/ContratForm";
import { modeleContratDeType } from "@/lib/contrat-accessoires";
import { joursLocation } from "@/lib/calendrier-dates";
import { montantAPayer, montantAssurance } from "@/lib/prix-reservation";

export default async function EditarContratoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = createClient();
  const t = await getAdminTranslator("admin.contrats");
  const tCommon = await getAdminTranslator("admin.common");
  const profile = await getCurrentProfile();
  if (!profile) notFound();

  const [{ data: reservation }, { data: contrat }, { data: garantesGuardados }] = await Promise.all([
    supabase
      .from("reservations")
      .select("id, date_debut, date_fin, prix_total_usd, vehicules(couleur, plaque, categories_vehicules(nom, type))")
      .eq("id", id)
      .single(),
    supabase
      .from("contrats_location")
      .select(
        "id, heure_remise, couleur_vehicule, deducible_usd, abono_usd, solde_usd, niveau_essence, accessoires, moyen_paiement, devise_recue, garant_id, garant_nom, garant_adresse, garant_cedula, garant_telephone, notes, signe_a",
      )
      .eq("reservation_id", id)
      .maybeSingle(),
    supabase.from("garants").select("id, nom, telephone, cedula, adresse").order("nom"),
  ]);

  if (!reservation) notFound();

  // Prix de l'assurance par jour (migration 0051), lu à part : le solde proposé = location +
  // assurance − acompte. Sans la migration, la requête échoue seule et l'assurance vaut 0.
  const { data: optionAssurance } = await supabase
    .from("reservations")
    .select("assurance_prix_jour_usd")
    .eq("id", id)
    .maybeSingle();
  const assuranceJour = optionAssurance?.assurance_prix_jour_usd ?? null;
  const jours = joursLocation(reservation.date_debut, reservation.date_fin);
  // Contrat signé : figé (migration 0046), il ne se modifie plus.
  if (contrat?.signe_a) redirect(`/admin/reservations/${id}/contrat`);

  const vehiculeLabel = `${reservation.vehicules?.categories_vehicules?.nom ?? tCommon("dash")} (${reservation.vehicules?.plaque ?? tCommon("dash")})`;

  return (
    <ContratForm
      title={t("edit_title", { vehiculo: vehiculeLabel })}
      reservationId={id}
      prixTotalUsd={montantAPayer(reservation.prix_total_usd, assuranceJour, jours)}
      prixLocationUsd={reservation.prix_total_usd}
      assuranceUsd={montantAssurance(assuranceJour, jours)}
      couleurVehiculeParDefaut={reservation.vehicules?.couleur ?? null}
      garantesGuardados={garantesGuardados ?? []}
      modele={modeleContratDeType(reservation.vehicules?.categories_vehicules?.type)}
      contrat={
        contrat
          ? { ...contrat, accessoires: (contrat.accessoires as Record<string, boolean>) ?? {} }
          : undefined
      }
    />
  );
}
