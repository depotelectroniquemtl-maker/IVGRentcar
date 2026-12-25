import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AnswerPage, ANSWER_PAGES, type AnswerSection } from "@/components/site/AnswerPage";
import { getCatalogue } from "@/lib/data/catalogue";
import { fourchetteMois, formatMontant, lignesMois } from "@/lib/answer-pages";
import type { AppLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";

const PATH = ANSWER_PAGES.mois;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "seo.mois" });
  return pageMetadata({
    locale: locale as AppLocale,
    path: PATH,
    title: t("title"),
    description: t("description"),
  });
}

// Location au mois : le client n'a pas de forfait mensuel (25 déc. 2026). Le prix d'un mois est
// donc le tarif « 15 jours et + » × 30 jours, lu en base. Paiement, caution et entretien sur un
// mois : renvoi à WhatsApp, rien n'est promis de plus.
export default async function LocationMoisPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [t, tFlotte, catalogue] = await Promise.all([
    getTranslations("moisPage"),
    getTranslations("flotte"),
    getCatalogue(),
  ]);
  const lignes = lignesMois(catalogue);
  const voitures = fourchetteMois(catalogue, "voiture");
  const scooters = fourchetteMois(catalogue, "scooter");
  if (!voitures || lignes.length === 0) notFound();

  const usd = (n: number) => formatMontant(locale, n);
  const vehicleNames = tFlotte.raw("vehicle_names") as Record<string, string>;
  const faq = (t.raw("faq") as { question: string; answer: string }[]).map((item, i) =>
    i === 0
      ? { ...item, answer: t("faq.0.answer", { min: usd(voitures.min), max: usd(voitures.max) }) }
      : item,
  );
  const lead = scooters
    ? t("lead", { car: usd(voitures.min), scooter: usd(scooters.min) })
    : t("lead_no_scooter", { car: usd(voitures.min) });

  return (
    <AnswerPage
      locale={locale}
      pageKey="mois"
      breadcrumb={t("breadcrumb")}
      eyebrow={t("eyebrow")}
      h1={t("h1")}
      lead={lead}
      sections={t.raw("sections") as AnswerSection[]}
      faqTitle={t("faq_title")}
      faq={faq}
      primaryCta={{ label: t("cta_primary"), href: "/reservar" }}
      whatsappLabel={t("cta_whatsapp")}
    >
      <section aria-labelledby="mois-prix" className="flex flex-col gap-4">
        <h2 id="mois-prix" className="text-2xl font-bold text-ink sm:text-3xl">
          {t("prices_title")}
        </h2>
        <div className="overflow-x-auto rounded-lg border border-black/10">
          <table className="w-full min-w-[480px] border-collapse text-left">
            <thead>
              <tr className="bg-ink text-sm text-white">
                <th className="px-4 py-3 font-semibold">{t("table.vehicle")}</th>
                <th className="px-4 py-3 font-semibold">{t("table.daily")}</th>
                <th className="bg-purple-600 px-4 py-3 font-semibold">{t("table.total")}</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l, i) => (
                <tr key={l.categorie.id} className={i % 2 === 0 ? "bg-white" : "bg-black/[0.03]"}>
                  <td className="px-4 py-3 font-semibold text-ink">
                    {vehicleNames[l.categorie.nom] ?? l.categorie.nom}
                  </td>
                  <td className="px-4 py-3 text-ink-soft">US$ {usd(l.parJour)}</td>
                  <td className="px-4 py-3 font-semibold text-purple-700">US$ {usd(l.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-ink-soft">{t("prices_note")}</p>
      </section>
    </AnswerPage>
  );
}
