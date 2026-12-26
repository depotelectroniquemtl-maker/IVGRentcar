import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getAdminTranslator, getRecuTranslator } from "@/lib/admin-i18n";
import { isAdminLocale, type AdminLocale } from "@/lib/admin-locale";
import { PrintButton } from "@/components/admin/PrintButton";
import { secondaryLinkClass } from "@/components/admin/form-ui";
import { formatDate, joursLocation } from "@/lib/calendrier-dates";
import { montantAPayer } from "@/lib/prix-reservation";
import { formatMontant, resumePaiements } from "@/lib/paiements";
import { BUSINESS_ADDRESS, BUSINESS_EMAIL, BUSINESS_NAME, BUSINESS_RNC, PHONE_DISPLAY } from "@/lib/constants";

// Reçu imprimable d'un paiement (migration 0046), dans la langue choisie (celle du client par
// défaut). Rien n'est envoyé au client : l'équipe l'imprime ou l'enregistre en PDF et le
// transmet elle-même. Les totaux sont ceux connus au moment de ce paiement (paiements non
// annulés de numéro inférieur ou égal), calculés par resumePaiements.

export const metadata: Metadata = { title: "Recibo IVJ" };

export default async function RecuPaiementPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; paiementId: string }>;
  searchParams: Promise<{ langue?: string }>;
}) {
  const { id, paiementId } = await params;
  const { langue: langueDemandee } = await searchParams;
  const supabase = createClient();
  const tAdmin = await getAdminTranslator("admin.paiements");

  const { data: reservation } = await supabase
    .from("reservations")
    .select("id, numero, date_debut, date_fin, prix_total_usd, clients(nom, langue), vehicules(categories_vehicules(nom))")
    .eq("id", id)
    .single();
  if (!reservation) notFound();

  // Prix de l'assurance par jour (migration 0051), lu à part : absent tant que la migration
  // n'est pas appliquée. Montant à payer = location + assurance × jours.
  const { data: optionAssurance } = await supabase
    .from("reservations")
    .select("assurance_prix_jour_usd")
    .eq("id", id)
    .maybeSingle();
  const prixAPayer = montantAPayer(
    reservation.prix_total_usd,
    optionAssurance?.assurance_prix_jour_usd ?? null,
    joursLocation(reservation.date_debut, reservation.date_fin),
  );

  const { data: paiements } = await supabase
    .from("paiements")
    .select("id, numero, type, montant, devise, montant_usd, moyen, date_paiement, note, recu_par_nom, annule_le")
    .eq("reservation_id", id)
    .order("numero", { ascending: true });
  const paiement = paiements?.find((p) => p.id === paiementId);
  if (!paiement) notFound();

  const langueClient = reservation.clients?.langue;
  const langue: AdminLocale = isAdminLocale(langueDemandee)
    ? langueDemandee
    : isAdminLocale(langueClient)
      ? langueClient
      : "es";
  const t = getRecuTranslator(langue);

  const resume = resumePaiements(
    prixAPayer,
    (paiements ?? []).filter((p) => p.numero <= paiement.numero),
  );
  const usd = (x: number) => formatMontant(x, "usd", langue);
  const date = (iso: string) => formatDate(iso, langue, { day: "numeric", month: "long", year: "numeric" });

  const ligne = (label: string, valeur: string) => (
    <div className="flex justify-between gap-6 border-b border-black/10 py-2">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="text-right font-medium text-ink">{valeur}</dd>
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Link href={`/admin/reservations/${id}`} className={secondaryLinkClass}>
          {tAdmin("retour_reservation")}
        </Link>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-ink-soft">{tAdmin("langue_recu")}</span>
          {(["fr", "es", "en"] as const).map((l) => (
            <Link
              key={l}
              href={`?langue=${l}`}
              aria-current={l === langue ? "true" : undefined}
              className={`rounded px-2 py-1 font-semibold uppercase ${
                l === langue ? "bg-ink text-white" : "text-ink-soft hover:bg-black/5"
              }`}
            >
              {l}
            </Link>
          ))}
          <PrintButton>{tAdmin("imprimer")}</PrintButton>
        </div>
      </div>

      {paiement.annule_le && (
        <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          {t("annule")}
        </p>
      )}

      <article
        lang={langue}
        className="mx-auto w-full max-w-2xl rounded-lg border border-black/10 bg-white p-6 shadow-sm sm:p-10 print:max-w-none print:border-0 print:p-0 print:shadow-none"
      >
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink pb-4">
          <div>
            <div className="text-xl font-bold text-ink">{BUSINESS_NAME}</div>
            <div className="text-xs text-ink-soft">{BUSINESS_ADDRESS}</div>
            <div className="text-xs text-ink-soft">
              {PHONE_DISPLAY} · {BUSINESS_EMAIL}
            </div>
            <div className="text-xs text-ink-soft">RNC {BUSINESS_RNC}</div>
          </div>
          <div className="sm:text-right">
            <div className="text-lg font-bold uppercase tracking-wide text-ink">{t("titre")}</div>
            <div className="text-sm tabular-nums text-ink">n° {paiement.numero}</div>
            <div className="text-sm text-ink-soft">{date(paiement.date_paiement)}</div>
          </div>
        </header>

        <dl className="mt-6 text-sm">
          {ligne(t("client"), reservation.clients?.nom ?? "—")}
          {ligne(t("reservation"), `n° ${reservation.numero}`)}
          {ligne(t("vehicule"), reservation.vehicules?.categories_vehicules?.nom ?? "—")}
          {ligne(t("periode"), `${date(reservation.date_debut)} → ${date(reservation.date_fin)}`)}
        </dl>

        <div className="mt-6 rounded-md bg-black/[0.03] p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-ink-soft">{t(`type_${paiement.type}`)}</div>
          <div className="mt-1 text-3xl font-bold tabular-nums text-ink">
            {formatMontant(paiement.montant, paiement.devise, langue)}
          </div>
          {paiement.devise !== "usd" && (
            <div className="text-sm text-ink-soft">
              {t("equivalent", { montant: usd(Number(paiement.montant_usd)) })}
            </div>
          )}
          <div className="mt-2 text-sm text-ink">
            {t("moyen")} {t(`moyen_${paiement.moyen}`)}
          </div>
          {paiement.note && <div className="mt-1 text-sm text-ink-soft">{paiement.note}</div>}
        </div>

        <dl className="mt-6 text-sm">
          {prixAPayer !== null && ligne(t("prix_convenu"), usd(prixAPayer))}
          {ligne(t("encaisse"), usd(resume.encaisse))}
          {resume.reste !== null &&
            ligne(resume.reste < 0 ? t("trop_percu") : t("reste"), usd(Math.abs(resume.reste)))}
          {resume.cautionDetenue > 0 && ligne(t("caution_detenue"), usd(resume.cautionDetenue))}
        </dl>

        <footer className="mt-10 grid grid-cols-2 gap-8 text-sm">
          <div>
            <div className="text-ink-soft">{t("recu_par")}</div>
            <div className="mt-1 font-medium text-ink">{paiement.recu_par_nom ?? "—"}</div>
          </div>
          <div>
            <div className="border-b border-ink pb-8" />
            <div className="mt-1 text-ink-soft">{t("signature")}</div>
          </div>
        </footer>
        <p className="mt-8 text-center text-xs text-ink-soft">{t("mention")}</p>
      </article>
    </div>
  );
}
