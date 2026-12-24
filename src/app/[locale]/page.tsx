import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { Link } from "@/i18n/navigation";
import { ButtonLink } from "@/components/ui/Button";
import { FleetGrid } from "@/components/site/FleetGrid";
import { FleetHubLinks } from "@/components/site/FleetHubLinks";
import { WhySection } from "@/components/site/WhySection";
import { LasTerrenasBanner } from "@/components/site/LasTerrenasBanner";
import { GoogleReviews } from "@/components/site/GoogleReviews";
import { VideoSection } from "@/components/site/VideoSection";
import { getCatalogue } from "@/lib/data/catalogue";
import { getCurrentTemperature } from "@/lib/data/weather";
import type { AppLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "seo.home" });
  return pageMetadata({
    locale: locale as AppLocale,
    path: "",
    title: t("title"),
    description: t("description"),
  });
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [t, tPreview, tLasTerrenasTeaser, tVideo, tCta, catalogue, temperature] =
    await Promise.all([
      getTranslations("home.hero"),
      getTranslations("home.flotte_preview"),
      getTranslations("home.lasTerrenasTeaser"),
      getTranslations("home.video"),
      getTranslations("home.cta"),
      getCatalogue(),
      getCurrentTemperature(),
    ]);

  return (
    <>
      <section className="relative min-h-[600px] overflow-hidden bg-ink text-white sm:min-h-[650px] lg:min-h-[720px]">
        <Image
          src="/hero/hero-tropical-fleet.webp"
          alt={t("image_alt")}
          fill
          priority
          // object-bottom pur mangeait la mer sur les écrans très larges (la boîte
          // devient beaucoup plus large que le ratio 2:1 de la photo, donc tout le
          // rognage venait du haut). 68% garde un compromis : assez bas pour ne jamais
          // couper le véhicule, assez haut pour garder la mer visible derrière.
          className="object-cover object-[center_68%]"
        />
        {/* Photo réelle plus chargée que l'ancienne illustration : voile plus sombre sur
            téléphone, où le texte couvre toute la largeur de l'image. */}
        <div className="absolute inset-0 bg-black/45 bg-gradient-to-r from-black/70 via-black/30 to-black/5 sm:bg-black/10" />
        {/* Pas de <Container> ici volontairement : l'ancien site pousse le texte depuis le
            bord de l'écran (padding en vw, pas de colonne centrée), sinon le texte recule
            vers le centre sur les écrans larges au lieu de rester à gauche dans la zone
            sombre du dégradé. */}
        <div className="absolute inset-0 z-10 flex flex-col items-start justify-center gap-4 px-6 py-16 sm:px-10 md:px-[6vw]">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-white/80">
            {t("eyebrow")}
          </p>
          <h1 className="max-w-3xl text-5xl font-extrabold leading-[0.98] tracking-tight sm:text-6xl lg:text-7xl">
            {t("title")}
          </h1>
          <p className="max-w-xl text-lg text-white/90 sm:text-xl">{t("subtitle")}</p>
          <div className="mt-2 flex flex-wrap items-center gap-6">
            <ButtonLink
              href="/reservar"
              className="px-8 py-4 text-base sm:px-10 sm:py-5 sm:text-lg"
            >
              {t("cta_primary")} →
            </ButtonLink>
            <Link
              href="/flotte"
              className="border-b border-white/50 pb-1 font-bold text-white transition-colors hover:border-white"
            >
              {t("cta_flotte")} ↓
            </Link>
          </div>
          <GoogleReviews location="hero" className="mt-2" />
          <p className="mt-2 flex items-center gap-2 text-xs text-white/80">
            <span className="text-green-400">●</span> {t("reply")}
          </p>
        </div>
        {temperature !== null && (
          <div className="absolute bottom-6 right-6 z-10 hidden w-[150px] border border-white/40 bg-white/10 p-5 text-white backdrop-blur-md md:block">
            <span className="font-serif text-4xl">{temperature}°</span>
            <p className="mt-2 text-[11px] leading-relaxed tracking-wider">
              LAS TERRENAS
              <br />
              SAMANÁ · RD
            </p>
          </div>
        )}
      </section>

      <section className="py-16 sm:py-24">
        <Container className="flex flex-col gap-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              {tPreview("title")}
            </h2>
            <ButtonLink href="/flotte" variant="outline">
              {tPreview("see_all")}
            </ButtonLink>
          </div>
          <FleetGrid categories={catalogue} />
          <FleetHubLinks />
        </Container>
      </section>

      <WhySection />

      <LasTerrenasBanner />
      <Container className="flex justify-center py-8">
        <ButtonLink href="/las-terrenas">{tLasTerrenasTeaser("discover_more")}</ButtonLink>
      </Container>

      <section className="bg-black/[0.03] py-16 sm:py-24">
        <div className="flex flex-col gap-8 px-6 sm:px-10 md:px-[6vw]">
          <h2 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {tVideo("title")}
          </h2>
          <VideoSection />
        </div>
      </section>

      <section className="bg-brand py-20 text-white sm:py-28">
        <Container className="flex flex-col items-center gap-5 text-center">
          <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">{tCta("title")}</h2>
          <p className="max-w-xl text-lg text-white/90">{tCta("subtitle")}</p>
          <ButtonLink
            href="/reservar"
            variant="outline"
            className="border-white text-white hover:bg-white hover:text-brand"
          >
            {tCta("button")}
          </ButtonLink>
        </Container>
      </section>
    </>
  );
}
