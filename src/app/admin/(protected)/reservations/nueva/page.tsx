import { createClient } from "@/lib/supabase/server";
import { getAdminTranslator } from "@/lib/admin-i18n";
import { ReservationForm } from "@/components/admin/ReservationForm";

export default async function NuevaReservaPage({
  searchParams,
}: {
  searchParams: Promise<{
    client_id?: string;
    vehicule_id?: string;
    date_debut?: string;
    date_fin?: string;
    heure_debut?: string;
    heure_fin?: string;
    lieu?: string;
    prix?: string;
    demande_id?: string;
    demande_nom?: string;
    demande_whatsapp?: string;
    categorie_id?: string;
    quantite?: string;
    rang?: string;
  }>;
}) {
  const params = await searchParams;
  // Entiers de 1 à 20 seulement (paramètres d'adresse : jamais dignes de confiance).
  const entier = (v: string | undefined) => {
    const n = v ? Number(v) : NaN;
    return Number.isInteger(n) && n >= 1 && n <= 20 ? n : undefined;
  };
  const supabase = createClient();
  const t = await getAdminTranslator("admin.reservations");
  const tCommon = await getAdminTranslator("admin.common");

  const [{ data: clients }, { data: vehicules }] = await Promise.all([
    supabase.from("clients").select("id, nom").order("nom"),
    supabase
      .from("vehicules")
      .select("id, plaque, categorie_id, etat_operationnel, categories_vehicules(nom)")
      .eq("actif", true)
      .order("plaque"),
  ]);

  const vehiculesFormatted = (vehicules ?? []).map((v) => ({
    id: v.id,
    plaque: v.plaque,
    categorie_id: v.categorie_id,
    categorie_nom: v.categories_vehicules?.nom ?? tCommon("dash"),
    etat_operationnel: v.etat_operationnel,
  }));

  return (
    <ReservationForm
      // Demande de plusieurs unités : formulaire remonté à neuf pour chaque réservation (unités
      // libres relues, unité suivante présélectionnée).
      key={`${params.demande_id ?? ""}-${params.rang ?? "1"}`}
      title={t("new")}
      clients={clients ?? []}
      vehicules={vehiculesFormatted}
      prefill={{
        clientId: params.client_id,
        vehiculeId: params.vehicule_id,
        dateDebut: params.date_debut,
        dateFin: params.date_fin,
        heureDebut: params.heure_debut,
        heureFin: params.heure_fin,
        lieu: params.lieu,
        prixEstime: params.prix ? Number(params.prix) : undefined,
        demandeId: params.demande_id,
        demandeNom: params.demande_nom,
        demandeWhatsapp: params.demande_whatsapp,
        categorieId: params.categorie_id,
        quantite: entier(params.quantite),
        rang: entier(params.rang),
      }}
    />
  );
}
