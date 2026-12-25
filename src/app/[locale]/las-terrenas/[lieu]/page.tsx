import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { ButtonLink, ExternalButtonLink } from "@/components/ui/Button";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { Link } from "@/i18n/navigation";
import { Breadcrumb } from "@/components/site/Breadcrumb";
import { BreadcrumbJsonLd, PlaceJsonLd } from "@/components/site/FleetPageJsonLd";
import { SITE_URL, whatsappContactUrl } from "@/lib/constants";
import { PLACES, PLACE_SLUGS, isPlaceSlug, placePath } from "@/lib/places";
import { routing, type AppLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";
import { BlogArticle } from "@/components/site/BlogArticle";
import { BLOG_SLUGS, blogPath, getBlogPost, isBlogSlug } from "@/lib/blog";

// Articles « Lieux à découvrir » (déc. 2026). Seuls les lieux connus existent ; tout autre
// chemin répond 404. Textes validés par le client ; aucune date, aucun prix, aucun conseil
// routier 4x4 (renvoi vers WhatsApp).
export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => [...PLACE_SLUGS, ...BLOG_SLUGS].map((lieu) => ({ locale, lieu })));
}

type Section = {
  h: string;
  p?: string[];
  list?: string[];
  photo?: { src: string; width: number; height: number; alt: string };
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; lieu: string }>;
}): Promise<Metadata> {
  const { locale, lieu } = await params;
  if (isBlogSlug(lieu)) {
    const post = getBlogPost(locale, lieu);
    return pageMetadata({
      locale: locale as AppLocale,
      path: blogPath(lieu),
      title: post.seoTitle,
      description: post.description,
      image: { url: `${SITE_URL}${post.image}`, width: 1600, height: 900 },
    });
  }
  if (!isPlaceSlug(lieu)) return {};
  const t = await getTranslations({ locale, namespace: "placePages" });
  const photo = PLACES[lieu].photo;
  return pageMetadata({
    locale: locale as AppLocale,
    path: placePath(lieu),
    title: t(`pages.${lieu}.seo_title`),
    description: t(`pages.${lieu}.seo_description`),
    image: photo ? { url: `${SITE_URL}${photo.src}`, width: photo.width, height: photo.height } : undefined,
  });
}

export default async function PlacePage({
  params,
}: {
  params: Promise<{ locale: string; lieu: string }>;
}) {
  const { locale, lieu } = await params;
  setRequestLocale(locale);
  if (isBlogSlug(lieu)) return <BlogArticle locale={locale} slug={lieu} />;
  if (!isPlaceSlug(lieu)) notFound();

  const t = await getTranslations("placePages");
  const place = PLACES[lieu];
  const photo = place.photo;
  const name = t(`pages.${lieu}.name`);
  const path = placePath(lieu);
  const sections = t.raw(`pages.${lieu}.sections`) as Section[];
  const others = PLACE_SLUGS.filter((slug) => slug !== lieu);

  return (
    <Container className="flex max-w-3xl flex-col gap-8 py-10 sm:py-14">
      <BreadcrumbJsonLd
        locale={locale}
        crumbs={[
          { name: t("ui.home"), path: "" },
          { name: t("ui.las_terrenas"), path: "/las-terrenas" },
          { name, path },
        ]}
      />
      <PlaceJsonLd
        locale={locale}
        path={path}
        type={place.schemaType}
        name={name}
        description={t(`pages.${lieu}.seo_description`)}
        image={photo?.src ?? null}
      />

      <Breadcrumb
        crumbs={[
          { name: t("ui.home"), href: "/" },
          { name: t("ui.las_terrenas"), href: "/las-terrenas" },
          { name },
        ]}
      />

      <div>
        <p className="text-xs font-black uppercase tracking-[0.2em] text-brand">{t("ui.eyebrow")}</p>
        <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-5xl">
          {t(`pages.${lieu}.h1`)}
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-ink-soft">{t(`pages.${lieu}.intro`)}</p>
      </div>

      {photo && (
        <figure className="flex flex-col gap-2">
          <div
            className="relative w-full overflow-hidden rounded-lg bg-black/5"
            style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
          >
            <Image
              src={photo.src}
              alt={t(`pages.${lieu}.photo_alt`)}
              fill
              priority
              sizes="(min-width: 800px) 768px, 100vw"
              className="object-cover"
            />
          </div>
          {photo.credit && (
            <figcaption className="text-xs text-ink-soft">
              <a href={photo.credit.sourceUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                {t("ui.photo_credit", { author: photo.credit.author, license: photo.credit.license })}
              </a>
            </figcaption>
          )}
        </figure>
      )}

      {sections.map((section) => (
        <section key={section.h} className="flex flex-col gap-3">
          <h2 className="text-2xl font-extrabold tracking-tight text-ink">{section.h}</h2>
          {section.p?.map((paragraph) => (
            <p key={paragraph} className="text-lg leading-relaxed text-ink-soft">
              {paragraph}
            </p>
          ))}
          {section.photo && (
            <Image
              src={section.photo.src}
              alt={section.photo.alt}
              width={section.photo.width}
              height={section.photo.height}
              sizes="(min-width: 800px) 768px, 100vw"
              className="mt-2 h-auto w-full rounded-lg"
            />
          )}
          {section.list && (
            <ul className="flex flex-col gap-1.5 text-lg text-ink-soft">
              {section.list.map((item) => (
                <li key={item} className="flex gap-2">
                  <span aria-hidden="true" className="text-brand">
                    ✓
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      <aside
        aria-labelledby="place-rent"
        className="flex flex-col gap-4 rounded-lg border-l-4 border-brand bg-white p-6 shadow-sm"
      >
        <h2 id="place-rent" className="text-xl font-extrabold text-ink">
          {t("ui.rent_title")}
        </h2>
        <p className="text-ink-soft">{t(place.quads ? "ui.rent_text_quads" : "ui.rent_text_cars")}</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/reservar" className="min-h-[44px] flex-1">
            {t("ui.reserve")} →
          </ButtonLink>
          <ExternalButtonLink
            href={whatsappContactUrl(t("ui.whatsapp_message", { place: name }))}
            variant="whatsapp"
            className="min-h-[44px] flex-1"
            data-wa-location="lieu"
          >
            <WhatsAppIcon className="h-5 w-5" />
            {t("ui.whatsapp")}
          </ExternalButtonLink>
        </div>
        <ul className="flex flex-col gap-2 text-base font-semibold sm:flex-row sm:gap-8">
          <li>
            <Link href="/flotte/voitures" className="text-ink underline underline-offset-4 hover:text-brand">
              {t("ui.link_cars")} →
            </Link>
          </li>
          {place.quads && (
            <li>
              <Link href="/flotte/quads" className="text-ink underline underline-offset-4 hover:text-brand">
                {t("ui.link_quads")} →
              </Link>
            </li>
          )}
        </ul>
      </aside>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-extrabold tracking-tight text-ink">{t("ui.others_title")}</h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {others.map((slug) => (
            <li key={slug}>
              <Link
                href={placePath(slug)}
                className="flex h-full items-center gap-3 rounded-lg bg-white p-4 font-medium text-ink shadow-sm hover:text-brand"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-brand" aria-hidden />
                {t(`pages.${slug}.name`)}
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/las-terrenas" className="text-sm font-semibold text-brand hover:underline">
          {t("ui.back")} →
        </Link>
      </section>
    </Container>
  );
}
