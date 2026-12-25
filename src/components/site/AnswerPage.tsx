import type { ComponentProps, ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { ButtonLink, ExternalButtonLink } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { Breadcrumb } from "@/components/site/Breadcrumb";
import { BreadcrumbJsonLd } from "@/components/site/FleetPageJsonLd";
import { FaqAccordion } from "@/components/site/FaqAccordion";
import { whatsappContactUrl } from "@/lib/constants";

// Section de texte d'une page « réponse » : paragraphes, ou liste (numérotée si `ordered`),
// avec d'éventuels paragraphes après la liste. Contenu lu dans messages/*.json.
export type AnswerSection = {
  title: string;
  paragraphs?: string[];
  items?: string[];
  ordered?: boolean;
  after?: string[];
};

// Pages « réponse » (déc. 2026) : écrites pour répondre directement aux questions que les
// voyageurs posent aux moteurs de recherche et aux assistants IA (ChatGPT, Gemini). Chaque page
// ouvre sur une réponse en deux phrases, puis les faits, puis une FAQ balisée FAQPage. Elles ne
// reprennent que des faits publiés ailleurs sur le site ou validés par le client ; les prix sont
// lus dans la grille tarifaire en base, jamais écrits dans les textes.
export const ANSWER_PAGES = {
  auto: "/location-voiture-automatique-las-terrenas",
  mois: "/location-voiture-au-mois-las-terrenas",
  quad: "/guide-quad-las-terrenas",
  aeroport: "/aeroport-el-catey-las-terrenas",
  guide: "/guide-location-las-terrenas",
} as const;

export type AnswerPageKey = keyof typeof ANSWER_PAGES;

export async function AnswerPage({
  locale,
  pageKey,
  breadcrumb,
  eyebrow,
  h1,
  lead,
  children,
  sections,
  faqTitle,
  faq,
  primaryCta,
  whatsappLabel,
}: {
  locale: string;
  pageKey: AnswerPageKey;
  breadcrumb: string;
  eyebrow: string;
  h1: string;
  lead: string;
  // Bloc propre à la page (tableau de prix, faits essentiels), placé juste après la réponse.
  children?: ReactNode;
  sections: AnswerSection[];
  faqTitle: string;
  faq: { question: string; answer: string }[];
  primaryCta: { label: string; href: ComponentProps<typeof Link>["href"] };
  whatsappLabel: string;
}) {
  const [tUi, tRelated] = await Promise.all([
    getTranslations("fleetPages.ui"),
    getTranslations("related"),
  ]);
  const path = ANSWER_PAGES[pageKey];
  const related = (Object.keys(ANSWER_PAGES) as AnswerPageKey[]).filter((k) => k !== pageKey);

  return (
    <Container className="flex max-w-3xl flex-col gap-10 py-10 sm:py-14">
      <BreadcrumbJsonLd
        locale={locale}
        crumbs={[
          { name: tUi("home"), path: "" },
          { name: breadcrumb, path },
        ]}
      />
      <Breadcrumb crumbs={[{ name: tUi("home"), href: "/" }, { name: breadcrumb }]} />

      <div>
        <p className="text-xs font-black uppercase tracking-[0.2em] text-brand">{eyebrow}</p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">{h1}</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-soft">{lead}</p>
      </div>

      {children}

      {sections.map((section, i) => {
        const id = `${pageKey}-section-${i}`;
        const ListTag = section.ordered ? "ol" : "ul";
        return (
          <section key={section.title} aria-labelledby={id} className="flex flex-col gap-4">
            <h2 id={id} className="text-2xl font-bold text-ink sm:text-3xl">
              {section.title}
            </h2>
            {section.paragraphs?.map((p) => (
              <p key={p} className="text-lg leading-relaxed text-ink-soft">
                {p}
              </p>
            ))}
            {section.items && (
              <ListTag
                className={`flex flex-col gap-2 pl-5 text-lg text-ink-soft ${
                  section.ordered ? "list-decimal" : "list-disc"
                }`}
              >
                {section.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ListTag>
            )}
            {section.after?.map((p) => (
              <p key={p} className="text-lg leading-relaxed text-ink-soft">
                {p}
              </p>
            ))}
          </section>
        );
      })}

      <FaqAccordion title={faqTitle} items={faq} />

      <div className="flex flex-wrap items-center gap-3">
        <ButtonLink href={primaryCta.href}>{primaryCta.label}</ButtonLink>
        <ExternalButtonLink variant="whatsapp" href={whatsappContactUrl()} data-wa-location={pageKey}>
          {whatsappLabel}
        </ExternalButtonLink>
        <Link href="/conditions" className="text-sm font-semibold text-brand hover:underline">
          {tUi("see_conditions")} →
        </Link>
      </div>

      <nav aria-labelledby={`${pageKey}-related`} className="flex flex-col gap-2 border-t border-black/10 pt-6">
        <h2 id={`${pageKey}-related`} className="text-sm font-bold uppercase tracking-wider text-ink-soft">
          {tRelated("title")}
        </h2>
        <ul className="flex flex-col gap-1">
          {related.map((k) => (
            <li key={k}>
              <Link href={ANSWER_PAGES[k]} className="text-sm font-semibold text-brand hover:underline">
                {tRelated(k)} →
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </Container>
  );
}
