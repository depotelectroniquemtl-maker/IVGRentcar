"use client";

import { useEffect, useReducer, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { Card, inputClass, labelClass, primaryButtonClass, secondaryLinkClass } from "@/components/admin/form-ui";
import { libelleVehiculeAdmin } from "@/lib/vehicule-libelle";
import { formatDate, jourLocal, joursLocation } from "@/lib/calendrier-dates";
import {
  erreurPrix,
  etatInitial,
  peutRevenirAuto,
  prixJourAffiche,
  montantAPayer,
  montantAssurance,
  prixJourDepuisTotal,
  reducerPrix,
} from "@/lib/prix-reservation";
import {
  ERREUR_BLOCAGE,
  ERREUR_HORS_SERVICE,
  MARGE_PREPARATION_MINUTES,
  MOTIFS_ANNULATION,
  controleDisponibiliteRequis,
  enConflit,
  estHorsService,
  estMotifAnnulation,
  expliquerConflit,
  heuresCoherentes,
  type MotifAnnulation,
  type PeriodeReservation,
} from "@/lib/disponibilite";

const STATUTS = ["en_attente", "confirmee", "annulee"] as const;

type Reservation = {
  id: string;
  client_id: string;
  vehicule_id: string;
  date_debut: string;
  date_fin: string;
  heure_debut: string | null;
  heure_fin: string | null;
  lieu_prise_en_charge: string | null;
  statut: (typeof STATUTS)[number];
  prix_total_usd: number | null;
  caution_usd: number | null;
  assurance: string | null;
  // Absent si la migration 0043 n'est pas encore appliquée : traité comme « non coché ».
  masquer_prix_jour?: boolean | null;
  // Absent si la migration 0051 n'est pas encore appliquée : traité comme « pas d'assurance ».
  assurance_prix_jour_usd?: number | null;
  // Absents si la migration 0045 n'est pas encore appliquée.
  motif_annulation?: string | null;
  annulee_le?: string | null;
  notes: string | null;
};

type Prefill = {
  clientId?: string;
  vehiculeId?: string;
  dateDebut?: string;
  dateFin?: string;
  heureDebut?: string;
  heureFin?: string;
  lieu?: string;
  prixEstime?: number;
  demandeId?: string;
  demandeNom?: string;
  demandeWhatsapp?: string;
  // Demande par catégorie (migration 0048) : l'unité est proposée parmi les unités libres de
  // cette catégorie. quantite > 1 : une réservation par unité ; rang = numéro de celle-ci.
  categorieId?: string;
  quantite?: number;
  rang?: number;
};

export function ReservationForm({
  title,
  secondaryActions,
  clients,
  vehicules,
  reservation,
  prefill,
}: {
  title: string;
  secondaryActions?: ReactNode;
  clients: { id: string; nom: string }[];
  vehicules: {
    id: string;
    plaque: string | null;
    categorie_nom: string;
    categorie_id: string;
    etat_operationnel?: string | null;
  }[];
  reservation?: Reservation;
  prefill?: Prefill;
}) {
  const router = useRouter();
  const t = useTranslations("admin.reservations");
  const tCommon = useTranslations("admin.common");
  const locale = useLocale();
  const editing = Boolean(reservation);

  const STATUT_LABELS: Record<(typeof STATUTS)[number], string> = {
    en_attente: tCommon("reservation_statut_en_attente"),
    confirmee: tCommon("reservation_statut_confirmee"),
    annulee: tCommon("reservation_statut_annulee"),
  };

  const [clientId, setClientId] = useState(reservation?.client_id ?? prefill?.clientId ?? "");
  const [vehiculeId, setVehiculeId] = useState(
    reservation?.vehicule_id ?? prefill?.vehiculeId ?? "",
  );
  const [dateDebut, setDateDebut] = useState(reservation?.date_debut ?? prefill?.dateDebut ?? "");
  const [dateFin, setDateFin] = useState(reservation?.date_fin ?? prefill?.dateFin ?? "");
  // Création : 10:00 par défaut (horaire le plus courant) pour accélérer la saisie manuelle
  // par le staff — contrairement au formulaire public, ça reste un champ libre, modifiable ici.
  // Modification : l'heure enregistrée telle quelle, ou un champ vide s'il n'y en a pas ; jamais
  // de valeur par défaut, et l'heure n'est renvoyée à la base que si elle a été changée ici
  // (voir handleSubmit) : enregistrer une réservation ne modifie jamais ses heures en silence.
  const heureDebutInitiale = editing
    ? (reservation?.heure_debut?.slice(0, 5) ?? "")
    : (prefill?.heureDebut ?? "10:00");
  const heureFinInitiale = editing
    ? (reservation?.heure_fin?.slice(0, 5) ?? "")
    : (prefill?.heureFin ?? "10:00");
  const [heureDebut, setHeureDebut] = useState(heureDebutInitiale);
  const [heureFin, setHeureFin] = useState(heureFinInitiale);
  const [lieu, setLieu] = useState(reservation?.lieu_prise_en_charge ?? prefill?.lieu ?? "");
  const [statut, setStatut] = useState<(typeof STATUTS)[number]>(
    reservation?.statut ?? "confirmee",
  );
  const [motifAnnulation, setMotifAnnulation] = useState<MotifAnnulation | "">(
    estMotifAnnulation(reservation?.motif_annulation) ? reservation.motif_annulation : "",
  );
  const [caution, setCaution] = useState(reservation?.caution_usd?.toString() ?? "");
  const [assurance, setAssurance] = useState(reservation?.assurance ?? "");
  // Prix de l'assurance par jour (migration 0051), envoyé seulement s'il a changé.
  const assuranceJourInitiale = reservation?.assurance_prix_jour_usd?.toString() ?? "";
  const [assuranceJour, setAssuranceJour] = useState(assuranceJourInitiale);
  const masquerPrixJourInitial = reservation?.masquer_prix_jour ?? false;
  const [masquerPrixJour, setMasquerPrixJour] = useState(masquerPrixJourInitial);
  const [notes, setNotes] = useState(reservation?.notes ?? "");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Conversion d'une demande par catégorie : unités libres de la catégorie pour ces dates et
  // heures (même règle que la base, fonction unites_libres_categorie). null = pas encore lu,
  // ou formulaire hors conversion par catégorie.
  const categorieDemandee = !editing ? prefill?.categorieId : undefined;
  const [unitesLibres, setUnitesLibres] = useState<string[] | null>(null);
  const [uniteChoisieALaMain, setUniteChoisieALaMain] = useState(false);

  const fechasValidas = !dateDebut || !dateFin || dateFin >= dateDebut;
  // Location d'une journée : l'heure de retour ne peut pas précéder la prise en charge
  // (même contrôle en base : heures_valides_meme_jour).
  const heuresValides = heuresCoherentes({
    date_debut: dateDebut,
    date_fin: dateFin,
    heure_debut: heureDebut || null,
    heure_fin: heureFin || null,
  });

  // Nombre de jours : même règle que la base et le contrat (joursLocation). Null tant que les
  // dates ne sont pas complètes et cohérentes.
  const jours = dateDebut && dateFin && fechasValidas ? joursLocation(dateDebut, dateFin) : null;

  // Tarification (voir src/lib/prix-reservation.ts) : prix par jour pré-rempli avec le tarif
  // automatique, prix total = jours × prix par jour, ou total convenu saisi à la main.
  // À l'ouverture d'une réservation existante, le prix total enregistré n'est jamais recalculé.
  const [prix, dispatchPrix] = useReducer(
    reducerPrix,
    {
      total: reservation?.prix_total_usd?.toString() ?? prefill?.prixEstime?.toString() ?? "",
      jours,
      remplirSiVide: !editing,
    },
    etatInitial,
  );
  const [tentative, setTentative] = useState(false);
  const prixJour = prixJourAffiche(prix);
  const erreurTarif = erreurPrix(prix);
  const totalAssurance = montantAssurance(assuranceJour.trim(), jours);
  const totalAPayer = montantAPayer(prix.total, assuranceJour.trim(), jours);

  useEffect(() => {
    dispatchPrix({ type: "jours", jours });
  }, [jours]);

  // Tarif automatique par jour du véhicule pour ces dates : calculer_prix_total (palier de la
  // catégorie × jours) ÷ jours. Recalculé à chaque changement de véhicule ou de dates.
  useEffect(() => {
    const categorieId = vehicules.find((v) => v.id === vehiculeId)?.categorie_id;
    if (!categorieId || !dateDebut || !dateFin || jours === null) {
      dispatchPrix({ type: "auto", autoJour: null });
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
      .then(({ data }) => {
        if (cancelado) return;
        dispatchPrix({
          type: "auto",
          autoJour: typeof data === "number" ? prixJourDepuisTotal(data, jours) : null,
        });
      });

    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehiculeId, dateDebut, dateFin]);

  useEffect(() => {
    if (!categorieDemandee || !dateDebut || !dateFin || dateFin < dateDebut) {
      setUnitesLibres(null);
      return;
    }
    let cancelado = false;
    createClient()
      .rpc("unites_libres_categorie", {
        p_categorie_id: categorieDemandee,
        p_date_debut: dateDebut,
        p_date_fin: dateFin,
        p_heure_debut: heureDebut || null,
        p_heure_fin: heureFin || null,
      })
      .then(({ data, error }) => {
        if (cancelado) return;
        // Lecture impossible : liste complète des véhicules, la base tranche à l'enregistrement.
        if (error) {
          setUnitesLibres(null);
          return;
        }
        const libres = data ?? [];
        setUnitesLibres(libres);
        // Première unité libre présélectionnée, tant que le staff n'en a pas choisi une autre
        // encore libre.
        setVehiculeId((actuel) =>
          libres.length === 0 ? actuel : uniteChoisieALaMain && libres.includes(actuel) ? actuel : libres[0],
        );
      });
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categorieDemandee, dateDebut, dateFin, heureDebut, heureFin]);

  // Unités proposées dans la liste : pour une conversion par catégorie, les unités libres dans
  // l'ordre ; si aucune n'est libre ou si la lecture a échoué, tous les véhicules (avec un
  // avertissement) pour que le staff garde la main.
  const vehiculesProposes =
    categorieDemandee && unitesLibres && unitesLibres.length > 0
      ? unitesLibres.flatMap((id) => vehicules.filter((v) => v.id === id))
      : vehicules;

  // Délai de préparation de la catégorie du véhicule (migration 0048) ; 2 h si inconnu.
  async function margeDuVehicule(supabase: ReturnType<typeof createClient>): Promise<number> {
    const categorieId = vehicules.find((v) => v.id === vehiculeId)?.categorie_id;
    if (!categorieId) return MARGE_PREPARATION_MINUTES;
    const { data, error } = await supabase
      .from("categories_vehicules")
      .select("marge_preparation_minutes")
      .eq("id", categorieId)
      .maybeSingle();
    return !error && typeof data?.marge_preparation_minutes === "number"
      ? data.marge_preparation_minutes
      : MARGE_PREPARATION_MINUTES;
  }

  // Message clair quand le véhicule n'est pas libre : la réservation en conflit est cherchée
  // avec la même règle que la base (délai de préparation de la catégorie entre retour et
  // livraison : 2 h, ou 0 pour les quads). La base
  // reste l'arbitre final (contrainte pas_de_chevauchement), y compris en cas
  // d'enregistrements simultanés ; si cette lecture échoue, l'enregistrement est tenté
  // et la base répond.
  async function messageConflit(
    supabase: ReturnType<typeof createClient>,
    nouvelle: PeriodeReservation,
  ): Promise<string | null> {
    const veille = new Date(`${nouvelle.date_debut}T00:00:00Z`);
    veille.setUTCDate(veille.getUTCDate() - 1);
    const lendemain = new Date(`${nouvelle.date_fin}T00:00:00Z`);
    lendemain.setUTCDate(lendemain.getUTCDate() + 1);
    let requete = supabase
      .from("reservations")
      .select("id, date_debut, date_fin, heure_debut, heure_fin")
      .eq("vehicule_id", vehiculeId)
      .neq("statut", "annulee")
      .lte("date_debut", lendemain.toISOString().slice(0, 10))
      .gte("date_fin", veille.toISOString().slice(0, 10));
    if (editing) requete = requete.neq("id", reservation!.id);
    const [{ data }, margeMinutes] = await Promise.all([requete, margeDuVehicule(supabase)]);
    const existante = (data ?? []).find((r) => enConflit(nouvelle, r, margeMinutes));
    if (!existante) return null;

    const jour = (iso: string) => formatDate(iso, locale, { day: "numeric", month: "long" });
    // Français : « 8 h 00 » ; anglais et espagnol : « 08:00 ».
    const heure = (h: string) => (locale.startsWith("fr") ? h.replace(/^0(?=\d)/, "").replace(":", " h ") : h);
    const marge = margeMinutes / 60;
    // Sans délai (quads) : les textes ne parlent pas de préparation.
    const cle = (base: string) => (margeMinutes === 0 ? `${base}_sans_marge` : base);
    const e = expliquerConflit(nouvelle, existante, margeMinutes);
    if (e.type === "rendu") {
      const memeJour = e.retourDate === nouvelle.date_debut && e.possibleDate === e.retourDate;
      return memeJour
        ? t(cle("conflit_rendu_meme_jour"), { retour: heure(e.retourHeure), possible: heure(e.possibleHeure), marge })
        : t(cle("conflit_rendu"), {
            retourDate: jour(e.retourDate),
            retour: heure(e.retourHeure),
            possibleDate: jour(e.possibleDate),
            possible: heure(e.possibleHeure),
            marge,
          });
    }
    if (e.type === "suivante") {
      return t(cle("conflit_suivante"), {
        debutDate: jour(e.debutDate),
        debut: heure(e.debutHeure),
        limiteDate: jour(e.limiteDate),
        limite: heure(e.limiteHeure),
        marge,
      });
    }
    return t("conflit_dates", { debut: jour(e.debut), fin: jour(e.fin) });
  }

  const jourLong = (iso: string) => formatDate(iso, locale, { day: "numeric", month: "long", year: "numeric" });

  // Blocage ou véhicule hors service : même règle que la base (migration 0045, déclencheur
  // verifier_reservation_disponible), vérifiée seulement si le véhicule, les dates ou le
  // statut actif changent. Si cette lecture échoue, l'enregistrement est tenté et la base
  // répond (message traduit plus bas).
  async function messageIndisponibilite(supabase: ReturnType<typeof createClient>): Promise<string | null> {
    const requis = controleDisponibiliteRequis(
      reservation
        ? {
            vehicule_id: reservation.vehicule_id,
            date_debut: reservation.date_debut,
            date_fin: reservation.date_fin,
            statut: reservation.statut,
          }
        : null,
      { vehicule_id: vehiculeId, date_debut: dateDebut, date_fin: dateFin, statut },
    );
    if (!requis) return null;
    const [{ data: vehicule }, { data: blocages }] = await Promise.all([
      supabase.from("vehicules").select("etat_operationnel").eq("id", vehiculeId).maybeSingle(),
      supabase
        .from("indisponibilites_vehicule")
        .select("date_debut, date_fin")
        .eq("vehicule_id", vehiculeId)
        .lte("date_debut", dateFin)
        .gte("date_fin", dateDebut)
        .order("date_debut")
        .limit(1),
    ]);
    if (estHorsService(vehicule?.etat_operationnel)) {
      return t("error_hors_service", { etat: vehicule.etat_operationnel });
    }
    const blocage = blocages?.[0];
    if (blocage) return t("error_blocage", { debut: jourLong(blocage.date_debut), fin: jourLong(blocage.date_fin) });
    return null;
  }

  // Refus des déclencheurs de la migration 0045, traduit.
  function messageErreurBase(code: string | undefined, detail: string | undefined): string | null {
    if (code === ERREUR_HORS_SERVICE) return t("error_hors_service", { etat: detail ?? "" });
    if (code === ERREUR_BLOCAGE) {
      const [debut, fin] = (detail ?? "").split("|");
      return debut && fin ? t("error_blocage", { debut: jourLong(debut), fin: jourLong(fin) }) : t("error_blocage_simple");
    }
    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!fechasValidas || !heuresValides) return;
    setTentative(true);
    if (erreurTarif) return;
    if (statut === "annulee" && !motifAnnulation) {
      setError(t("error_motif_annulation"));
      return;
    }

    setLoading(true);
    setError(null);

    const supabase = createClient();

    // Une réservation annulée n'occupe pas le véhicule (exclue de la contrainte en base).
    if (statut !== "annulee") {
      const conflit = await messageConflit(supabase, {
        date_debut: dateDebut,
        date_fin: dateFin,
        heure_debut: heureDebut || null,
        heure_fin: heureFin || null,
      });
      if (conflit) {
        setError(conflit);
        setLoading(false);
        return;
      }
      const indisponible = await messageIndisponibilite(supabase);
      if (indisponible) {
        setError(indisponible);
        setLoading(false);
        return;
      }
    }
    // Lien vers la demande d'origine, seulement à la création depuis une demande.
    const demandeId = !editing ? prefill?.demandeId : undefined;
    const payload = {
      client_id: clientId,
      vehicule_id: vehiculeId,
      date_debut: dateDebut,
      date_fin: dateFin,
      ...(!editing || heureDebut !== heureDebutInitiale ? { heure_debut: heureDebut || null } : {}),
      ...(!editing || heureFin !== heureFinInitiale ? { heure_fin: heureFin || null } : {}),
      lieu_prise_en_charge: lieu || null,
      statut,
      // Motif envoyé seulement pour une annulation (la base l'efface si la réservation est
      // réactivée et remplit elle-même la date d'annulation).
      ...(statut === "annulee" ? { motif_annulation: motifAnnulation } : {}),
      prix_total_usd: prix.total ? Number(prix.total) : null,
      caution_usd: caution ? Number(caution) : null,
      assurance: assurance.trim() || null,
      // Envoyé seulement si la case a changé : enregistrer une réservation ne dépend donc
      // pas de la colonne tant que personne ne coche la case.
      ...(masquerPrixJour !== masquerPrixJourInitial ? { masquer_prix_jour: masquerPrixJour } : {}),
      ...(assuranceJour.trim() !== assuranceJourInitiale
        ? { assurance_prix_jour_usd: assuranceJour.trim() ? Number(assuranceJour) : null }
        : {}),
      notes: notes || null,
      ...(demandeId ? { demande_id: demandeId } : {}),
    };

    const { error } = editing
      ? await supabase.from("reservations").update(payload).eq("id", reservation!.id)
      : await supabase.from("reservations").insert(payload);

    if (error) {
      // Contrainte "pas_de_chevauchement" (exclusion GiST) — deux réservations actives
      // qui se chevauchent sur le même véhicule sont rejetées au niveau base de données.
      setError(
        error.code === "23P01" ? t("error_overlap") : (messageErreurBase(error.code, error.details) ?? error.message),
      );
      setLoading(false);
      return;
    }

    // Réservation créée depuis une demande : la demande passe à « Convertie » quand toutes les
    // unités demandées ont leur réservation. Sinon le formulaire se rouvre pour la suivante,
    // avec les mêmes données et les unités encore libres.
    if (demandeId) {
      const quantite = prefill?.quantite ?? 1;
      let creees = quantite;
      if (quantite > 1) {
        const { data: liees } = await supabase
          .from("reservations")
          .select("id")
          .eq("demande_id", demandeId)
          .neq("statut", "annulee");
        creees = liees?.length ?? quantite;
      }
      if (creees < quantite) {
        const params = new URLSearchParams(window.location.search);
        const categorieDuVehicule = vehicules.find((v) => v.id === vehiculeId)?.categorie_id;
        params.delete("vehicule_id");
        if (!params.get("categorie_id") && categorieDuVehicule) params.set("categorie_id", categorieDuVehicule);
        params.set("rang", String(creees + 1));
        setLoading(false);
        router.push(`/admin/reservations/nueva?${params.toString()}`);
        router.refresh();
        return;
      }
      await supabase
        .from("demandes_reservation")
        .update({ statut: "convertie" })
        .eq("id", demandeId);
    }

    router.push("/admin/reservations");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        <div className="flex items-center gap-3">
          <Link href="/admin/reservations" className={secondaryLinkClass}>
            {tCommon("cancel")}
          </Link>
          <button type="submit" disabled={loading || !fechasValidas || !heuresValides} className={primaryButtonClass}>
            {loading ? tCommon("saving") : editing ? t("save_changes") : t("submit_create")}
          </button>
        </div>
      </div>

      {secondaryActions}

      {prefill?.demandeNom && (
        <p className="rounded bg-brand-light px-3 py-2 text-sm text-ink">
          {t("convert_prefill_notice", {
            nombre: prefill.demandeNom,
            whatsapp: prefill.demandeWhatsapp ?? "",
          })}
        </p>
      )}

      {prefill?.quantite && prefill.quantite > 1 && !editing && (
        <p className="rounded border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-ink">
          {t("conversion_rang", { n: prefill.rang ?? 1, total: prefill.quantite })}
        </p>
      )}

      {categorieDemandee && unitesLibres && unitesLibres.length === 0 && (
        <p role="alert" className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          {t("aucune_unite_libre")}
        </p>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.55fr_1fr]">
        <div className="flex flex-col gap-5">
          <Card title={t("section_cliente_vehiculo")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className={labelClass}>{t("field_cliente")}</span>
                <select
                  required
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  className={inputClass}
                >
                  <option value="" disabled>
                    {t("field_cliente_placeholder")}
                  </option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nom}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm">
                <span className={labelClass}>{t("field_vehiculo")}</span>
                <select
                  required
                  value={vehiculeId}
                  onChange={(e) => {
                    setVehiculeId(e.target.value);
                    setUniteChoisieALaMain(true);
                  }}
                  className={inputClass}
                >
                  <option value="" disabled>
                    {t("field_vehiculo_placeholder")}
                  </option>
                  {vehiculesProposes.map((v) => (
                    <option key={v.id} value={v.id}>
                      {libelleVehiculeAdmin({ categorie: v.categorie_nom, plaque: v.plaque }, tCommon("dash"))}
                      {estHorsService(v.etat_operationnel) ? t("vehicule_etat_suffixe", { etat: v.etat_operationnel }) : ""}
                    </option>
                  ))}
                </select>
                {categorieDemandee && unitesLibres && unitesLibres.length > 0 && (
                  <span className="mt-1 block text-xs text-ink-soft">{t("unites_libres_aide")}</span>
                )}
              </label>
            </div>
          </Card>

          <Card title={t("section_fechas")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className={labelClass}>{t("field_fecha_inicio")}</span>
                <input
                  type="date"
                  required
                  value={dateDebut}
                  onChange={(e) => setDateDebut(e.target.value)}
                  className={inputClass}
                />
              </label>

              <label className="block text-sm">
                <span className={labelClass}>{t("field_fecha_fin")}</span>
                <input
                  type="date"
                  required
                  value={dateFin}
                  onChange={(e) => setDateFin(e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>

            {!fechasValidas && <p className="text-sm text-red-600">{t("error_fechas")}</p>}

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className={labelClass}>{t("field_hora_inicio")}</span>
                <input
                  type="time"
                  value={heureDebut}
                  onChange={(e) => setHeureDebut(e.target.value)}
                  className={inputClass}
                />
              </label>

              <label className="block text-sm">
                <span className={labelClass}>{t("field_hora_fin")}</span>
                <input
                  type="time"
                  value={heureFin}
                  onChange={(e) => setHeureFin(e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>

            {!heuresValides && <p className="text-sm text-red-600">{t("error_heures")}</p>}

            <label className="block text-sm">
              <span className={labelClass}>{t("field_lugar")}</span>
              <input
                type="text"
                value={lieu}
                onChange={(e) => setLieu(e.target.value)}
                className={inputClass}
              />
            </label>
          </Card>
        </div>

        <div className="flex flex-col gap-5">
          <Card title={t("section_tarifa")}>
            <div className="block text-sm">
              <span className={labelClass}>{t("field_jours")}</span>
              <output
                aria-live="polite"
                data-testid="nombre-jours"
                className="block w-full rounded-md border border-black/10 bg-black/[0.03] px-3 py-2 font-semibold text-ink"
              >
                {jours ?? tCommon("dash")}
              </output>
              <span className="mt-1 block text-xs text-ink-soft">{t("field_jours_hint")}</span>
            </div>

            <label className="block text-sm">
              <span className={labelClass}>{t("field_prix_jour")}</span>
              <input
                type="number"
                min={0.01}
                step="0.01"
                value={prixJour}
                onChange={(e) => dispatchPrix({ type: "prixJour", valeur: e.target.value })}
                aria-invalid={erreurTarif === "prix_jour" && (tentative || prixJour !== "")}
                className={inputClass}
              />
              {prix.mode === "total" ? (
                <span className="mt-1 block text-xs text-ink-soft">{t("prix_convenu_total")}</span>
              ) : prix.manuel && prix.autoJour !== null ? (
                <span className="mt-1 block text-xs text-ink-soft">
                  {t("prix_jour_negocie", { auto: prix.autoJour })}
                </span>
              ) : null}
              {peutRevenirAuto(prix) && (
                <button
                  type="button"
                  onClick={() => dispatchPrix({ type: "revenirAuto" })}
                  className="mt-1 text-xs font-medium text-ink-soft underline underline-offset-2 hover:text-ink"
                >
                  {t("prix_revenir_auto", { auto: prix.autoJour ?? 0 })}
                </button>
              )}
            </label>

            {erreurTarif === "prix_jour" && (tentative || prixJour !== "") && (
              <p role="alert" className="text-sm text-red-600">
                {t("error_prix_jour")}
              </p>
            )}
            {erreurTarif === "jours" && tentative && fechasValidas && (
              <p role="alert" className="text-sm text-red-600">
                {t("error_jours")}
              </p>
            )}

            <label className="block text-sm">
              <span className={labelClass}>{t("field_precio")}</span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={prix.total}
                onChange={(e) => dispatchPrix({ type: "total", valeur: e.target.value })}
                className={inputClass}
              />
              <span className="mt-1 block text-xs text-ink-soft">{t("field_precio_hint")}</span>
            </label>

            <label className="block text-sm">
              <span className={labelClass}>{t("field_deposito")}</span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={caution}
                onChange={(e) => setCaution(e.target.value)}
                className={inputClass}
              />
            </label>

            <label className="block text-sm">
              <span className={labelClass}>{t("field_assurance_prix_jour")}</span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={assuranceJour}
                onChange={(e) => setAssuranceJour(e.target.value)}
                data-testid="assurance-prix-jour"
                className={inputClass}
              />
              <span className="mt-1 block text-xs text-ink-soft">
                {totalAssurance !== null && jours !== null
                  ? t("assurance_calcul", {
                      prixJour: Number(assuranceJour),
                      jours,
                      montant: totalAssurance,
                      total: totalAPayer ?? totalAssurance,
                    })
                  : t("field_assurance_prix_jour_hint")}
              </span>
            </label>

            <label className="block text-sm">
              <span className={labelClass}>{t("field_assurance")}</span>
              <input
                type="text"
                value={assurance}
                onChange={(e) => setAssurance(e.target.value)}
                placeholder={t("field_assurance_placeholder")}
                className={inputClass}
              />
            </label>

            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={masquerPrixJour}
                onChange={(e) => setMasquerPrixJour(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-black/20"
              />
              <span>
                <span className="font-medium text-ink">{t("field_masquer_prix_jour")}</span>
                <span className="mt-0.5 block text-xs text-ink-soft">{t("field_masquer_prix_jour_hint")}</span>
              </span>
            </label>
          </Card>

          <Card title={t("section_estado")}>
            <label className="block text-sm">
              <span className={labelClass}>{t("field_estado")}</span>
              <select
                value={statut}
                onChange={(e) => setStatut(e.target.value as (typeof STATUTS)[number])}
                className={inputClass}
              >
                {STATUTS.map((s) => (
                  <option key={s} value={s}>
                    {STATUT_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
            {statut === "annulee" && (
              <label className="block text-sm">
                <span className={labelClass}>{t("field_motif_annulation")}</span>
                <select
                  required
                  value={motifAnnulation}
                  onChange={(e) => setMotifAnnulation(e.target.value as MotifAnnulation)}
                  className={inputClass}
                >
                  <option value="" disabled>
                    {t("field_motif_annulation_placeholder")}
                  </option>
                  {MOTIFS_ANNULATION.map((m) => (
                    <option key={m} value={m}>
                      {t(`motif_annulation_${m}`)}
                    </option>
                  ))}
                </select>
                {reservation?.statut === "annulee" && reservation.annulee_le && (
                  <span className="mt-1 block text-xs text-ink-soft">
                    {t("annulee_le", {
                      date: formatDate(jourLocal(reservation.annulee_le), locale, {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      }),
                    })}
                  </span>
                )}
              </label>
            )}
          </Card>

          <Card title={t("field_notas")}>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              className={inputClass}
            />
          </Card>
        </div>
      </div>
    </form>
  );
}
