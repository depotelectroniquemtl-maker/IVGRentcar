import type { Metadata } from "next";
import { routing, type AppLocale } from "@/i18n/routing";
import { BUSINESS_NAME, SITE_URL } from "@/lib/constants";
import { localizedHref } from "@/i18n/pathnames";

// Recadrage 1200x630 (ratio 1.91:1 recommandé par Facebook) de la photo du hero, en JPEG :
// Facebook/WhatsApp gèrent mal le WebP pour og:image. Image sociale par défaut de toutes
// les pages. Exportée : le layout racine (fallback statique) réutilise la même image.
export const OG_IMAGE = {
  url: `${SITE_URL}/og/og-image.jpg`,
  width: 1200,
  height: 630,
  type: "image/jpeg",
};

const OG_LOCALE: Record<AppLocale, string> = {
  es: "es_DO",
  en: "en_US",
  fr: "fr_FR",
};

// `path` est le chemin INTERNE sans préfixe de langue (ex: "", "/flotte") — chaque locale garde
// toujours son préfixe ("/es", "/en", "/fr"), y compris la langue par défaut. L'adresse de
// chaque langue passe par localizedHref (adresses espagnoles traduites, voir pathnames.ts).
export function absoluteUrl(locale: string, path: string): string {
  return `${SITE_URL}${localizedHref(locale, path)}`;
}

export function pageMetadata({
  locale,
  path,
  title,
  description,
  image,
}: {
  locale: AppLocale;
  path: string;
  title: string;
  description: string;
  // Image sociale propre à la page (ex. photo du véhicule) ; défaut : OG_IMAGE.
  image?: { url: string; width: number; height: number };
}): Metadata {
  const ogImage = image ? { ...image, alt: title } : { ...OG_IMAGE, alt: title };
  const url = absoluteUrl(locale, path);
  const languages = Object.fromEntries(routing.locales.map((l) => [l, absoluteUrl(l, path)]));

  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: { ...languages, "x-default": absoluteUrl(routing.defaultLocale, path) },
    },
    openGraph: {
      title,
      description,
      url,
      siteName: BUSINESS_NAME,
      locale: OG_LOCALE[locale],
      type: "website",
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage.url],
    },
  };
}
