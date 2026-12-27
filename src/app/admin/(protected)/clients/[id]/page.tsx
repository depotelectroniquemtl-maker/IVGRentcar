import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAdminLocale, getAdminTranslator } from "@/lib/admin-i18n";
import { getCurrentProfile } from "@/lib/supabase/queries/profile";
import { ClienteForm } from "@/components/admin/ClienteForm";
import { DeleteClientButton } from "@/components/admin/DeleteClientButton";
import { FusionnerClientButton } from "@/components/admin/FusionnerClientButton";
import { Card } from "@/components/admin/form-ui";
import { Pill, StatCard } from "@/components/admin/admin-ui";
import { libelleVehiculeAdmin } from "@/lib/vehicule-libelle";
import { aujourdhui, formatDate, jourLocal } from "@/lib/calendrier-dates";
import { formatMontant } from "@/lib/paiements";
import { trouverCandidats } from "@/lib/demandes/correspondance";
import {
  champsModifies,
  chiffresClient,
  chronologieClient,
  estEtiquette,
  estSourceClient,
  type EvenementClient,
} from "@/lib/clients";

const ETIQUETTE_TON: Record<string, string> = {
  vip: "bg-amber-100 text-amber-800",
  recurrent: "bg-green-100 text-green-800",
  a_eviter: "bg-red-100 text-red-800",
  agence: "bg-sky-100 text-sky-800",
};

export default async function EditarClientePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = createClient();
  const t = await getAdminTranslator("admin.clients");
  const tReservations = await getAdminTranslator("admin.reservations");
  const tDemandes = await getAdminTranslator("admin.demandes");
  const tPaiements = await getAdminTranslator("admin.paiements");
  const tCommon = await getAdminTranslator("admin.common");
  const locale = await getAdminLocale();
  const profile = await getCurrentProfile();
  const estAdmin = profile?.role === "admin";

  const [{ data: cliente }, { data: reservas }, { data: demandes }] = await Promise.all([
    supabase
      .from("clients")
      .select(
        "id, nom, telephone, telephone_a_verifier, email, langue, numero_permis, permis_expiration, cedula, passeport, passeport_expiration, nationalite, adresse, residencia, notes, created_at",
      )
      .eq("id", id)
      .single(),
    supabase
      .from("reservations")
      .select(
        "id, numero, date_debut, date_fin, statut, prix_total_usd, created_at, annulee_le, motif_annulation, date_retour_reelle, vehicules(plaque, categories_vehicules(nom))",
      )
      .eq("client_id", id)
      .order("date_debut", { ascending: false }),
    supabase.from("demandes_reservation").select("id, created_at, statut, source").eq("client_id", id),
  ]);

  if (!cliente) notFound();

  // Lectures tolérantes : si une migration n'est pas encore appliquée (0046 paiements,
  // 0047 étiquettes et source), la requête échoue seule et la page reste utilisable.
  const idsReservations = (reservas ?? []).map((r) => r.id);
  const [{ data: profil360 }, { data: paiements }, { data: contrats }, { data: journal }, { data: toutes }] =
    await Promise.all([
      supabase.from("clients").select("etiquettes, source").eq("id", id).maybeSingle(),
      idsReservations.length
        ? supabase
            .from("paiements")
            .select("reservation_id, numero, type, montant, devise, montant_usd, created_at, annule_le, annule_motif")
            .in("reservation_id", idsReservations)
        : Promise.resolve({ data: [] }),
      idsReservations.length
        ? supabase.from("contrats_location").select("reservation_id, signe_a").in("reservation_id", idsReservations)
        : Promise.resolve({ data: [] }),
      // Journal : lisible par les admins seulement (RLS) ; vide pour un employé.
      supabase
        .from("journal_activite")
        .select("created_at, nom_utilisateur, anciennes_valeurs, nouvelles_valeurs")
        .eq("table_cible", "clients")
        .eq("enregistrement_id", id)
        .eq("operation", "UPDATE")
        .order("created_at", { ascending: false })
        .limit(50),
      estAdmin
        ? supabase.from("clients").select("id, nom, telephone, email, langue").neq("id", id).order("nom")
        : Promise.resolve({ data: [] }),
    ]);

  const etiquettes = (profil360?.etiquettes ?? []).filter(estEtiquette);
  const source = estSourceClient(profil360?.source) ? profil360.source : null;

  const reservationsClient = (reservas ?? []).map((r) => ({
    ...r,
    categorie: r.vehicules?.categories_vehicules?.nom ?? null,
  }));
  const chiffres = chiffresClient(reservationsClient, paiements ?? [], aujourdhui());
  const evenements = chronologieClient({
    client: { created_at: cliente.created_at },
    demandes: demandes ?? [],
    reservations: reservationsClient,
    contrats: contrats ?? [],
    paiements: paiements ?? [],
    modifications: (journal ?? [])
      .map((j) => ({
        created_at: j.created_at,
        nom_utilisateur: j.nom_utilisateur,
        champs: champsModifies(j.anciennes_valeurs, j.nouvelles_valeurs),
      }))
      .filter((m) => m.champs.length > 0),
  });

  // Fusion (admin) : doublons probables d'abord, avec le nombre de réservations de chaque fiche.
  let fichesFusion: { id: string; nom: string; reservations: number; doublon: boolean }[] = [];
  if (estAdmin && toutes?.length) {
    const doublons = new Set(trouverCandidats(cliente, toutes).map((c) => c.id));
    const { data: resaAutres } = await supabase
      .from("reservations")
      .select("client_id")
      .in(
        "client_id",
        toutes.map((f) => f.id),
      );
    const nb = new Map<string, number>();
    for (const r of resaAutres ?? []) nb.set(r.client_id, (nb.get(r.client_id) ?? 0) + 1);
    fichesFusion = toutes.map((f) => ({ id: f.id, nom: f.nom, reservations: nb.get(f.id) ?? 0, doublon: doublons.has(f.id) }));
  }

  const STATUT_LABELS: Record<string, string> = {
    en_attente: tCommon("reservation_statut_en_attente"),
    confirmee: tCommon("reservation_statut_confirmee"),
    annulee: tCommon("reservation_statut_annulee"),
  };
  const jour = (iso: string | null) =>
    iso ? formatDate(iso, locale, { day: "numeric", month: "short", year: "numeric" }) : tCommon("dash");
  const horodatage = (e: EvenementClient) =>
    new Intl.DateTimeFormat(locale, {
      timeZone: "America/Santo_Domingo",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(e.quand));

  function texte(e: EvenementClient): string {
    const d = e.detail ?? {};
    switch (e.type) {
      case "fiche_creee":
        return t("chrono_fiche_creee");
      case "fiche_modifiee":
        return d.par
          ? t("chrono_fiche_modifiee", { par: String(d.par), champs: Number(d.champs) })
          : t("chrono_fiche_modifiee_anonyme", { champs: Number(d.champs) });
      case "demande":
        return t("chrono_demande", {
          source: tDemandes(`source_${d.source}` as "source_site"),
          statut: tDemandes(`statut_${d.statut}` as "statut_nouvelle"),
        });
      case "reservation_creee":
        return t("chrono_reservation_creee", {
          numero: e.numero ?? 0,
          debut: jour(String(d.debut)),
          fin: jour(String(d.fin)),
          vehicule: String(d.categorie ?? tCommon("dash")),
        });
      case "reservation_annulee":
        return t("chrono_reservation_annulee", {
          numero: e.numero ?? 0,
          motif: d.motif ? tReservations(`motif_annulation_${d.motif}` as "motif_annulation_autre") : tCommon("dash"),
        });
      case "contrat_signe":
        return t("chrono_contrat_signe", { numero: e.numero ?? 0 });
      case "retour":
        return t("chrono_retour", { numero: e.numero ?? 0 });
      case "paiement":
        return t("chrono_paiement", {
          type: tPaiements(`type_${d.type}` as "type_acompte"),
          montant: formatMontant(Number(d.montant), String(d.devise), locale),
          recu: Number(d.recu),
          numero: e.numero ?? 0,
        });
      case "paiement_annule":
        return t("chrono_paiement_annule", { recu: Number(d.recu), motif: String(d.motif ?? tCommon("dash")) });
    }
  }
  const POINT: Record<EvenementClient["type"], string> = {
    fiche_creee: "bg-ink-soft",
    fiche_modifiee: "bg-ink-soft",
    demande: "bg-sky-500",
    reservation_creee: "bg-brand",
    reservation_annulee: "bg-red-600",
    contrat_signe: "bg-green-600",
    retour: "bg-green-600",
    paiement: "bg-amber-500",
    paiement_annule: "bg-red-600",
  };

  const entete = (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t("stat_locations")} value={chiffres.locations} />
        <StatCard label={t("stat_encaisse")} value={formatMontant(chiffres.totalEncaisse, "usd", locale)} />
        <StatCard label={t("stat_derniere")} value={jour(chiffres.derniereLocation)} tone="muted" />
        <StatCard
          label={t("stat_prochaine")}
          value={jour(chiffres.prochaineLocation)}
          tone={chiffres.prochaineLocation ? "info" : "muted"}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-soft">
        {etiquettes.map((e) => (
          <Pill key={e} className={ETIQUETTE_TON[e]}>
            {t(`etiquette_${e}`)}
          </Pill>
        ))}
        <span>
          {t("field_langue")} : {cliente.langue ? t(`langue_${cliente.langue}` as "langue_fr") : tCommon("dash")}
        </span>
        <span>
          {t("field_source")} : {source ? t(`source_${source}`) : tCommon("dash")}
        </span>
        <span>{t("client_depuis", { date: jour(jourLocal(cliente.created_at)) })}</span>
      </div>
      {estAdmin && (
        <div className="flex flex-wrap items-start justify-between gap-4">
          <FusionnerClientButton garderId={cliente.id} garderNom={cliente.nom} fiches={fichesFusion} />
          <DeleteClientButton id={cliente.id} />
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      <ClienteForm
        title={t("edit_title", { nom: cliente.nom })}
        secondaryActions={entete}
        cliente={{ ...cliente, etiquettes, source }}
      />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <Card title={t("chrono_title")}>
          <ol className="flex flex-col">
            {evenements.map((e, i) => (
              <li key={`${e.type}-${e.quand}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
                <span className="flex flex-col items-center">
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${POINT[e.type]}`} />
                  {i < evenements.length - 1 && <span className="mt-1 w-px flex-1 bg-black/10" />}
                </span>
                <span className="flex flex-col text-sm">
                  <span className="text-xs text-ink-soft">{horodatage(e)}</span>
                  {e.reservationId ? (
                    <Link href={`/admin/reservations/${e.reservationId}`} className="text-ink hover:underline">
                      {texte(e)}
                    </Link>
                  ) : (
                    <span className="text-ink">{texte(e)}</span>
                  )}
                </span>
              </li>
            ))}
          </ol>
          {!estAdmin && <p className="text-xs text-ink-soft">{t("chrono_note_employe")}</p>}
        </Card>

        <Card title={t("reservas_title")}>
          {reservas?.length ? (
            <ul className="flex flex-col divide-y divide-black/5">
              {reservas.map((r) => (
                <li key={r.id} className="flex flex-col gap-1 py-3 text-sm first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between">
                    <Link
                      href={`/admin/reservations/${r.id}`}
                      className="font-medium text-brand hover:underline"
                    >
                      #{r.numero} —{" "}
                      {libelleVehiculeAdmin(
                        { categorie: r.vehicules?.categories_vehicules?.nom, plaque: r.vehicules?.plaque },
                        tCommon("dash"),
                      )}
                    </Link>
                    <span className="text-ink-soft">{STATUT_LABELS[r.statut] ?? r.statut}</span>
                  </div>
                  <div className="flex items-center justify-between text-ink-soft">
                    <span>
                      {r.date_debut} → {r.date_fin}
                    </span>
                    <span>{r.prix_total_usd ? `US$ ${r.prix_total_usd}` : tCommon("dash")}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-soft">{tReservations("empty")}</p>
          )}
        </Card>
      </div>
    </div>
  );
}
