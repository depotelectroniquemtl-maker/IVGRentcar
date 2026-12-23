import { createElement, type ComponentProps } from "react";
import { useLocale } from "next-intl";
import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";
import { localizePath } from "./pathnames";

// Navigation SANS la table `pathnames` de next-intl (qui imposerait des href typés partout) :
// les liens s'écrivent avec le chemin interne ("/flotte/quads") et `Link` le traduit vers
// l'adresse de la langue (/es/flota/cuatrimotos) avec localizePath. Le middleware, lui,
// utilise la table complète (routing.pathnames) pour réécrire et rediriger.
const navigation = createNavigation({
  locales: routing.locales,
  defaultLocale: routing.defaultLocale,
  localePrefix: "always",
});

export const { redirect, usePathname, useRouter, getPathname } = navigation;

const BaseLink = navigation.Link;
type LinkProps = ComponentProps<typeof BaseLink>;

export function Link({ href, locale, ...rest }: LinkProps) {
  const current = useLocale();
  const localized = typeof href === "string" ? localizePath(locale ?? current, href) : href;
  return createElement(BaseLink, { ...rest, locale, href: localized });
}
