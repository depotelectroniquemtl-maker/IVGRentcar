import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getAdminTranslator } from "@/lib/admin-i18n";
import { EditRowLink, Pill, StatCard, tableCardClass, thClass, theadClass, trClass } from "@/components/admin/admin-ui";
import { SearchInput } from "@/components/admin/SearchInput";
import { Pagination } from "@/components/admin/Pagination";
import { RetournerReservationButton } from "@/components/admin/RetournerReservationButton";
import { ContratViergeBouton } from "@/components/admin/ContratViergeBouton";
import { NOMS_MODELES, isModeleContrat, numeroContratVierge } from "@/lib/contrat-accessoires";
import { FASE_BADGE_CLASSES, calcularFase } from "@/lib/reservation-fase";
import { libelleVehiculeAdmin } from "@/lib/vehicule-libelle";
import { PointNote, type NoteInterne } from "@/components/admin/PointNote";
import { noteRemplie } from "@/lib/notes-internes";

const PAGE_SIZE = 20;

export default async function ReservationsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { q: qRaw, page: pageRaw } = await searchParams;
  const q = qRaw?.trim().toLowerCase() ?? "";
  const page = Math.max(1, Number(pageRaw) || 1);
  const supabase = createClient();
  const t = await getAdminTranslator("admin.reservations");
  const tContrats = await getAdminTranslator("admin.contrats");
  const tCommon = await getAdminTranslator("admin.common");
  const tNote = await getAdminTranslator("admin.point_note");

  const FASE_LABELS: Record<string, string> = {
    a_venir: t("fase_a_venir"),
    en_cours: t("fase_en_cours"),
    terminee: t("fase_terminee"),
    en_retraso: t("fase_en_retraso"),
    annulee: t("fase_annulee"),
  };

  const { data: reservations, error } = await supabase
    .from("reservations")
    .select(
      "id, numero, date_debut, date_fin, date_retour_reelle, statut, prix_total_usd, notes, client_id, vehicules(plaque, categories_vehicules(nom)), clients(nom, notes)",
    )
    .order("date_debut", { ascending: false });

  // Derniers contrats vierges numérotés, pour les réimprimer avec le même numéro.
  // Requête à part : si la table n'existe pas encore (migration 0044), la liste reste vide.
  const { data: contratsVierges } = await supabase
    .from("contrats_vierges")
    .select("numero, type_modele")
    .order("numero", { ascending: false })
    .limit(8);

  const fases =
    reservations?.map((r) =>
      calcularFase(r.date_debut, r.date_fin, r.statut, r.date_retour_reelle),
    ) ?? [];
  const enCurso = fases.filter((f) => f === "en_cours").length;
  const proximas = fases.filter((f) => f === "a_venir").length;
  const pendientes = reservations?.filter((r) => r.statut === "en_attente").length ?? 0;
  const canceladas = reservations?.filter((r) => r.statut === "annulee").length ?? 0;

  const reservationsFiltradas = q
    ? reservations?.filter((r) =>
        [String(r.numero), r.clients?.nom, r.vehicules?.categories_vehicules?.nom, r.vehicules?.plaque]
          .filter((v): v is string => Boolean(v))
          .some((v) => v.toLowerCase().includes(q)),
      )
    : reservations;

  const totalPages = Math.max(1, Math.ceil((reservationsFiltradas?.length ?? 0) / PAGE_SIZE));
  const paginaActual = Math.min(page, totalPages);
  const reservationsPagina = reservationsFiltradas?.slice(
    (paginaActual - 1) * PAGE_SIZE,
    paginaActual * PAGE_SIZE,
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-ink">{t("title")}</h1>
        <div className="flex flex-wrap items-start gap-3">
          <ContratViergeBouton />
          <Link
            href="/admin/reservations/nueva"
            className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
          >
            {t("new")}
          </Link>
        </div>
      </div>

      {contratsVierges && contratsVierges.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
          <span>{tContrats("vierge_recientes")} :</span>
          {contratsVierges.map((c) => (
            <Link
              key={c.numero}
              href={`/admin/contrats/vierge/${c.numero}`}
              className="font-mono text-xs font-semibold text-ink hover:underline"
            >
              {numeroContratVierge(c.numero)}
              {isModeleContrat(c.type_modele) ? ` (${NOMS_MODELES[c.type_modele]})` : ""}
            </Link>
          ))}
        </p>
      )}

      {error && <p className="text-sm text-red-600">{error.message}</p>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label={t("stat_en_curso")} value={enCurso} />
        <StatCard label={t("stat_proximas")} value={proximas} />
        <StatCard label={t("stat_pendientes")} value={pendientes} tone="warn" />
        <StatCard label={t("stat_canceladas")} value={canceladas} tone="muted" />
      </div>

      <SearchInput placeholder={t("search_placeholder")} />

      <p className="flex items-center gap-2 text-sm text-ink-soft">
        <span aria-hidden="true" className="block h-2.5 w-2.5 shrink-0 rounded-full bg-violet-600" />
        {tNote("legende")}
      </p>

      <div className={tableCardClass}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className={theadClass}>
              <tr>
                <th className={thClass}>{t("col_numero")}</th>
                <th className={thClass}>{t("col_cliente")}</th>
                <th className={thClass}>{t("col_vehiculo")}</th>
                <th className={thClass}>{t("col_del")}</th>
                <th className={thClass}>{t("col_al")}</th>
                <th className={thClass}>{t("col_precio")}</th>
                <th className={thClass}>{t("col_estado")}</th>
                <th className={`${thClass} text-right`}>{t("col_acciones")}</th>
              </tr>
            </thead>
            <tbody>
              {reservationsPagina?.map((r) => {
                const fase = calcularFase(r.date_debut, r.date_fin, r.statut, r.date_retour_reelle);
                // Notes internes : celle de la réservation, puis celle de la fiche client.
                const notes: NoteInterne[] = [];
                if (noteRemplie(r.notes)) {
                  notes.push({
                    cle: `reservation-${r.id}`,
                    origine: tNote("origine_reservation", { numero: r.numero }),
                    texte: r.notes.trim(),
                    href: `/admin/reservations/${r.id}`,
                  });
                }
                if (r.client_id && noteRemplie(r.clients?.notes)) {
                  notes.push({
                    cle: `client-${r.client_id}`,
                    origine: tNote("origine_client"),
                    texte: r.clients.notes.trim(),
                    href: `/admin/clients/${r.client_id}`,
                  });
                }
                return (
                  <tr key={r.id} className={trClass}>
                    <td className="px-4 py-3 font-mono text-xs text-ink-soft">#{r.numero}</td>
                    <td className="px-4 py-3 font-medium text-ink">
                      <span className="flex items-center justify-between gap-1">
                        {r.clients?.nom ?? tCommon("dash")}
                        <PointNote client={r.clients?.nom ?? tCommon("dash")} notes={notes} />
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {libelleVehiculeAdmin(
                        { categorie: r.vehicules?.categories_vehicules?.nom, plaque: r.vehicules?.plaque },
                        tCommon("dash"),
                      )}
                    </td>
                    <td className="px-4 py-3">{r.date_debut}</td>
                    <td className="px-4 py-3">{r.date_fin}</td>
                    <td className="px-4 py-3">
                      {r.prix_total_usd ? `US$ ${r.prix_total_usd}` : tCommon("dash")}
                    </td>
                    <td className="px-4 py-3">
                      <Pill className={FASE_BADGE_CLASSES[r.statut === "en_attente" ? "en_attente" : fase]}>
                        {fase === "terminee" && <span aria-hidden="true">✓</span>}
                        {fase === "en_retraso" && <span aria-hidden="true">⚠</span>}
                        {FASE_LABELS[fase]}
                        {r.statut === "en_attente" &&
                          ` · ${tCommon("reservation_statut_en_attente")}`}
                      </Pill>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {(fase === "en_cours" || fase === "en_retraso") && (
                          <RetournerReservationButton
                            id={r.id}
                            numero={r.numero}
                            client={r.clients?.nom ?? tCommon("dash")}
                            vehicule={libelleVehiculeAdmin(
                              { categorie: r.vehicules?.categories_vehicules?.nom, plaque: r.vehicules?.plaque },
                              tCommon("dash"),
                            )}
                            dateDebut={r.date_debut}
                            dateFin={r.date_fin}
                          />
                        )}
                        <EditRowLink href={`/admin/reservations/${r.id}`} title={tCommon("edit")} />
                      </div>
                    </td>
                  </tr>
                );
              })}
              {reservationsFiltradas?.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-ink-soft">
                    {q ? tCommon("no_results") : t("empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination
        page={paginaActual}
        totalPages={totalPages}
        basePath="/admin/reservations"
        searchParams={{ q: qRaw }}
        labelPrev={tCommon("pager_prev")}
        labelNext={tCommon("pager_next")}
      />
    </div>
  );
}
