import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { ButtonLink, ExternalButtonLink } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { Breadcrumb } from "@/components/site/Breadcrumb";
import { BreadcrumbJsonLd } from "@/components/site/FleetPageJsonLd";
import { PriceTable } from "@/components/site/PriceTable";
import { getCatalogue } from "@/lib/data/catalogue";
import type { AppLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";
import { whatsappContactUrl } from "@/lib/constants";
import type { CategorieAvecTarifs, TypeVehicule } from "@/lib/types";

const PATH = "/guide-location-las-terrenas";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "seo.guide" });
  return pageMetadata({
    locale: locale as AppLocale,
    path: PATH,
    title: t("title"),
    description: t("description"),
  });
}

// Fourchette de prix par jour d'un type de véhicule, lue dans la grille tarifaire en base :
// le plus bas des paliers (souvent 15 jours et +) et le plus haut (souvent 1 à 3 jours). Les
// chiffres suivent donc toujours les tarifs réels, sans montant écrit en dur dans les textes.
function fourchette(catalogue: CategorieAvecTarifs[], type: TypeVehicule) {
  const prix = catalogue
    .filter((c) => c.type === type)
    .flatMap((c) => Object.values(c.tarifs))
    .filter((v): v is number => v !== null);
  if (prix.length === 0) return null;
  return { min: Math.min(...prix), max: Math.max(...prix) };
}

// Guide pratique écrit pour répondre aux questions que les voyageurs posent aux moteurs de
// recherche et aux assistants IA (prix, 4x4, permis). Il ne reprend QUE des faits déjà publiés
// ailleurs sur le site (FAQ, conditions, fiches) : aucun fait nouveau sur l'entreprise, aucun
// conseil routier ni règle de circulation qui n'ait été validé par le client.
export default async function GuidePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [t, tUi, catalogue] = await Promise.all([
    getTranslations("guide"),
    getTranslations("fleetPages.ui"),
    getCatalogue(),
  ]);

  const voitures = fourchette(catalogue, "voiture");
  const quads = fourchette(catalogue, "quad");
  const scooters = fourchette(catalogue, "scooter");

  const inclus = t.raw("prix.inclus") as string[];
  const documents = t.raw("permis.points") as string[];
  const quatreQuatre = t.raw("quatre_quatre.paragraphs") as string[];
  const retrait = t.raw("retrait.paragraphs") as string[];

  return (
    <Container className="flex max-w-3xl flex-col gap-10 py-10 sm:py-14">
      <BreadcrumbJsonLd
        locale={locale}
        crumbs={[
          { name: tUi("home"), path: "" },
          { name: t("breadcrumb"), path: PATH },
        ]}
      />
      <Breadcrumb crumbs={[{ name: tUi("home"), href: "/" }, { name: t("breadcrumb") }]} />

      <div>
        <p className="text-xs font-black uppercase tracking-[0.2em] text-brand">{t("eyebrow")}</p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
          {t("h1")}
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-soft">{t("intro")}</p>
      </div>

      <section aria-labelledby="guide-prix" className="flex flex-col gap-4">
        <h2 id="guide-prix" className="text-2xl font-bold text-ink sm:text-3xl">
          {t("prix.title")}
        </h2>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-lg text-ink-soft">
          {voitures && <li>{t("prix.voitures", voitures)}</li>}
          {quads && <li>{t("prix.quads", quads)}</li>}
          {scooters && <li>{t("prix.scooters", scooters)}</li>}
        </ul>
        <p className="text-lg text-ink-soft">{t("prix.paliers")}</p>
        <PriceTable categories={catalogue} />
        <h3 className="mt-2 text-xl font-bold text-ink">{t("prix.inclus_title")}</h3>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-lg text-ink-soft">
          {inclus.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="guide-4x4" className="flex flex-col gap-4">
        <h2 id="guide-4x4" className="text-2xl font-bold text-ink sm:text-3xl">
          {t("quatre_quatre.title")}
        </h2>
        {quatreQuatre.map((p) => (
          <p key={p} className="text-lg leading-relaxed text-ink-soft">
            {p}
          </p>
        ))}
        <Link
          href="/flotte/hyundai-tucson-4x4"
          className="text-sm font-semibold text-brand hover:underline"
        >
          {t("quatre_quatre.link")} →
        </Link>
      </section>

      <section aria-labelledby="guide-permis" className="flex flex-col gap-4">
        <h2 id="guide-permis" className="text-2xl font-bold text-ink sm:text-3xl">
          {t("permis.title")}
        </h2>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-lg text-ink-soft">
          {documents.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="guide-retrait" className="flex flex-col gap-4">
        <h2 id="guide-retrait" className="text-2xl font-bold text-ink sm:text-3xl">
          {t("retrait.title")}
        </h2>
        {retrait.map((p) => (
          <p key={p} className="text-lg leading-relaxed text-ink-soft">
            {p}
          </p>
        ))}
        <Link
          href="/aeroport-el-catey-las-terrenas"
          className="text-sm font-semibold text-brand hover:underline"
        >
          {t("retrait.link")} →
        </Link>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <ButtonLink href="/reservar">{t("cta_reserver")}</ButtonLink>
        <ExternalButtonLink variant="whatsapp" href={whatsappContactUrl()} data-wa-location="guide">
          {t("cta_whatsapp")}
        </ExternalButtonLink>
        <Link href="/conditions" className="text-sm font-semibold text-brand hover:underline">
          {tUi("see_conditions")} →
        </Link>
        <Link href="/faq" className="text-sm font-semibold text-brand hover:underline">
          {t("faq_link")} →
        </Link>
      </div>
    </Container>
  );
}
