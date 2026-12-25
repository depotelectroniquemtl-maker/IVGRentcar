import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getAdminLocale, getAdminTranslator } from "@/lib/admin-i18n";
import { getCurrentProfile } from "@/lib/supabase/queries/profile";
import { Card } from "@/components/admin/form-ui";
import { Pill, StatCard, theadClass, thClass, thNumClass, trClass } from "@/components/admin/admin-ui";
import { NouveauPaiementForm } from "@/components/admin/NouveauPaiementForm";
import { AnnulerPaiementButton } from "@/components/admin/AnnulerPaiementButton";
import { formatDate } from "@/lib/calendrier-dates";
import { formatMontant, resumePaiements } from "@/lib/paiements";

// Bloc « Paiements » de la fiche réservation (migration 0046) : résumé (prix convenu,
// encaissé, reste à payer, caution détenue), liste des versements avec leur reçu, et
// formulaire d'ajout. Si la table n'existe pas encore (migration non appliquée), le bloc
// n'est pas affiché et la page reste utilisable.
export async function PaiementsReservation({
  reservationId,
  prixTotal,
  langueClient,
}: {
  reservationId: string;
  prixTotal: number | null;
  langueClient: string | null;
}) {
  const supabase = createClient();
  const t = await getAdminTranslator("admin.paiements");
  const tCommon = await getAdminTranslator("admin.common");
  const locale = await getAdminLocale();
  const profile = await getCurrentProfile();

  const { data: paiements, error } = await supabase
    .from("paiements")
    .select(
      "id, numero, type, montant, devise, montant_usd, moyen, date_paiement, note, recu_par_nom, annule_le, annule_motif",
    )
    .eq("reservation_id", reservationId)
    .order("numero", { ascending: true });

  if (error) return null;

  const resume = resumePaiements(prixTotal, paiements ?? []);
  const usd = (x: number) => formatMontant(x, "usd", locale);
  const langueRecu = langueClient === "fr" || langueClient === "en" || langueClient === "es" ? langueClient : locale;

  return (
    <Card title={t("title")}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("prix_convenu")} value={prixTotal === null ? tCommon("dash") : usd(prixTotal)} />
        <StatCard label={t("encaisse")} value={usd(resume.encaisse)} />
        <StatCard
          label={resume.reste !== null && resume.reste < 0 ? t("trop_percu") : t("reste")}
          value={resume.reste === null ? tCommon("dash") : usd(Math.abs(resume.reste))}
          tone={resume.reste !== null && resume.reste > 0 ? "warn" : "neutral"}
        />
        <StatCard label={t("caution_detenue")} value={usd(resume.cautionDetenue)} tone="muted" />
      </div>

      {paiements && paiements.length > 0 ? (
        <>
        {/* Téléphone : une carte par paiement. */}
        <ul className="flex flex-col divide-y divide-black/10 border-y border-black/10 sm:hidden">
          {paiements.map((p) => (
            <li key={p.id} className="flex flex-col gap-1 py-3 text-sm">
              <div className={`flex items-baseline justify-between gap-3 ${p.annule_le ? "text-ink-soft line-through" : "text-ink"}`}>
                <span className="font-semibold">
                  n° {p.numero} · {t(`type_${p.type}`)}
                </span>
                <span className="whitespace-nowrap font-semibold tabular-nums">
                  {formatMontant(p.montant, p.devise, locale)}
                </span>
              </div>
              <div className="flex justify-between gap-3 text-xs text-ink-soft">
                <span>
                  {formatDate(p.date_paiement, locale, { day: "numeric", month: "short", year: "numeric" })} ·{" "}
                  {t(`moyen_${p.moyen}`)} · {p.recu_par_nom ?? tCommon("dash")}
                </span>
                {p.devise !== "usd" && <span className="whitespace-nowrap">≈ {usd(Number(p.montant_usd))}</span>}
              </div>
              {p.note && <div className="text-xs text-ink-soft">{p.note}</div>}
              {p.annule_le ? (
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                  <Pill className="bg-black/5 text-ink-soft">{t("annule")}</Pill>
                  {p.annule_motif}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-4">
                  <Link
                    href={`/admin/reservations/${reservationId}/paiements/${p.id}/recu?langue=${langueRecu}`}
                    className="font-semibold text-brand hover:underline"
                  >
                    {t("voir_recu")}
                  </Link>
                  {profile?.role === "admin" && <AnnulerPaiementButton id={p.id} />}
                </div>
              )}
            </li>
          ))}
        </ul>
        <div className="-mx-6 hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className={theadClass}>
              <tr>
                <th className={thClass}>{t("col_recu")}</th>
                <th className={thClass}>{t("col_date")}</th>
                <th className={thClass}>{t("col_type")}</th>
                <th className={thNumClass}>{t("col_montant")}</th>
                <th className={thClass}>{t("col_moyen")}</th>
                <th className={thClass}>{t("col_recu_par")}</th>
                <th className={thClass}>
                  <span className="sr-only">{t("col_actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {paiements.map((p) => (
                <tr key={p.id} className={`${trClass} ${p.annule_le ? "text-ink-soft line-through" : ""}`}>
                  <td className="px-4 py-3 tabular-nums">n° {p.numero}</td>
                  <td className="px-4 py-3">
                    {formatDate(p.date_paiement, locale, { day: "numeric", month: "short", year: "numeric" })}
                  </td>
                  <td className="px-4 py-3">
                    {t(`type_${p.type}`)}
                    {p.note && <span className="block text-xs text-ink-soft no-underline">{p.note}</span>}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatMontant(p.montant, p.devise, locale)}
                    {p.devise !== "usd" && (
                      <span className="block text-xs text-ink-soft">≈ {usd(Number(p.montant_usd))}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">{t(`moyen_${p.moyen}`)}</td>
                  <td className="px-4 py-3">{p.recu_par_nom ?? tCommon("dash")}</td>
                  <td className="px-4 py-3 text-right no-underline">
                    {p.annule_le ? (
                      <span className="inline-block no-underline" style={{ textDecoration: "none" }}>
                        <Pill className="bg-black/5 text-ink-soft">{t("annule")}</Pill>
                        {p.annule_motif && <span className="mt-1 block text-xs">{p.annule_motif}</span>}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-3" style={{ textDecoration: "none" }}>
                        <Link
                          href={`/admin/reservations/${reservationId}/paiements/${p.id}/recu?langue=${langueRecu}`}
                          className="font-semibold text-brand hover:underline"
                        >
                          {t("voir_recu")}
                        </Link>
                        {profile?.role === "admin" && <AnnulerPaiementButton id={p.id} />}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      ) : (
        <p className="text-sm text-ink-soft">{t("vide")}</p>
      )}

      <NouveauPaiementForm reservationId={reservationId} resteAPayer={resume.reste} />
    </Card>
  );
}
