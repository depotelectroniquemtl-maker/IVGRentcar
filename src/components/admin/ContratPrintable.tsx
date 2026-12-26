import Image from "next/image";
import type { ReactNode } from "react";
import {
  NIVEAUX_ESSENCE,
  accessoiresDuModele,
  type ModeleContrat,
} from "@/lib/contrat-accessoires";
import type { getContratTranslator } from "@/lib/admin-i18n";
import { BUSINESS_RNC } from "@/lib/constants";
import { DessinVehicule, type VueVehicule } from "@/components/admin/contrat-dessins";
import { LIBELLES_CONTRAT as L, mentionNumero, titreContrat } from "@/lib/contrat-libelles";

// Recto du contrat de location IVJ : un seul composant pour les 3 modèles (automobile,
// quad, pasola), une configuration par modèle (titre, champs client, zone d'usage,
// caution, accessoires, dessins). Toujours imprimé en espagnol (libellés de
// contrat-libelles.ts, textes juridiques via getContratTranslator),
// en noir et blanc, sur une page US Letter. Trois tailles de texte seulement :
// titre (11 pt), valeurs et titres de section (8,5 pt), libellés (7 pt).
//
// Les textes juridiques (nota_no_devolucion, legal_garantia, legal_signature) sont repris
// mot pour mot. Aucun montant n'est calculé ici : tout vient de la page appelante.

export type ContratTranslator = ReturnType<typeof getContratTranslator>;

// Coordonnées propres au contrat imprimé (ne modifient pas les paramètres du site).
const ENTREPRISE = {
  raisonSociale: "IVJ Polanco Rent a Car SRL",
  gerante: "Isabel Hulmann Polanco",
  adresse: "Plaza Italia #22, Avenida Juan Pablo Duarte, Las Terrenas",
  adresseCourte: "Plaza Italia #22, Las Terrenas",
  telephone: "+1 849 205 2571",
  whatsapp: "+1 829 341 0539",
  site: "ivjrentcar.com",
};

const CONFIG: Record<
  ModeleContrat,
  { deuxRoues: boolean; zoneUsage: boolean; cautionNonApplicable: boolean }
> = {
  automovil: { deuxRoues: false, zoneUsage: false, cautionNonApplicable: false },
  quad: { deuxRoues: true, zoneUsage: true, cautionNonApplicable: false },
  pasola: { deuxRoues: true, zoneUsage: false, cautionNonApplicable: false },
};

export type ContratPrintableData = {
  modele: ModeleContrat;
  // Numéro déjà formaté : numéro de réservation (« 142 ») ou de contrat vierge (« V-0001 »).
  numero: string;
  // Copie imprimée : la case correspondante est cochée. null = contrat vierge, aucune case.
  copyLabel: "cliente" | "compania" | null;
  signatureClient: string | null;
  // Signature de la gérante (lireSignatureGerante), imprimée aussi sur les contrats vierges.
  signatureGerante: string | null;
  cliente: {
    nom: string;
    adresse: string | null;
    telephone: string | null;
    nationalite: string | null;
    cedula: string | null;
    residencia: string | null;
    passeport: string | null;
    passeportExpiration: string | null;
    numeroPermis: string | null;
    permisExpiration: string | null;
  } | null;
  vehicule: {
    categorieNom: string;
    plaque: string | null;
    couleur: string | null;
  } | null;
  reservation: {
    dateDebut: string;
    heureDebut: string | null;
    dateFin: string;
    heureFin: string | null;
    diasRentado: number;
    precioPorDia: number | null;
    // Case « Masquer le prix par jour » de la réservation : la ligne n'est pas imprimée.
    masquerPrixJour?: boolean;
    precioTotal: number | null;
    assurance: string | null;
    // Montant de l'assurance (prix par jour × jours, migration 0051), ligne « Seguro ».
    montantAssurance?: number | null;
    // Solde imprimé quand aucun contrat n'est encore enregistré.
    saldo?: number | null;
  } | null;
  contrat: {
    heureRemise: string | null;
    couleurVehicule: string | null;
    deducibleUsd: number | null;
    abonoUsd: number | null;
    soldeUsd: number | null;
    niveauEssence: string | null;
    accessoires: Record<string, boolean>;
    garantNom: string | null;
    garantAdresse: string | null;
    garantCedula: string | null;
    garantTelephone: string | null;
  } | null;
};

const MOIS_ES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

// "2026-12-21" → "21/12/2026" ; sans date : null.
function dateCourte(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const [a, m, j] = iso.slice(0, 10).split("-");
  return a && m && j ? `${j}/${m}/${a}` : iso;
}

function dateHeure(date: string | null | undefined, heure: string | null | undefined): string | null {
  const d = dateCourte(date);
  if (!d) return null;
  return heure ? `${d} · ${heure.slice(0, 5)}` : `${d} · ____ : ____`;
}

function montant(n: number | null | undefined): string | null {
  return n == null ? null : String(n);
}

// Ligne « Seguro » : montant de l'assurance, suivi des détails écrits (police, assureur).
function ligneSeguro(
  r: { assurance: string | null; montantAssurance?: number | null } | null | undefined,
): string | null {
  const m = montant(r?.montantAssurance);
  const details = r?.assurance?.trim() || null;
  if (m && details) return `${m} (${details})`;
  return m ?? details;
}

function Titre({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <h2 className="mb-[2pt] text-[8.5pt] font-bold uppercase tracking-[0.12em]">
      {children}
      {note && <span className="ml-1 font-normal normal-case tracking-normal text-[7pt]">{note}</span>}
    </h2>
  );
}

// Ligne de formulaire : libellé puis valeur imprimée (ou espace vide à remplir à la main)
// sur un trait continu. Aucune troncature : une valeur longue passe à la ligne.
function Ligne({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex min-h-[13.5pt] items-end gap-[4pt] border-b border-black/70 pb-[1pt]">
      <span className="shrink-0 text-[7pt]">{label}</span>
      <span className="min-w-0 flex-1 break-words text-[8.5pt] font-semibold">{value ?? ""}</span>
    </div>
  );
}

function LigneMontant({ label, value, gras }: { label: string; value?: string | null; gras?: boolean }) {
  return (
    <div className="flex min-h-[14pt] items-end justify-between gap-[6pt]">
      <span className={gras ? "text-[8.5pt] font-bold" : "text-[7pt]"}>{label}</span>
      <span
        className={`min-w-[70pt] border-b border-black/70 pb-[1pt] text-right text-[8.5pt] ${gras ? "font-bold" : "font-semibold"}`}
      >
        {value ?? ""}
      </span>
    </div>
  );
}

function Case({ coche }: { coche: boolean }) {
  return (
    <span className="inline-flex h-[8pt] w-[8pt] shrink-0 items-center justify-center border border-black text-[7pt] font-bold leading-none">
      {coche ? "X" : ""}
    </span>
  );
}

export function ContratPrintable({ data, t }: { data: ContratPrintableData; t: ContratTranslator }) {
  const { modele, numero, cliente, vehicule, reservation, contrat, copyLabel, signatureClient, signatureGerante } = data;
  const config = CONFIG[modele];
  const accessoires = accessoiresDuModele(modele);

  // Date du contrat = date de début de la réservation (comme la phrase « hoy día … »).
  const dateContrat = reservation?.dateDebut ?? null;
  const [anneeStr, moisStr, jourStr] = dateContrat ? dateContrat.split("-") : [];
  const dia = jourStr ? String(Number(jourStr)) : "____";
  const mes = moisStr ? MOIS_ES[Number(moisStr) - 1] : "______________";
  const anio = anneeStr ?? "______";

  const heureEntrega = contrat?.heureRemise ?? reservation?.heureDebut ?? null;
  const vues: { vue: VueVehicule; label: string; classe: string }[] = [
    { vue: "izquierda", label: L.vista_izquierda, classe: "h-[45pt] w-[127pt]" },
    { vue: "derecha", label: L.vista_derecha, classe: "h-[45pt] w-[127pt]" },
    { vue: "superior", label: L.vista_superior, classe: "h-[50pt] w-[127pt]" },
    { vue: "frente", label: L.vista_frente, classe: "h-[45pt] w-[69pt]" },
    { vue: "trasera", label: L.vista_trasera, classe: "h-[45pt] w-[69pt]" },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[816px] flex-col bg-white p-8 font-sans text-[8.5pt] leading-tight text-black print:h-[259mm] print:max-w-none print:p-0">
      {/* En-tête */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col items-start">
          <Image
            src="/logo.png"
            alt="IVJ Rentcar"
            width={160}
            height={51}
            className="h-[32pt] w-auto grayscale"
            priority
          />
          <p className="mt-[2pt] text-[7pt] tracking-[0.18em]">TU CONFIANZA EN EL VOLANTE</p>
        </div>
        <div className="text-right text-[7pt] leading-snug">
          <p className="text-[8.5pt] font-bold">{ENTREPRISE.raisonSociale}</p>
          <p>
            RNC {BUSINESS_RNC} · {ENTREPRISE.gerante}
          </p>
          <p>{ENTREPRISE.adresse}</p>
          <p>
            Tel. {ENTREPRISE.telephone} · WhatsApp {ENTREPRISE.whatsapp}
          </p>
        </div>
      </header>

      <div className="mt-[4pt] flex items-end justify-between gap-4 border-b-[1.5pt] border-black pb-[3pt]">
        <h1 className="whitespace-nowrap text-[11pt] font-bold">{titreContrat(modele, numero)}</h1>
        <div className="flex flex-col items-end gap-[2pt]">
          <p className="whitespace-nowrap">
            <span className="text-[7pt]">{L.fecha}: </span>
            <span className="font-semibold">{dateCourte(dateContrat) ?? "____ / ____ / ______"}</span>
          </p>
          <div className="flex gap-[10pt] text-[7pt]">
            <span className="flex items-center gap-[3pt]">
              <Case coche={copyLabel === "cliente"} /> {L.copia_cliente}
            </span>
            <span className="flex items-center gap-[3pt]">
              <Case coche={copyLabel === "compania"} /> {L.copia_empresa}
            </span>
          </div>
        </div>
      </div>

      {/* A — Datos del cliente */}
      <section className="mt-[6pt]">
        <Titre note={config.deuxRoues ? L.section_cliente_edad : undefined}>
          {L.section_cliente}
        </Titre>
        <div className="grid grid-cols-2 gap-x-[18pt]">
          <Ligne label={L.nombre} value={cliente?.nom} />
          <Ligne label={L.nacionalidad} value={cliente?.nationalite} />
          <Ligne label={L.telefono} value={cliente?.telephone} />
          <Ligne label={L.residencia} value={cliente?.residencia} />
          <Ligne label={L.direccion} value={cliente?.adresse} />
          <Ligne label={L.cedula} value={cliente?.cedula} />
          <Ligne label={L.pasaporte} value={cliente?.passeport} />
          <Ligne
            label={L.vencimiento_pasaporte}
            value={dateCourte(cliente?.passeportExpiration)}
          />
          {config.deuxRoues ? (
            <>
              {/* Aucune date de naissance en base : toujours à remplir à la main. */}
              <Ligne label={L.fecha_nacimiento} />
              <Ligne label={L.licencia_no_requerida} value={cliente?.numeroPermis} />
            </>
          ) : (
            <>
              <Ligne label={L.licencia} value={cliente?.numeroPermis} />
              <Ligne
                label={L.vencimiento_licencia}
                value={dateCourte(cliente?.permisExpiration)}
              />
            </>
          )}
        </div>
      </section>

      {/* B — Datos del vehículo  |  C — Montos */}
      <div className="mt-[4pt] grid grid-cols-[1fr_200pt] gap-x-[18pt]">
        <section>
          <Titre>{L.section_vehiculo}</Titre>
          <Ligne label={L.vehiculo} value={vehicule?.categorieNom} />
          <Ligne label={L.placa} value={vehicule?.plaque} />
          <Ligne label={L.color} value={contrat?.couleurVehicule ?? vehicule?.couleur} />
          <Ligne label={L.entrega} value={dateHeure(reservation?.dateDebut, heureEntrega)} />
          <Ligne
            label={L.devolucion}
            value={dateHeure(reservation?.dateFin, reservation?.heureFin)}
          />
          {config.zoneUsage && (
            <div className="flex min-h-[14pt] items-end border-b border-black/70 pb-[1pt] text-[7pt]">
              {L.zona_uso}
            </div>
          )}

          <p className="mt-[3pt] text-[7pt]">{L.combustible}</p>
          <div className="relative mx-[6pt] mb-[2pt] mt-[4pt] flex items-center justify-between">
            <div className="absolute inset-x-0 top-1/2 h-px bg-black" />
            {NIVEAUX_ESSENCE.map((n) => {
              const marque = n === contrat?.niveauEssence;
              return (
                <span
                  key={n}
                  className={`relative z-10 flex h-[17pt] w-[17pt] items-center justify-center rounded-full border border-black text-[7pt] font-bold ${
                    marque ? "bg-black text-white" : "bg-white"
                  }`}
                >
                  {n}
                </span>
              );
            })}
          </div>
        </section>

        <section>
          <Titre>{L.section_montos}</Titre>
          <div className="border border-black px-[6pt] py-[3pt]">
            {!reservation?.masquerPrixJour && (
              <LigneMontant label={L.precio_dia} value={montant(reservation?.precioPorDia)} />
            )}
            <LigneMontant
              label={L.dias}
              value={reservation ? String(reservation.diasRentado) : null}
            />
            <LigneMontant label={L.precio_total} value={montant(reservation?.precioTotal)} />
            <LigneMontant label={L.seguro} value={ligneSeguro(reservation)} />
            <LigneMontant label={L.anticipo} value={montant(contrat?.abonoUsd)} />
            <div className="mt-[2pt] border-t border-black pt-[1pt]">
              <LigneMontant label={L.saldo} value={montant(contrat ? contrat.soldeUsd : reservation?.saldo)} gras />
            </div>
          </div>
          <div className="mt-[4pt] border border-black px-[6pt] py-[3pt]">
            <p className="text-[7pt] font-bold">{L.garantias}</p>
            {/* Caution : jamais pré-remplie avec reservations.caution_usd (souvent l'avance) ;
                jamais additionnée au solde. Pasola : caution de 200 US$ (client, 25 déc. 2026), écrite à la main comme pour les autres modèles. */}
            <LigneMontant
              label={L.deposito_garantia}
              value={config.cautionNonApplicable ? L.no_aplica : null}
              gras={false}
            />
            <LigneMontant label={L.franquicia} value={montant(contrat?.deducibleUsd)} />
          </div>
        </section>
      </div>

      {/* D — Datos del garante */}
      <section className="mt-[4pt]">
        <Titre note={L.section_garante_nota}>{L.section_garante}</Titre>
        <div className="grid grid-cols-2 gap-x-[18pt]">
          <Ligne label={L.nombre} value={contrat?.garantNom} />
          <Ligne label={L.telefono} value={contrat?.garantTelephone} />
          <Ligne label={L.cedula} value={contrat?.garantCedula} />
          <Ligne label={L.direccion} value={contrat?.garantAdresse} />
        </div>
      </section>

      {/* E — Accesorios entregados */}
      <section className="mt-[4pt]">
        <Titre note={L.section_accesorios_nota}>{L.section_accesorios}</Titre>
        <div className="grid grid-cols-4 gap-x-[10pt] gap-y-[1.5pt]">
          {accessoires.map((item) => (
            <span key={item.key} className="flex items-center gap-[4pt] text-[7pt]">
              <Case coche={Boolean(contrat?.accessoires?.[item.key])} />
              {"impression" in item ? item.impression : item.label}
            </span>
          ))}
        </div>
      </section>

      {/* F — Estado del vehículo a la entrega */}
      <section className="mt-[4pt]">
        <Titre>{L.section_estado}</Titre>
        {/* Cinq vues sur une ligne, pleine largeur ; légende encadrée en dessous. */}
        <div className="flex items-end justify-between gap-[6pt]">
          {vues.map(({ vue, label, classe }) => (
            <figure key={vue} className="flex flex-col items-center">
              <DessinVehicule modele={modele} vue={vue} className={classe} />
              <figcaption className="mt-[1pt] whitespace-nowrap text-[7pt]">{label}</figcaption>
            </figure>
          ))}
        </div>
        <div className="mt-[4pt] flex flex-wrap items-center gap-x-[12pt] gap-y-[2pt] border border-black px-[6pt] py-[3pt] text-[7pt]">
          <span className="font-bold">{L.leyenda_titulo}</span>
          {(
            [
              ["X", L.leyenda_rayon],
              ["O", L.leyenda_golpe],
              ["#", L.leyenda_rotura],
              ["P", L.leyenda_pintura],
            ] as const
          ).map(([signe, texte]) => (
            <span key={signe} className="flex items-center gap-[4pt]">
              <span className="inline-flex h-[10pt] w-[10pt] items-center justify-center border border-black font-bold">
                {signe}
              </span>
              {texte}
            </span>
          ))}
        </div>
        <Ligne label={`${L.observaciones}:`} />
        <div className="min-h-[13.5pt] border-b border-black/70" />
      </section>

      {/* G — Déclaration (textes existants, mot pour mot) */}
      <section className="mt-[4pt] border border-black px-[8pt] py-[3pt]">
        <p className="text-center text-[8.5pt] font-bold">{t("nota_no_devolucion")}</p>
        <p className="mt-[3pt] text-justify text-[7pt] leading-tight">{t("legal_garantia")}</p>
        <p className="mt-[2pt] text-justify text-[7pt] leading-tight">
          {t.rich("legal_signature", {
            b: (chunks: ReactNode) => <strong>{chunks}</strong>,
            dia,
            mes,
            anio,
          })}
        </p>
      </section>

      {/* Signatures */}
      <div className="mt-[4pt] grid grid-cols-3 gap-[18pt] text-center">
        {[
          { label: L.firma_cliente, imagen: signatureClient, nombre: null },
          { label: L.firma_garante, imagen: null, nombre: null },
          // Signature de la gérante : lue en base (accès réservé), imprimée sur tous les
          // contrats, y compris les contrats vierges.
          {
            label: L.firma_entregado_por,
            imagen: signatureGerante,
            nombre: ENTREPRISE.gerante,
          },
        ].map(({ label, imagen, nombre }) => (
          <div key={label} className="flex flex-col">
            <div className="flex h-[26pt] items-end justify-center border-b border-black">
              {imagen && (
                // eslint-disable-next-line @next/next/no-img-element -- data URI (signature écran ou signature de la gérante)
                <img src={imagen} alt="" className="max-h-[24pt] object-contain" />
              )}
            </div>
            <p className="mt-[2pt] text-[7pt]">{label}</p>
            {nombre && <p className="text-[7pt]">{nombre}</p>}
          </div>
        ))}
      </div>

      {/* Pied de page */}
      <footer className="mt-auto border-t border-black pt-[3pt] text-center text-[7pt] print:pt-[3pt]">
        <p>
          {ENTREPRISE.raisonSociale} · RNC {BUSINESS_RNC} · {ENTREPRISE.adresseCourte} · {ENTREPRISE.site} ·{" "}
          {mentionNumero(numero)}
        </p>
        <p className="italic">{L.pie_reverso}</p>
      </footer>
    </div>
  );
}
