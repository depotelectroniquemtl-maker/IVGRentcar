import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AnswerPage, ANSWER_PAGES, type AnswerSection } from "@/components/site/AnswerPage";
import { PriceTable } from "@/components/site/PriceTable";
import { getCatalogue } from "@/lib/data/catalogue";
import { categoriesDuType, fourchetteParJour } from "@/lib/answer-pages";
import type { AppLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";

const PATH = ANSWER_PAGES.auto;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const [t, catalogue] = await Promise.all([
    getTranslations({ locale, namespace: "seo.auto" }),
    getCatalogue(),
  ]);
  const prix = fourchetteParJour(catalogue, "voiture");
  return pageMetadata({
    locale: locale as AppLocale,
    path: PATH,
    title: t("title"),
    description: t("description", prix ?? { min: "", max: "" }),
  });
}

// « Peut-on louer une voiture automatique à Las Terrenas ? » Fait publié : toutes les voitures
// d'IVJ sont automatiques, à essence et climatisées (confirmé par le client, Changan comprise).
export default async function VoitureAutomatiquePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [t, catalogue] = await Promise.all([getTranslations("autoPage"), getCatalogue()]);
  const voitures = categoriesDuType(catalogue, "voiture");
  const prix = fourchetteParJour(catalogue, "voiture");
  if (!prix || voitures.length === 0) notFound();

  return (
    <AnswerPage
      locale={locale}
      pageKey="auto"
      breadcrumb={t("breadcrumb")}
      eyebrow={t("eyebrow")}
      h1={t("h1")}
      lead={t("lead", { count: voitures.length, ...prix })}
      sections={t.raw("sections") as AnswerSection[]}
      faqTitle={t("faq_title")}
      faq={t.raw("faq") as { question: string; answer: string }[]}
      primaryCta={{ label: t("cta_primary"), href: "/reservar" }}
      whatsappLabel={t("cta_whatsapp")}
    >
      <section aria-labelledby="auto-prix" className="flex flex-col gap-4">
        <h2 id="auto-prix" className="text-2xl font-bold text-ink sm:text-3xl">
          {t("prices_title")}
        </h2>
        <PriceTable categories={voitures} />
        <p className="text-sm text-ink-soft">{t("prices_note")}</p>
      </section>
    </AnswerPage>
  );
}
