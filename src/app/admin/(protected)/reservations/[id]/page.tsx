import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAdminTranslator } from "@/lib/admin-i18n";
import { ReservationForm } from "@/components/admin/ReservationForm";
import { AnnulerReservationButton } from "@/components/admin/AnnulerReservationButton";
import { MarcarDevueltoButton } from "@/components/admin/MarcarDevueltoButton";
import { PaiementsReservation } from "@/components/admin/PaiementsReservation";
import { secondaryLinkClass } from "@/components/admin/form-ui";
import { joursLocation } from "@/lib/calendrier-dates";
import { montantAPayer } from "@/lib/prix-reservation";

export default async function EditarReservaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = createClient();
  const t = await getAdminTranslator("admin.reservations");
  const tContrats = await getAdminTranslator("admin.contrats");
  const tCommon = await getAdminTranslator("admin.common");

  const { data: reservation } = await supabase
    .from("reservations")
    .select(
      "id, numero, client_id, vehicule_id, date_debut, date_fin, date_retour_reelle, heure_debut, heure_fin, lieu_prise_en_charge, statut, prix_total_usd, caution_usd, assurance, notes, clients(nom, langue)",
    )
    .eq("id", id)
    .single();

  if (!reservation) notFound();

  // Lu à part : si la migration 0043 n'est pas encore appliquée, cette requête échoue
  // seule et la case est simplement affichée non cochée, sans casser la page.
  const { data: optionContrat } = await supabase
    .from("reservations")
    .select("masquer_prix_jour")
    .eq("id", id)
    .maybeSingle();

  // Même principe pour le prix de l'assurance par jour (migration 0051).
  const { data: optionAssurance } = await supabase
    .from("reservations")
    .select("assurance_prix_jour_usd")
    .eq("id", id)
    .maybeSingle();
  const assuranceJour = optionAssurance?.assurance_prix_jour_usd ?? null;

  // Même principe pour l'annulation (migration 0045) : motif et date absents tant qu'elle
  // n'est pas appliquée.
  const { data: annulation } = await supabase
    .from("reservations")
    .select("motif_annulation, annulee_le")
    .eq("id", id)
    .maybeSingle();

  // Le véhicule assigné doit rester sélectionnable même s'il a été désactivé depuis —
  // sinon le formulaire d'édition perdrait silencieusement la valeur actuelle.
  const [{ data: clients }, { data: vehicules }, { data: vehiculeActuel }] = await Promise.all([
    supabase.from("clients").select("id, nom").order("nom"),
    supabase
      .from("vehicules")
      .select("id, plaque, categorie_id, etat_operationnel, categories_vehicules(nom)")
      .eq("actif", true)
      .order("plaque"),
    supabase
      .from("vehicules")
      .select("id, plaque, categorie_id, etat_operationnel, categories_vehicules(nom)")
      .eq("id", reservation.vehicule_id)
      .single(),
  ]);

  const vehiculesById = new Map(
    (vehicules ?? []).map((v) => [
      v.id,
      {
        id: v.id,
        plaque: v.plaque,
        categorie_id: v.categorie_id,
        categorie_nom: v.categories_vehicules?.nom ?? tCommon("dash"),
        etat_operationnel: v.etat_operationnel,
      },
    ]),
  );
  if (vehiculeActuel && !vehiculesById.has(vehiculeActuel.id)) {
    vehiculesById.set(vehiculeActuel.id, {
      id: vehiculeActuel.id,
      plaque: vehiculeActuel.plaque,
      categorie_id: vehiculeActuel.categorie_id,
      categorie_nom: vehiculeActuel.categories_vehicules?.nom ?? tCommon("dash"),
      etat_operationnel: vehiculeActuel.etat_operationnel,
    });
  }

  const secondaryActions = (
    <div className="flex flex-wrap items-center gap-4 text-sm">
      <Link
        href={`/admin/reservations/${reservation.id}/contrat/editar`}
        className={secondaryLinkClass}
      >
        {tContrats("action_finalizar")}
      </Link>
      <Link href={`/admin/reservations/${reservation.id}/contrat`} className={secondaryLinkClass}>
        {tContrats("action_ver")}
      </Link>
      <MarcarDevueltoButton id={reservation.id} dateRetourReelle={reservation.date_retour_reelle} />
      {/* Annuler (motif obligatoire) remplace la suppression : la réservation est conservée. */}
      {reservation.statut !== "annulee" && (
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden h-5 w-px bg-black/10 sm:block" aria-hidden />
          <AnnulerReservationButton id={reservation.id} />
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      <ReservationForm
        title={t("edit_title", { numero: reservation.numero, cliente: reservation.clients?.nom ?? tCommon("dash") })}
        secondaryActions={secondaryActions}
        clients={clients ?? []}
        vehicules={Array.from(vehiculesById.values())}
        reservation={{
          ...reservation,
          masquer_prix_jour: optionContrat?.masquer_prix_jour ?? false,
          assurance_prix_jour_usd: assuranceJour,
          motif_annulation: annulation?.motif_annulation ?? null,
          annulee_le: annulation?.annulee_le ?? null,
          statut: reservation.statut as "en_attente" | "confirmee" | "annulee",
        }}
      />
      {/* Registre des paiements (hors du formulaire : il a son propre enregistrement). */}
      <PaiementsReservation
        reservationId={reservation.id}
        prixTotal={montantAPayer(
          reservation.prix_total_usd,
          assuranceJour,
          joursLocation(reservation.date_debut, reservation.date_fin),
        )}
        langueClient={reservation.clients?.langue ?? null}
      />
    </div>
  );
}
