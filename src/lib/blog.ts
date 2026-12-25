import fs from "node:fs";
import path from "node:path";
import { BLOG_POSTS, BLOG_SLUGS, type BlogSlug } from "@/lib/blog-config";

export * from "@/lib/blog-config";

// Lecture des articles (serveur seulement, au build). Configuration et libellés, sans accès
// au disque, dans blog-config.ts (importable partout, pied de page compris).
type Locale = "es" | "en" | "fr";


export type Inline = { text: string; bold?: boolean; href?: string };
export type Block =
  | { type: "h2"; text: string }
  | { type: "p"; inlines: Inline[] }
  | { type: "ul"; items: Inline[][] }
  | { type: "img"; src: string; alt: string }
  | { type: "table"; head: string[]; rows: string[][] };

export type BlogPost = {
  slug: BlogSlug;
  locale: string;
  title: string;
  seoTitle: string;
  description: string;
  date: string;
  image: string;
  imageAlt: string;
  blocks: Block[];
};

function parseFrontmatter(raw: string): { meta: Record<string, string>; body: string } {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(raw);
  if (!m) throw new Error("Article de blogue sans en-tête");
  const meta: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i === -1) continue;
    let value = line.slice(i + 1).trim();
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    meta[line.slice(0, i).trim()] = value;
  }
  return { meta, body: m[2] };
}

// Gras (**…**) et liens ([texte](/chemin)), éventuellement imbriqués : **[texte](/x)**.
function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    if (m[1] !== undefined) {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(m[1]);
      out.push(link ? { text: link[1], href: link[2], bold: true } : { text: m[1], bold: true });
    } else {
      out.push({ text: m[2], href: m[3] });
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

function parseBody(body: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of body.trim().split(/\n\s*\n/)) {
    const lines = chunk.split("\n").map((l) => l.trim());
    const first = lines[0];
    const img = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(first);
    if (first.startsWith("## ")) blocks.push({ type: "h2", text: first.slice(3) });
    else if (img) blocks.push({ type: "img", alt: img[1], src: img[2] });
    else if (first.startsWith("- ")) blocks.push({ type: "ul", items: lines.map((l) => parseInline(l.slice(2))) });
    else if (first.startsWith("|")) {
      const cells = (l: string) => l.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      blocks.push({ type: "table", head: cells(first), rows: lines.slice(2).map(cells) });
    } else blocks.push({ type: "p", inlines: parseInline(lines.join(" ")) });
  }
  return blocks;
}

export function getBlogPost(locale: string, slug: BlogSlug): BlogPost {
  const post = BLOG_POSTS.find((p) => p.slug === slug)!;
  const file = path.join(process.cwd(), "content", "blog", locale, `${post.slugs[locale as Locale]}.md`);
  const { meta, body } = parseFrontmatter(fs.readFileSync(file, "utf8"));
  return {
    slug,
    locale,
    title: meta.title,
    seoTitle: meta.seoTitle,
    description: meta.description,
    date: meta.date,
    image: meta.image,
    imageAlt: meta.imageAlt,
    blocks: parseBody(body),
  };
}

export function getBlogPosts(locale: string): BlogPost[] {
  return BLOG_SLUGS.map((slug) => getBlogPost(locale, slug));
}
