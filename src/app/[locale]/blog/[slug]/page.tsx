import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { ButtonLink, ExternalButtonLink } from "@/components/ui/Button";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { Link } from "@/i18n/navigation";
import { Breadcrumb } from "@/components/site/Breadcrumb";
import { BlogContent } from "@/components/site/BlogContent";
import { BlogPostingJsonLd, BreadcrumbJsonLd } from "@/components/site/FleetPageJsonLd";
import { SITE_URL, whatsappContactUrl } from "@/lib/constants";
import { BLOG_SLUGS, blogPath, blogUi, getBlogPost, isBlogSlug } from "@/lib/blog";
import { routing, type AppLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";

// Articles du blogue Las Terrenas (déc. 2026). Seuls les articles connus existent ; tout autre
// chemin répond 404. Textes validés par le client (content/blog), photos de son drone.
export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => BLOG_SLUGS.map((slug) => ({ locale, slug })));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isBlogSlug(slug)) return {};
  const post = getBlogPost(locale, slug);
  return pageMetadata({
    locale: locale as AppLocale,
    path: blogPath(slug),
    title: post.seoTitle,
    description: post.description,
    image: { url: `${SITE_URL}${post.image}`, width: 1600, height: 900 },
  });
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  if (!isBlogSlug(slug)) notFound();

  const ui = blogUi(locale);
  const post = getBlogPost(locale, slug);
  const path = blogPath(slug);
  const others = BLOG_SLUGS.filter((s) => s !== slug).map((s) => getBlogPost(locale, s));

  return (
    <Container className="flex max-w-3xl flex-col gap-8 py-10 sm:py-14">
      <BreadcrumbJsonLd
        locale={locale}
        crumbs={[
          { name: ui.home, path: "" },
          { name: ui.nav, path: "/blog" },
          { name: post.title, path },
        ]}
      />
      <BlogPostingJsonLd
        locale={locale}
        path={path}
        headline={post.title}
        description={post.description}
        image={post.image}
        datePublished={post.date}
      />

      <Breadcrumb crumbs={[{ name: ui.home, href: "/" }, { name: ui.nav, href: "/blog" }, { name: post.title }]} />

      <div>
        <p className="text-xs font-black uppercase tracking-[0.2em] text-brand">{ui.eyebrow}</p>
        <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-5xl">
          {post.title}
        </h1>
      </div>

      <Image
        src={post.image}
        alt={post.imageAlt}
        width={1600}
        height={900}
        priority
        sizes="(min-width: 800px) 768px, 100vw"
        className="h-auto w-full rounded-lg"
      />

      <BlogContent blocks={post.blocks} />

      <div className="flex flex-col gap-3 sm:flex-row">
        <ButtonLink href="/reservar" className="min-h-[44px] flex-1">
          {ui.book} →
        </ButtonLink>
        <ExternalButtonLink
          href={whatsappContactUrl()}
          variant="whatsapp"
          className="min-h-[44px] flex-1"
          data-wa-location="blog"
        >
          <WhatsAppIcon className="h-5 w-5" />
          WhatsApp
        </ExternalButtonLink>
      </div>

      <nav aria-labelledby="blog-related" className="flex flex-col gap-3 border-t border-black/10 pt-6">
        <h2 id="blog-related" className="text-2xl font-extrabold tracking-tight text-ink">
          {ui.readNext}
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {others.map((o) => (
            <li key={o.slug}>
              <Link
                href={blogPath(o.slug)}
                className="group flex h-full flex-col overflow-hidden rounded-lg bg-white shadow-sm hover:shadow-md"
              >
                <Image
                  src={o.image}
                  alt={o.imageAlt}
                  width={1600}
                  height={900}
                  sizes="(min-width: 640px) 360px, 100vw"
                  className="aspect-[16/9] w-full object-cover"
                />
                <span className="p-4 font-semibold text-ink group-hover:text-brand">{o.title}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/blog" className="text-sm font-semibold text-brand hover:underline">
          {ui.back} →
        </Link>
      </nav>
    </Container>
  );
}
