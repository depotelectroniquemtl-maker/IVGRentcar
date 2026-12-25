import type { Metadata } from "next";
import Image from "next/image";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { Link } from "@/i18n/navigation";
import { Breadcrumb } from "@/components/site/Breadcrumb";
import { BreadcrumbJsonLd } from "@/components/site/FleetPageJsonLd";
import { blogPath, blogUi, getBlogPosts } from "@/lib/blog";
import type { AppLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const ui = blogUi(locale);
  return pageMetadata({
    locale: locale as AppLocale,
    path: "/blog",
    title: ui.seoTitle,
    description: ui.description,
  });
}

// Liste des articles du blogue Las Terrenas dans la langue de la page.
export default async function BlogIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ui = blogUi(locale);
  const posts = getBlogPosts(locale);

  return (
    <Container className="flex max-w-5xl flex-col gap-10 py-10 sm:py-14">
      <BreadcrumbJsonLd
        locale={locale}
        crumbs={[
          { name: ui.home, path: "" },
          { name: ui.nav, path: "/blog" },
        ]}
      />
      <Breadcrumb crumbs={[{ name: ui.home, href: "/" }, { name: ui.nav }]} />

      <div className="max-w-3xl">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-brand">{ui.eyebrow}</p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">{ui.title}</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-soft">{ui.lead}</p>
      </div>

      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post, i) => (
          <li key={post.slug}>
            <Link
              href={blogPath(post.slug)}
              className="group flex h-full flex-col overflow-hidden rounded-lg bg-white shadow-sm transition hover:shadow-md"
            >
              <Image
                src={post.image}
                alt={post.imageAlt}
                width={1600}
                height={900}
                priority={i === 0}
                sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw"
                className="aspect-[16/9] w-full object-cover"
              />
              <div className="flex flex-1 flex-col gap-2 p-5">
                <h2 className="text-lg font-extrabold leading-snug text-ink group-hover:text-brand">{post.title}</h2>
                <p className="text-sm leading-relaxed text-ink-soft">{post.description}</p>
                <span className="mt-auto pt-2 text-sm font-semibold text-brand">{ui.readMore} →</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  );
}
