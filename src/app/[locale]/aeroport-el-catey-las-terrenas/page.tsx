import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AnswerPage, ANSWER_PAGES, type AnswerSection } from "@/components/site/AnswerPage";
import type { AppLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";

const PATH = ANSWER_PAGES.aeroport;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "seo.aeroport" });
  return pageMetadata({
    locale: locale as AppLocale,
    path: PATH,
    title: t("title"),
    description: t("description"),
  });
}

// Arrivée par l'aéroport de Samaná El Catey. Toujours pas de comptoir à l'aéroport, mais depuis le
// 25 déc. 2026 (réponse du client) : remise du véhicule à l'aéroport et transfert possibles, y
// compris en dehors des horaires, MOYENNANT DES FRAIS dont le montant n'est pas publié
// (« confirmés à la réservation »). Ne pas afficher de prix sans accord du client.
export default async function AeroportPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("aeroport");

  return (
    <AnswerPage
      locale={locale}
      pageKey="aeroport"
      breadcrumb={t("breadcrumb")}
      eyebrow={t("eyebrow")}
      h1={t("h1")}
      lead={t("lead")}
      sections={t.raw("sections") as AnswerSection[]}
      faqTitle={t("faq_title")}
      faq={t.raw("faq") as { question: string; answer: string }[]}
      primaryCta={{ label: t("cta_primary"), href: "/reservar" }}
      whatsappLabel={t("cta_whatsapp")}
    />
  );
}
