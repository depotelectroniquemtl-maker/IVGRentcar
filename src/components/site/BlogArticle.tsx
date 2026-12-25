import Image from "next/image";
import { Container } from "@/components/ui/Container";
import { ButtonLink, ExternalButtonLink } from "@/components/ui/Button";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { Link } from "@/i18n/navigation";
import { Breadcrumb } from "@/components/site/Breadcrumb";
import { BlogContent } from "@/components/site/BlogContent";
import { BlogPostingJsonLd, BreadcrumbJsonLd } from "@/components/site/FleetPageJsonLd";
import { whatsappContactUrl } from "@/lib/constants";
import { BLOG_SLUGS, blogPath, blogUi, getBlogPost, type BlogSlug } from "@/lib/blog";

// Article de la section Las Terrenas (déc. 2026), affiché par las-terrenas/[lieu]/page.tsx.
// Textes dans content/blog, photos du drone du client dans public/blog.
export function BlogArticle({ locale, slug }: { locale: string; slug: BlogSlug }) {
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
          { name: "Las Terrenas", path: "/las-terrenas" },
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

      <Breadcrumb crumbs={[{ name: ui.home, href: "/" }, { name: "Las Terrenas", href: "/las-terrenas" }, { name: post.title }]} />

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
        <Link href="/las-terrenas" className="text-sm font-semibold text-brand hover:underline">
          {ui.back} →
        </Link>
      </nav>
    </Container>
  );
}
