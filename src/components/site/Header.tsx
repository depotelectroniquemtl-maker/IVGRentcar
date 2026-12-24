import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LocaleSwitcher } from "@/components/site/LocaleSwitcher";
import { ButtonLink, ExternalButtonLink } from "@/components/ui/Button";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { MobileMenu } from "@/components/site/MobileMenu";
import { whatsappFloatingUrl } from "@/lib/constants";

// Liens de la rubrique « Flotte et tarifs », partagés avec le menu mobile. Adresses
// internes : next-intl les traduit (ex. /flotte/quads -> /es/flota/cuatrimotos).
const FLEET_MENU = [
  { href: "/flotte/voitures", key: "cars" },
  { href: "/flotte/quads", key: "quads" },
  { href: "/flotte/scooters", key: "scooters" },
] as const;

// Rubriques principales (refonte « agence locale de confiance », lot 1, déc. 2026).
// « Notre agence » pointe vers la section agence de l'accueil (#why) en attendant le lot 2.
const MAIN_MENU = [
  { href: "/#why", key: "agency" },
  { href: "/guide-location-las-terrenas", key: "howToBook" },
  { href: "/las-terrenas", key: "lasTerrenas" },
  { href: "/faq", key: "faqShort" },
  { href: "/contact", key: "contact" },
] as const;

const NAV_LINK = "py-2 transition-colors hover:text-brand";

export function Header() {
  const t = useTranslations("site");

  return (
    <header className="sticky top-0 z-50 border-b-[3px] border-brand bg-white">
      <div className="flex h-16 items-center justify-between gap-2 px-4 min-[380px]:gap-4 sm:h-20 sm:px-6 lg:px-[3vw]">
        <Link href="/" className="shrink-0">
          <Image
            src="/logo.png"
            alt={t("name")}
            width={220}
            height={70}
            priority
            className="h-10 w-auto min-[380px]:h-11 sm:h-14"
          />
        </Link>

        <nav className="hidden items-center gap-5 whitespace-nowrap text-[15px] font-semibold text-ink xl:flex 2xl:gap-7">
          {/* Sous-menu en CSS seul (survol ou focus clavier) : aucun JavaScript, et le lien
              principal reste cliquable vers la page Flotte. */}
          <div className="group relative">
            <Link href="/flotte" className={`${NAV_LINK} inline-flex items-center gap-1`}>
              {t("nav.flotte")}
              <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor">
                <path d="M5.5 7.5 10 12l4.5-4.5" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" />
              </svg>
            </Link>
            <div className="invisible absolute -left-4 top-full z-50 pt-3 opacity-0 transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
              <ul className="w-60 rounded-xl border border-black/10 bg-white p-2 shadow-xl">
                {FLEET_MENU.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="block rounded-lg px-3 py-2.5 font-medium hover:bg-black/[0.04]">
                      {t(`nav.${item.key}`)}
                    </Link>
                  </li>
                ))}
                <li className="mt-1 border-t border-black/10 pt-1">
                  <Link href="/flotte" className="block rounded-lg px-3 py-2.5 text-brand hover:bg-black/[0.04]">
                    {t("nav.allFleet")}
                  </Link>
                </li>
              </ul>
            </div>
          </div>
          {MAIN_MENU.map((item) => (
            <Link key={item.href} href={item.href} className={NAV_LINK}>
              {t(`nav.${item.key}`)}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2 min-[380px]:gap-3">
          <LocaleSwitcher />
          {/* Même lien et même data-wa-location qu'avant (suivi GA4 inchangé) ; seule la
              couleur passe au vert WhatsApp. Icône seule sous 1600 px. */}
          <ExternalButtonLink
            href={whatsappFloatingUrl()}
            variant="whatsapp"
            aria-label="WhatsApp"
            data-wa-location="header"
            className="h-10 w-10 !min-h-0 px-0 min-[1600px]:h-11 min-[1600px]:w-auto min-[1600px]:px-4"
          >
            <WhatsAppIcon className="h-5 w-5" />
            <span className="hidden min-[1600px]:inline">WhatsApp</span>
          </ExternalButtonLink>
          <ButtonLink href="/reservar" className="hidden !min-h-0 h-11 whitespace-nowrap min-[1400px]:inline-flex">
            {t("nav.request")}
          </ButtonLink>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
