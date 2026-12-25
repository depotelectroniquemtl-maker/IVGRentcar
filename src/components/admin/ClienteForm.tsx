"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useLocale } from "next-intl";
import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/min";
import { createClient } from "@/lib/supabase/client";
import { PhoneField } from "@/components/site/PhoneField";
import { defaultCountryForLocale, isE164, normalizePhone } from "@/lib/phone";
import { LANGUES, estLangue } from "@/lib/demandes/libelles";
import { trouverCandidats, type FicheClient } from "@/lib/demandes/correspondance";
import { ETIQUETTES, SOURCES_CLIENT, estEtiquette, estSourceClient } from "@/lib/clients";
import { Card, inputClass, labelClass, primaryButtonClass, secondaryLinkClass } from "@/components/admin/form-ui";

type Cliente = {
  id: string;
  nom: string;
  telephone: string | null;
  telephone_a_verifier?: boolean;
  email: string | null;
  numero_permis: string | null;
  permis_expiration: string | null;
  cedula: string | null;
  passeport: string | null;
  passeport_expiration: string | null;
  nationalite: string | null;
  adresse: string | null;
  residencia: string | null;
  notes: string | null;
  langue?: string | null;
  etiquettes?: string[];
  source?: string | null;
};

export function ClienteForm({
  title,
  secondaryActions,
  cliente,
  prefill,
  retour,
  demandeId,
}: {
  title: string;
  secondaryActions?: ReactNode;
  cliente?: Cliente;
  // Nouvelle fiche créée depuis une demande (/admin/demandes) : champs préremplis, puis retour
  // sur la demande après l'enregistrement plutôt que sur la liste des clients.
  prefill?: { nom?: string; telephone?: string; email?: string; langue?: string; source?: string };
  retour?: string;
  // Fiche créée depuis une demande : la demande est liée à la fiche créée (client_id).
  demandeId?: string;
}) {
  const router = useRouter();
  const t = useTranslations("admin.clients");
  const tCommon = useTranslations("admin.common");
  const tReservar = useTranslations("reservar");
  const locale = useLocale();
  const editing = Boolean(cliente);

  const [nom, setNom] = useState(cliente?.nom ?? prefill?.nom ?? "");
  // Numéro déjà en E.164 : on affiche le pays et le numéro national. Sinon (ancien numéro en
  // format libre, « à vérifier »), on affiche la valeur brute telle quelle, sans deviner de pays.
  const initialTel = cliente?.telephone ?? prefill?.telephone ?? "";
  const parsedTel = isE164(initialTel) ? parsePhoneNumberFromString(initialTel) : undefined;
  const [telephone, setTelephone] = useState(parsedTel ? parsedTel.formatNational() : initialTel);
  const [paysTel, setPaysTel] = useState<CountryCode>(
    // Admin en espagnol : République dominicaine (clientèle locale), contrairement au site public.
    parsedTel?.country ?? (locale === "es" ? "DO" : defaultCountryForLocale(locale)),
  );
  const [errorTel, setErrorTel] = useState<string | null>(null);
  const [telTouched, setTelTouched] = useState(false);
  const [email, setEmail] = useState(cliente?.email ?? prefill?.email ?? "");
  const [numeroPermis, setNumeroPermis] = useState(cliente?.numero_permis ?? "");
  const [permisExpiration, setPermisExpiration] = useState(cliente?.permis_expiration ?? "");
  const [cedula, setCedula] = useState(cliente?.cedula ?? "");
  const [passeport, setPasseport] = useState(cliente?.passeport ?? "");
  const [passeportExpiration, setPasseportExpiration] = useState(
    cliente?.passeport_expiration ?? "",
  );
  const [nationalite, setNationalite] = useState(cliente?.nationalite ?? "");
  const [adresse, setAdresse] = useState(cliente?.adresse ?? "");
  const [residencia, setResidencia] = useState(cliente?.residencia ?? "");
  const [notes, setNotes] = useState(cliente?.notes ?? "");
  const [langue, setLangue] = useState(cliente?.langue ?? (estLangue(prefill?.langue) ? prefill.langue : ""));
  const [etiquettes, setEtiquettes] = useState<string[]>((cliente?.etiquettes ?? []).filter(estEtiquette));
  const [source, setSource] = useState(cliente?.source ?? (estSourceClient(prefill?.source) ? prefill.source : ""));

  // Doublon probable (migration 0047) : même téléphone normalisé ou même courriel qu'une autre
  // fiche, avec la logique unique de correspondance.ts. Les fiches sont lues une fois.
  const [fiches, setFiches] = useState<FicheClient[] | null>(null);
  useEffect(() => {
    let actif = true;
    createClient()
      .from("clients")
      .select("id, nom, telephone, email, langue")
      .then(({ data }) => {
        if (actif) setFiches(data ?? []);
      });
    return () => {
      actif = false;
    };
  }, []);
  const doublons = useMemo(() => {
    if (!fiches) return [];
    // Numéro saisi : normalisé avec le pays choisi. Numéro non modifié : celui de la fiche.
    const tel = telephone.trim() ? normalizePhone(telephone, paysTel) : null;
    const telephoneCompare = telTouched || !editing ? (tel?.ok ? tel.e164 : null) : (cliente?.telephone ?? null);
    return trouverCandidats(
      { telephone: telephoneCompare, email: email || null },
      fiches.filter((f) => f.id !== cliente?.id),
    );
  }, [fiches, telephone, paysTel, email, telTouched, editing, cliente?.id, cliente?.telephone]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    // Téléphone : vide = autorisé ; modifié = validé et enregistré en E.164 ; non modifié
    // (ancien numéro « à vérifier ») = conservé tel quel, avec son marqueur.
    let telephoneFinal: string | null = cliente?.telephone ?? null;
    let aVerifier = cliente?.telephone_a_verifier ?? false;
    if (!telephone.trim()) {
      telephoneFinal = null;
      aVerifier = false;
    } else if (telTouched || !editing) {
      const tel = normalizePhone(telephone, paysTel);
      if (!tel.ok) {
        setErrorTel(tReservar(`phone_error_${tel.error}`));
        return;
      }
      telephoneFinal = tel.e164;
      aVerifier = false;
    }
    setErrorTel(null);
    setLoading(true);

    const supabase = createClient();
    const payload = {
      nom,
      telephone: telephoneFinal,
      telephone_a_verifier: aVerifier,
      email: email || null,
      numero_permis: numeroPermis || null,
      permis_expiration: permisExpiration || null,
      cedula: cedula || null,
      passeport: passeport || null,
      passeport_expiration: passeportExpiration || null,
      nationalite: nationalite || null,
      adresse: adresse || null,
      residencia: residencia || null,
      notes: notes || null,
      langue: estLangue(langue) ? langue : null,
      etiquettes,
      source: estSourceClient(source) ? source : null,
    };

    const { data: enregistre, error } = editing
      ? await supabase.from("clients").update(payload).eq("id", cliente!.id).select("id").single()
      : await supabase.from("clients").insert(payload).select("id").single();

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    if (!editing && demandeId && enregistre) {
      const { error: errLien } = await supabase
        .from("demandes_reservation")
        .update({ client_id: enregistre.id })
        .eq("id", demandeId);
      if (errLien) {
        setError(errLien.message);
        setLoading(false);
        return;
      }
    }

    router.push(retour ?? "/admin/clients");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        <div className="flex items-center gap-3">
          <Link href={retour ?? "/admin/clients"} className={secondaryLinkClass}>
            {tCommon("cancel")}
          </Link>
          <button type="submit" disabled={loading} className={primaryButtonClass}>
            {loading ? tCommon("saving") : editing ? t("save_changes") : t("submit_create")}
          </button>
        </div>
      </div>

      {secondaryActions}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {doublons.length > 0 && (
        <div role="status" className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-semibold">{t("doublon_titre")}</p>
          <ul className="mt-1 flex flex-col gap-0.5">
            {doublons.map((d) => (
              <li key={d.id}>
                <Link href={`/admin/clients/${d.id}`} target="_blank" className="font-medium underline underline-offset-2">
                  {d.nom}
                </Link>{" "}
                <span className="text-amber-800">
                  ({[d.parTelephone && t("doublon_meme_telephone"), d.parCourriel && t("doublon_meme_courriel")]
                    .filter(Boolean)
                    .join(", ")})
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-amber-800">{editing ? t("doublon_aide_fusion") : t("doublon_aide_creation")}</p>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.55fr_1fr]">
        <div className="flex flex-col gap-5">
          <Card title={t("section_basico")}>
            <label className="block text-sm">
              <span className={labelClass}>{t("field_nombre")}</span>
              <input
                type="text"
                required
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                className={inputClass}
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <PhoneField
                  id="client-telephone"
                  required={false}
                  // Pays toujours affichés en français dans l'admin (la recherche comprend aussi
                  // l'anglais et l'espagnol).
                  namesLocale="fr"
                  label={t("field_telefono")}
                  country={paysTel}
                  onCountryChange={(c) => {
                    setPaysTel(c);
                    setTelTouched(true);
                    setErrorTel(null);
                  }}
                  value={telephone}
                  onValueChange={(v) => {
                    setTelephone(v);
                    setTelTouched(true);
                    setErrorTel(null);
                  }}
                  error={errorTel}
                />
                {cliente?.telephone_a_verifier && !telTouched && (
                  <p className="mt-1 text-xs font-medium text-amber-800">
                    ⚠ {t("a_verifier_hint")}
                  </p>
                )}
              </div>

              <label className="block text-sm">
                <span className={labelClass}>{t("field_correo")}</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>

            <label className="block text-sm sm:max-w-[50%]">
              <span className={labelClass}>{t("field_langue")}</span>
              <select value={langue} onChange={(e) => setLangue(e.target.value)} className={inputClass}>
                <option value="">{tCommon("dash")}</option>
                {LANGUES.map((l) => (
                  <option key={l} value={l}>
                    {t(`langue_${l}`)}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className={labelClass}>{t("field_source")}</span>
                <select value={source} onChange={(e) => setSource(e.target.value)} className={inputClass}>
                  <option value="">{tCommon("dash")}</option>
                  {SOURCES_CLIENT.map((x) => (
                    <option key={x} value={x}>
                      {t(`source_${x}`)}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset className="text-sm">
                <legend className={labelClass}>{t("field_etiquettes")}</legend>
                <div className="flex flex-wrap gap-2">
                  {ETIQUETTES.map((x) => {
                    const coche = etiquettes.includes(x);
                    return (
                      <label
                        key={x}
                        className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          coche ? "border-ink bg-ink text-white" : "border-black/20 bg-white text-ink hover:bg-black/5"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={coche}
                          onChange={() =>
                            setEtiquettes((v) => (coche ? v.filter((e) => e !== x) : ETIQUETTES.filter((e) => e === x || v.includes(e))))
                          }
                        />
                        {t(`etiquette_${x}`)}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </div>
          </Card>

          <Card title={t("section_documentos")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className={labelClass}>{t("field_licencia")}</span>
                <input
                  type="text"
                  value={numeroPermis}
                  onChange={(e) => setNumeroPermis(e.target.value)}
                  className={inputClass}
                />
              </label>

              <label className="block text-sm">
                <span className={labelClass}>{t("field_licencia_exp")}</span>
                <input
                  type="date"
                  value={permisExpiration}
                  onChange={(e) => setPermisExpiration(e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className={labelClass}>{t("field_cedula")}</span>
                <input
                  type="text"
                  value={cedula}
                  onChange={(e) => setCedula(e.target.value)}
                  className={inputClass}
                />
              </label>

              <label className="block text-sm">
                <span className={labelClass}>{t("field_nacionalidad")}</span>
                <input
                  type="text"
                  value={nationalite}
                  onChange={(e) => setNationalite(e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className={labelClass}>{t("field_pasaporte")}</span>
                <input
                  type="text"
                  value={passeport}
                  onChange={(e) => setPasseport(e.target.value)}
                  className={inputClass}
                />
              </label>

              <label className="block text-sm">
                <span className={labelClass}>{t("field_pasaporte_exp")}</span>
                <input
                  type="date"
                  value={passeportExpiration}
                  onChange={(e) => setPasseportExpiration(e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-5">
          <Card title={t("section_direccion")}>
            <label className="block text-sm">
              <span className={labelClass}>{t("field_direccion")}</span>
              <input
                type="text"
                value={adresse}
                onChange={(e) => setAdresse(e.target.value)}
                className={inputClass}
              />
            </label>

            <label className="block text-sm">
              <span className={labelClass}>{t("field_residencia")}</span>
              <input
                type="text"
                value={residencia}
                onChange={(e) => setResidencia(e.target.value)}
                className={inputClass}
              />
            </label>
          </Card>

          <Card title={tCommon("section_notas")}>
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
