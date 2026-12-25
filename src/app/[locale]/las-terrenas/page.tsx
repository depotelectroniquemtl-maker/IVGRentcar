import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { ButtonLink } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { LasTerrenasBanner } from "@/components/site/LasTerrenasBanner";
import type { AppLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";
import { PLACE_SLUGS, placePath } from "@/lib/places";
import { blogPath, blogUi, getBlogPosts } from "@/lib/blog";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "seo.lasTerrenas" });
  return pageMetadata({
    locale: locale as AppLocale,
    path: "/las-terrenas",
    title: t("title"),
    description: t("description"),
  });
}

export default async function LasTerrenasPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [t, tPlaces] = await Promise.all([
    getTranslations("lasTerrenas"),
    getTranslations("placePages"),
  ]);

  const blogText = blogUi(locale);
  const posts = getBlogPosts(locale);

  return (
    <>
      <LasTerrenasBanner headingLevel="h1" />

      <Container className="flex flex-col gap-8 py-16 sm:py-24">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {t("places_title")}
          </h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {PLACE_SLUGS.map((slug) => (
              <li key={slug}>
                <Link
                  href={placePath(slug)}
                  className="flex items-center gap-3 rounded-lg bg-white p-4 shadow-sm hover:text-brand"
                >
                  <span className="h-2 w-2 shrink-0 rounded-full bg-brand" aria-hidden />
                  <span className="font-medium text-ink">{tPlaces(`pages.${slug}.name`)}</span>
                  <span className="ml-auto text-brand" aria-hidden>
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {blogText.lasTerrenasTitle}
          </h2>
          <ul className="mt-6 grid gap-6 sm:grid-cols-3">
            {posts.map((post) => (
              <li key={post.slug}>
                <Link
                  href={blogPath(post.slug)}
                  className="group flex h-full flex-col overflow-hidden rounded-lg bg-white shadow-sm hover:shadow-md"
                >
                  <Image
                    src={post.image}
                    alt={post.imageAlt}
                    width={1600}
                    height={900}
                    sizes="(min-width: 640px) 33vw, 100vw"
                    className="aspect-[16/9] w-full object-cover"
                  />
                  <span className="p-4 font-semibold text-ink group-hover:text-brand">{post.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <ButtonLink href="/flotte">{t("cta")}</ButtonLink>
          <ul className="mt-6 flex flex-col gap-2 text-base font-semibold sm:flex-row sm:gap-8">
            <li>
              <Link href="/flotte/voitures" className="text-ink underline underline-offset-4 hover:text-brand">
                {t("link_cars")} →
              </Link>
            </li>
            <li>
              <Link href="/flotte/quads" className="text-ink underline underline-offset-4 hover:text-brand">
                {t("link_quads")} →
              </Link>
            </li>
          </ul>
          <p className="mt-4 text-sm">
            <Link href="/aeroport-el-catey-las-terrenas" className="text-ink-soft underline hover:text-brand">
              {t("aeroport_link")}
            </Link>
          </p>
        </div>
      </Container>
    </>
  );
}
