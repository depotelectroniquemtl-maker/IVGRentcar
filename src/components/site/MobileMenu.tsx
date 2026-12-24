"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

// Mêmes rubriques que le menu ordinateur (Header.tsx). Copiées ici et non importées :
// Header est un composant serveur, ce fichier est un composant client.
const FLEET_LINKS = [
  { href: "/flotte/voitures", key: "cars" },
  { href: "/flotte/quads", key: "quads" },
  { href: "/flotte/scooters", key: "scooters" },
  { href: "/flotte", key: "allFleet" },
] as const;

const MAIN_LINKS = [
  { href: "/#why", key: "agency" },
  { href: "/guide-location-las-terrenas", key: "howToBook" },
  { href: "/las-terrenas", key: "lasTerrenas" },
  { href: "/faq", key: "faq" },
  { href: "/contact", key: "contact" },
] as const;

const ROW =
  "flex min-h-[48px] items-center justify-between border-b border-black/10 px-1 text-[17px] font-semibold text-ink";

export function MobileMenu() {
  const t = useTranslations("site");
  const [open, setOpen] = useState(false);

  // Empêche la page de défiler derrière le menu ouvert ; Échap le ferme.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div className="xl:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? t("nav.close") : t("nav.open")}
        aria-expanded={open}
        aria-controls="menu-mobile"
        className="flex h-11 w-11 items-center justify-center rounded-lg text-ink hover:bg-black/5"
      >
        {open ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-6 w-6">
            <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-6 w-6">
            <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        )}
      </button>

      {open && (
        <nav
          id="menu-mobile"
          className="fixed inset-x-0 bottom-0 top-[67px] z-40 overflow-y-auto bg-white px-5 pb-10 pt-5 sm:top-[83px]"
        >
          <p className="mb-1 text-xs font-semibold text-ink-soft">{t("nav.vehicles")}</p>
          <ul className="mb-6">
            {FLEET_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} onClick={close} className={ROW}>
                  {t(`nav.${link.key}`)}
                  <span aria-hidden="true" className="text-brand">→</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mb-1 text-xs font-semibold text-ink-soft">{t("name")}</p>
          <ul className="mb-8">
            {MAIN_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} onClick={close} className={ROW}>
                  {t(`nav.${link.key}`)}
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href="/reservar"
            onClick={close}
            className="flex min-h-[48px] w-full items-center justify-center rounded-lg bg-brand px-5 text-base font-semibold text-white hover:bg-brand-dark"
          >
            {t("nav.request")}
          </Link>
        </nav>
      )}
    </div>
  );
}
