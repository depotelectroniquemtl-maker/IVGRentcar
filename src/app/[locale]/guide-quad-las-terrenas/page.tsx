import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AnswerPage, ANSWER_PAGES, type AnswerSection } from "@/components/site/AnswerPage";
import { getCatalogue } from "@/lib/data/catalogue";
import { categoryForSlug } from "@/lib/fleet-pages";
import type { AppLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";

const PATH = ANSWER_PAGES.quad;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "seo.quad" });
  return pageMetadata({
    locale: locale as AppLocale,
    path: PATH,
    title: t("title"),
    description: t("description"),
  });
}

// Guide du quad : âge (16 ans, seule exigence du client, sans permis : 25 déc. 2026), caution,
// casque, où rouler (alentours de Las Terrenas, El Limón validé le 24 déc. 2026). Aucune règle
// de circulation dominicaine n'y est affirmée. Prix lus en base (catégorie « quad-300cc »).
export default async function GuideQuadPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [t, catalogue] = await Promise.all([getTranslations("quadPage"), getCatalogue()]);
  const quad = categoryForSlug("quad-300cc", catalogue);
  const t1 = quad?.tarifs["1_3_jours"];
  const t2 = quad?.tarifs["4_plus_jours"];
  const t3 = quad?.tarifs["15_plus_jours"];
  if (t1 == null || t2 == null || t3 == null) notFound();

  const facts = [
    ...(t.raw("facts") as { label: string; value: string }[]),
    { label: t("price_label"), value: t("price_value", { t1, t2, t3 }) },
  ];

  return (
    <AnswerPage
      locale={locale}
      pageKey="quad"
      breadcrumb={t("breadcrumb")}
      eyebrow={t("eyebrow")}
      h1={t("h1")}
      lead={t("lead", { min: Math.min(t1, t2, t3), max: Math.max(t1, t2, t3) })}
      sections={t.raw("sections") as AnswerSection[]}
      faqTitle={t("faq_title")}
      faq={t.raw("faq") as { question: string; answer: string }[]}
      primaryCta={{ label: t("cta_primary"), href: "/flotte/quad-300cc" }}
      whatsappLabel={t("cta_whatsapp")}
    >
      <section aria-labelledby="quad-essentiel" className="flex flex-col gap-4">
        <h2 id="quad-essentiel" className="text-2xl font-bold text-ink sm:text-3xl">
          {t("facts_title")}
        </h2>
        <dl className="divide-y divide-black/10 rounded-lg border border-black/10 bg-white">
          {facts.map((f) => (
            <div key={f.label} className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[14rem_1fr]">
              <dt className="font-semibold text-ink">{f.label}</dt>
              <dd className="text-ink-soft">{f.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </AnswerPage>
  );
}
