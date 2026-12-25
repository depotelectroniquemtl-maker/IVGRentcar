"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import type { CountryCode } from "libphonenumber-js/min";
import { createClient } from "@/lib/supabase/client";
import { trackEvent } from "@/lib/analytics";
import { ExternalButtonLink } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { BUSINESS_EMAIL, whatsappContactUrl } from "@/lib/constants";
import { AvailabilityCalendar } from "@/components/site/AvailabilityCalendar";
import { PhoneField } from "@/components/site/PhoneField";
import { defaultCountryForLocale, normalizePhone } from "@/lib/phone";
import { FLEET_IMAGES } from "@/lib/fleet-images";
import type { CategorieAvecTarifs } from "@/lib/types";

type Disponibilidad = "idle" | "checking" | "available" | "unavailable" | "error";
type EstadoEnvio = "idle" | "submitting" | "success" | "error";

// Jours du calendrier sans départ ou sans retour possible (jours_complets_categorie).
type JoursComplets = { sansDepart: string[]; sansRetour: string[] };
const JOURS_COMPLETS_VIDES: JoursComplets = { sansDepart: [], sansRetour: [] };

// Fenêtre du calendrier interrogée en une fois (la fonction accepte 400 jours au plus).
const FENETRE_CALENDRIER_JOURS = 366;

function jourIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

type SugerenciaLugar = { label: string };
type PhotonFeature = {
  properties: {
    name?: string;
    street?: string;
    city?: string;
    state?: string;
    country?: string;
  };
};
type PhotonResponse = { features: PhotonFeature[] };

// Coordonnées de Las Terrenas — biaise les résultats Photon vers la zone plutôt que de
// renvoyer des correspondances mondiales pour une simple requête numérique/courte.
const LAS_TERRENAS_LAT = 19.296;
const LAS_TERRENAS_LON = -69.542;

const inputClass =
  "w-full rounded border border-black/20 px-3 py-2 focus:border-brand focus:outline-none";
const labelClass = "mb-1 block font-medium text-ink";

// categories = null : la base n'a pas répondu au chargement de la page.
export function ReservarForm({ categories: categoriesProp }: { categories: CategorieAvecTarifs[] | null }) {
  const categories = categoriesProp ?? [];
  const t = useTranslations("reservar");
  const tFlotte = useTranslations("flotte");
  // Libellé affiché seulement : la valeur envoyée reste l'identifiant de la catégorie.
  const vehicleNames = tFlotte.raw("vehicle_names") as Record<string, string>;
  const locale = useLocale();

  const [nom, setNom] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [paysTel, setPaysTel] = useState<CountryCode>(() => defaultCountryForLocale(locale));
  const [errorTel, setErrorTel] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [categorieId, setCategorieId] = useState("");
  const [lieu, setLieu] = useState("");
  const [notes, setNotes] = useState("");
  // Anti-robot sans service tiers : champ piège invisible (un humain ne le voit ni ne le remplit)
  // et durée de remplissage envoyée au serveur, qui refuse un envoi trop rapide.
  const [champPiege, setChampPiege] = useState("");
  const debutRemplissage = useRef(Date.now());

  // Le client choisit une catégorie et une quantité, jamais une unité : le staff attribue les
  // unités en convertissant la demande. quantiteMax = nombre d'unités actives de la catégorie
  // (taille du parc), jamais le nombre d'unités libres.
  const [quantite, setQuantite] = useState(1);
  const [quantiteMax, setQuantiteMax] = useState<number | null>(null);

  const [joursComplets, setJoursComplets] = useState<JoursComplets>(JOURS_COMPLETS_VIDES);
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");
  // Horaire fixe imposé par IVJ pour toutes les prises en charge et retours (logistique
  // du staff) — pas un choix laissé au client, donc une simple constante plutôt qu'un
  // champ modifiable.
  const horaInicio = "10:00";
  const horaFin = "10:00";

  const [lieuSugerencias, setLieuSugerencias] = useState<SugerenciaLugar[]>([]);
  const [lieuSugerenciasVisibles, setLieuSugerenciasVisibles] = useState(false);

  const [disponibilidad, setDisponibilidad] = useState<Disponibilidad>("idle");
  const [precioEstimado, setPrecioEstimado] = useState<number | null>(null);
  const [estadoEnvio, setEstadoEnvio] = useState<EstadoEnvio>("idle");
  // Une lecture en direct (véhicules, périodes, prix) a échoué : on le dit au visiteur au lieu
  // d'afficher « aucun véhicule » ou un prix manquant sans explication.
  const [erreurService, setErreurService] = useState(false);

  const categoriaActual = categories.find((c) => c.id === categorieId);

  // Changement de catégorie : on repart de zéro et on lit la quantité maximale proposée.
  useEffect(() => {
    setQuantite(1);
    setQuantiteMax(null);
    setDateDebut("");
    setDateFin("");
    setDisponibilidad("idle");
    setErreurService(false);

    if (!categorieId) return;

    let cancelado = false;
    createClient()
      .rpc("quantite_max_categorie", { p_categorie_id: categorieId })
      .then(({ data, error }) => {
        if (cancelado) return;
        if (error) setErreurService(true);
        setQuantiteMax(typeof data === "number" ? data : 0);
      });

    return () => {
      cancelado = true;
    };
  }, [categorieId]);

  // Calendrier : jours où la catégorie n'a pas assez d'unités pour partir ou rentrer à
  // l'heure fixe, pour la quantité choisie. Oui / non par jour, rien d'autre.
  useEffect(() => {
    setJoursComplets(JOURS_COMPLETS_VIDES);
    if (!categorieId) return;

    const du = new Date();
    const au = new Date();
    au.setDate(au.getDate() + FENETRE_CALENDRIER_JOURS);

    let cancelado = false;
    createClient()
      .rpc("jours_complets_categorie", {
        p_categorie_id: categorieId,
        p_quantite: quantite,
        p_du: jourIso(du),
        p_au: jourIso(au),
        p_heure: horaInicio,
      })
      .then(({ data, error }) => {
        if (cancelado) return;
        // Calendrier indicatif : en cas d'échec, rien n'est grisé et la vérification de la
        // période (ci-dessous) reste la référence.
        if (error || !data) return;
        setJoursComplets({
          sansDepart: data.filter((j) => !j.depart).map((j) => j.jour),
          sansRetour: data.filter((j) => !j.retour).map((j) => j.jour),
        });
      });

    return () => {
      cancelado = true;
    };
  }, [categorieId, quantite]);

  // Vérification en direct : au moins `quantite` unités actives de la catégorie libres sur
  // toute la période (réservations, blocages, état). Réponse oui / non uniquement.
  useEffect(() => {
    if (!categorieId || !dateDebut || !dateFin) {
      setDisponibilidad("idle");
      return;
    }

    let cancelado = false;
    setDisponibilidad("checking");

    createClient()
      .rpc("categorie_disponible", {
        p_categorie_id: categorieId,
        p_date_debut: dateDebut,
        p_date_fin: dateFin,
        p_heure_debut: horaInicio,
        p_heure_fin: horaFin,
        p_quantite: quantite,
      })
      .then(({ data, error }) => {
        if (cancelado) return;
        setDisponibilidad(error ? "error" : data ? "available" : "unavailable");
      });

    return () => {
      cancelado = true;
    };
  }, [categorieId, dateDebut, dateFin, quantite]);

  // Prix estimé en direct dès que la catégorie et les deux dates sont connues — n'a pas
  // besoin d'attendre la vérification de disponibilité (tarif de la catégorie et de la durée).
  useEffect(() => {
    if (!categorieId || !dateDebut || !dateFin) {
      setPrecioEstimado(null);
      return;
    }

    let cancelado = false;
    const supabase = createClient();
    supabase
      .rpc("calculer_prix_total", {
        p_categorie_id: categorieId,
        p_date_debut: dateDebut,
        p_date_fin: dateFin,
      })
      .then(({ data, error }) => {
        if (cancelado) return;
        if (error) setErreurService(true);
        // Grille de la catégorie pour la durée, multipliée par la quantité (même calcul que
        // le serveur à l'enregistrement).
        setPrecioEstimado(typeof data === "number" ? data * quantite : null);
      });

    return () => {
      cancelado = true;
    };
  }, [categorieId, dateDebut, dateFin, quantite]);

  // Autocomplétion du lieu de prise en charge via Photon (Komoot) — service gratuit sans
  // clé API, avec un biais géographique vers Las Terrenas pour rester pertinent pour de
  // courtes requêtes locales. Le champ reste du texte libre : une suggestion non trouvée
  // ne bloque jamais la saisie manuelle.
  useEffect(() => {
    const query = lieu.trim();
    if (query.length < 3) {
      setLieuSugerencias([]);
      return;
    }

    let cancelado = false;
    const controlador = new AbortController();

    const id = setTimeout(() => {
      const params = new URLSearchParams({
        q: query,
        lat: String(LAS_TERRENAS_LAT),
        lon: String(LAS_TERRENAS_LON),
        location_bias_scale: "0.6",
        limit: "5",
      });

      fetch(`https://photon.komoot.io/api/?${params.toString()}`, { signal: controlador.signal })
        .then((res) => res.json())
        .then((data: PhotonResponse) => {
          if (cancelado) return;
          const sugerencias = (data.features ?? [])
            .map((f) => {
              const p = f.properties;
              const partes = [p.name, p.street, p.city, p.state, p.country].filter(
                (v): v is string => Boolean(v),
              );
              const unicas = partes.filter((v, i) => partes.indexOf(v) === i);
              return { label: unicas.join(", ") };
            })
            .filter((s) => s.label);
          setLieuSugerencias(sugerencias);
        })
        .catch(() => {
          if (!cancelado) setLieuSugerencias([]);
        });
    }, 300);

    return () => {
      cancelado = true;
      controlador.abort();
      clearTimeout(id);
    };
  }, [lieu]);

  // Une catégorie non disponible n'empêche pas l'envoi : la demande est traitée sous réserve
  // (le staff peut proposer des dates proches ou une autre catégorie). Seule une vérification
  // encore en cours bloque, pour que le client voie la réponse avant d'envoyer.
  const puedeEnviar =
    nom &&
    whatsapp &&
    categorieId &&
    quantiteMax !== null &&
    quantiteMax > 0 &&
    dateDebut &&
    dateFin &&
    horaInicio &&
    horaFin &&
    disponibilidad !== "idle" &&
    disponibilidad !== "checking";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!puedeEnviar) return;

    // Validation du numéro avant tout envoi (le serveur le revalide de toute façon).
    const tel = normalizePhone(whatsapp, paysTel);
    if (!tel.ok) {
      setErrorTel(t(`phone_error_${tel.error}`));
      return;
    }
    setErrorTel(null);

    setEstadoEnvio("submitting");

    // Enregistrement via la route serveur, qui revalide tout, recalcule le prix (celui affiché
    // ici n'est qu'indicatif et n'est pas envoyé) et envoie elle-même la notification e-mail.
    let error = false;
    try {
      const res = await fetch("/api/demandes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nom,
          whatsapp,
          whatsapp_country: paysTel,
          email: email || null,
          categorie_id: categorieId,
          quantite,
          date_debut: dateDebut,
          date_fin: dateFin,
          heure_debut: horaInicio || null,
          heure_fin: horaFin || null,
          lieu_prise_en_charge: lieu || null,
          notes: notes || null,
          langue: locale,
          champ_piege: champPiege,
          duree_remplissage_ms: Date.now() - debutRemplissage.current,
        }),
      });
      if (!res.ok) {
        error = true;
        if (res.status === 422) {
          const data = (await res.json().catch(() => null)) as { error?: string } | null;
          const code = data?.error?.replace("phone_", "");
          if (code === "invalid" || code === "wrong_country" || code === "required") {
            setErrorTel(t(`phone_error_${code}`));
            setEstadoEnvio("idle");
            return;
          }
        }
      }
    } catch {
      error = true;
    }

    setEstadoEnvio(error ? "error" : "success");

    // Conversion GA4 : uniquement après l'enregistrement réussi de la demande (pas au clic),
    // et jamais de donnée personnelle — seulement la catégorie de véhicule et la langue.
    if (!error) {
      trackEvent("generate_lead", {
        lead_source: "site_form",
        vehicle_category: categoriaActual?.nom,
        site_language: locale,
      });
    }
  }

  function reinicializar() {
    setEstadoEnvio("idle");
    setNom("");
    setWhatsapp("");
    setErrorTel(null);
    setEmail("");
    setCategorieId("");
    setLieu("");
    setNotes("");
    setChampPiege("");
    debutRemplissage.current = Date.now();
  }

  if (estadoEnvio === "success") {
    return (
      <div className="flex flex-col items-start gap-4 rounded-lg bg-white p-8 shadow-sm">
        <h2 className="text-xl font-bold text-ink">{t("success_title")}</h2>
        <p className="text-ink-soft">{t("success_text")}</p>
        <button
          type="button"
          onClick={reinicializar}
          className="text-sm font-medium text-ink-soft underline hover:text-ink"
        >
          {t("new_request")}
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-lg bg-white p-8 shadow-sm"
    >
      {(categoriesProp === null || erreurService || disponibilidad === "error") && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-ink"
        >
          <p>{t("service_unavailable")}</p>
          <div>
            <ExternalButtonLink href={whatsappContactUrl()} variant="whatsapp" data-wa-location="reservation">
              <WhatsAppIcon className="h-5 w-5" />
              {t("service_unavailable_cta")}
            </ExternalButtonLink>
          </div>
        </div>
      )}

      <label className="block text-sm">
        <span className={labelClass}>{t("field_nombre")}</span>
        <input
          type="text"
          required
          maxLength={200}
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          className={inputClass}
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <PhoneField
          label={t("field_whatsapp")}
          country={paysTel}
          onCountryChange={(c) => {
            setPaysTel(c);
            setErrorTel(null);
          }}
          value={whatsapp}
          onValueChange={(v) => {
            setWhatsapp(v);
            setErrorTel(null);
          }}
          error={errorTel}
        />

        <label className="block text-sm">
          <span className={labelClass}>{t("field_email")}</span>
          <input
            type="email"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </label>
      </div>

      <label className="block text-sm">
        <span className={labelClass}>{t("field_categoria")}</span>
        <select
          required
          value={categorieId}
          onChange={(e) => setCategorieId(e.target.value)}
          className={`${inputClass} bg-white`}
        >
          <option value="" disabled>
            {t("field_categoria_placeholder")}
          </option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {vehicleNames[cat.nom] ?? cat.nom}
            </option>
          ))}
        </select>
      </label>

      {categorieId && categoriaActual && (
        <div>
          <span className={labelClass}>{t("field_vehiculo")}</span>
          <div className="flex items-center gap-4 rounded-lg border border-black/10 p-3">
            <div className="relative aspect-[4/3] w-28 flex-shrink-0 overflow-hidden rounded bg-black/5 sm:w-36">
              {FLEET_IMAGES[categoriaActual.nom]?.[0] ? (
                <Image
                  src={FLEET_IMAGES[categoriaActual.nom][0]}
                  alt={vehicleNames[categoriaActual.nom] ?? categoriaActual.nom}
                  fill
                  sizes="144px"
                  className="object-cover"
                />
              ) : null}
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-ink">{vehicleNames[categoriaActual.nom] ?? categoriaActual.nom}</p>
              <p className="mt-1 text-xs text-ink-soft">{t("categoria_hint")}</p>
            </div>
          </div>

          {quantiteMax === 0 && !erreurService && (
            <p className="mt-2 text-sm text-ink-soft">{t("no_vehiculos")}</p>
          )}

          {quantiteMax !== null && quantiteMax > 1 && (
            <label className="mt-4 block text-sm sm:w-1/2">
              <span className={labelClass}>{t("field_cantidad")}</span>
              <select
                value={quantite}
                onChange={(e) => setQuantite(Number(e.target.value))}
                className={`${inputClass} bg-white`}
              >
                {Array.from({ length: quantiteMax }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {categorieId && quantiteMax !== null && quantiteMax > 0 && (
        <div>
          <span className={labelClass}>{t("field_fechas")}</span>
          <AvailabilityCalendar
            joursSansDepart={joursComplets.sansDepart}
            joursSansRetour={joursComplets.sansRetour}
            dateDebut={dateDebut}
            dateFin={dateFin}
            onChange={(debut, fin) => {
              setDateDebut(debut);
              setDateFin(fin);
            }}
          />
        </div>
      )}

      {categorieId && quantiteMax !== null && quantiteMax > 0 && (
        <div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className={labelClass}>{t("field_hora_inicio")}</span>
              <input
                type="time"
                value={horaInicio}
                disabled
                className={`${inputClass} cursor-not-allowed bg-black/5 text-ink-soft`}
              />
            </label>

            <label className="block text-sm">
              <span className={labelClass}>{t("field_hora_fin")}</span>
              <input
                type="time"
                value={horaFin}
                disabled
                className={`${inputClass} cursor-not-allowed bg-black/5 text-ink-soft`}
              />
            </label>
          </div>
          <p className="mt-1 text-xs text-ink-soft">{t("horario_fijo_note")}</p>
        </div>
      )}

      {dateDebut && dateFin && disponibilidad === "checking" && (
        <p className="text-sm font-medium text-ink-soft">{t("checking_availability")}</p>
      )}

      {dateDebut && dateFin && disponibilidad === "error" && (
        <p className="text-sm font-medium text-ink-soft">{t("checking_error")}</p>
      )}

      {dateDebut && dateFin && disponibilidad === "available" && (
        <p role="status" className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">
          {t("available")}
        </p>
      )}

      {dateDebut && dateFin && disponibilidad === "unavailable" && (
        <div role="status" className="flex flex-col gap-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-ink">
          <p className="font-semibold">{t("unavailable")}</p>
          <p>{t("unavailable_text")}</p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setDateDebut("");
                setDateFin("");
              }}
              className="rounded-md border border-black/20 bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-black/5"
            >
              {t("unavailable_change_dates")}
            </button>
            <ExternalButtonLink href={whatsappContactUrl()} variant="whatsapp" data-wa-location="reservation">
              <WhatsAppIcon className="h-5 w-5" />
              {t("unavailable_whatsapp")}
            </ExternalButtonLink>
          </div>
          <p className="text-xs text-ink-soft">{t("unavailable_still_send")}</p>
        </div>
      )}
      {precioEstimado !== null && (
        <div className="rounded-lg bg-brand-light px-4 py-3">
          <p className="text-sm text-ink-soft">{t("price_estimate")}</p>
          <p className="text-2xl font-bold text-brand">US$ {precioEstimado}</p>
          {quantite > 1 && <p className="text-xs text-ink-soft">{t("price_quantity", { n: quantite })}</p>}
          <p className="mt-1 text-xs text-ink-soft">{t("price_note")}</p>
        </div>
      )}

      <label className="relative block text-sm">
        <span className={labelClass}>{t("field_lugar")}</span>
        <input
          type="text"
          maxLength={500}
          value={lieu}
          onChange={(e) => {
            setLieu(e.target.value);
            setLieuSugerenciasVisibles(true);
          }}
          onFocus={() => setLieuSugerenciasVisibles(true)}
          onBlur={() => setTimeout(() => setLieuSugerenciasVisibles(false), 150)}
          autoComplete="off"
          className={inputClass}
        />
        {lieuSugerenciasVisibles && lieuSugerencias.length > 0 && (
          <ul className="absolute z-10 mt-1 w-full rounded border border-black/15 bg-white shadow-lg">
            {lieuSugerencias.map((s, i) => (
              <li key={i}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setLieu(s.label);
                    setLieuSugerenciasVisibles(false);
                  }}
                  className="block w-full px-3 py-2 text-left text-sm hover:bg-black/5"
                >
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </label>

      <label className="block text-sm">
        <span className={labelClass}>{t("field_notas")}</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={2000}
          rows={3}
          className={inputClass}
        />
      </label>

      {/* Champ piège : hors écran, ignoré des lecteurs d'écran, du clavier et du remplissage
          automatique ; seul un robot qui remplit tous les champs le renseigne. */}
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label>
          Ne pas remplir
          <input
            type="text"
            name="ivj_hp_ref"
            tabIndex={-1}
            autoComplete="off"
            value={champPiege}
            onChange={(e) => setChampPiege(e.target.value)}
          />
        </label>
      </div>

      {estadoEnvio === "error" && <p className="text-sm text-red-600">{t("error_submit")}</p>}

      <button
        type="submit"
        disabled={estadoEnvio === "submitting" || !puedeEnviar}
        className="rounded-md bg-brand px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
      >
        {estadoEnvio === "submitting" ? t("submitting") : t("submit")}
      </button>
      <p className="text-xs text-ink-soft">
        {t("privacy_text")}{" "}
        <Link href="/confidentialite" className="font-medium text-brand underline">
          {t("privacy_link")}
        </Link>
      </p>
      <p className="text-xs text-ink-soft">
        {t.rich("email_text", {
          email: BUSINESS_EMAIL,
          mail: (chunks) => (
            <a
              href={`mailto:${BUSINESS_EMAIL}`}
              data-wa-location="reservation"
              className="font-medium text-brand underline"
            >
              {chunks}
            </a>
          ),
        })}
      </p>
    </form>
  );
}
