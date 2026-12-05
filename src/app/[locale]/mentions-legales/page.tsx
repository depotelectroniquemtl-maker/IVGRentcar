import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LegalPage } from "@/components/site/LegalPage";
import type { LegalContent } from "@/lib/legal";
import type { AppLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "seo.mentions" });
  return pageMetadata({
    locale: locale as AppLocale,
    path: "/mentions-legales",
    title: t("title"),
    description: t("description"),
  });
}

export default async function MentionsLegalesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("legal");
  const tContact = await getTranslations("contact");
  const mentions = t.raw("mentions") as LegalContent;
  // « Qui sommes-nous ? » : même texte que la page Contact (une seule source, namespace
  // « contact »), placé avant la section Éditeur.
  const content: LegalContent = {
    ...mentions,
    sections: [
      { heading: tContact("about_title"), paragraphs: [tContact("about_text")] },
      ...mentions.sections,
    ],
  };

  return <LegalPage content={content} updated={t("updated")} />;
}
