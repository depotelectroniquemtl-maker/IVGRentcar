// Copie figée d'un contrat signé (contrats_location.contenu_fige, migration 0046).
//
// Enregistrée par la base au moment de la signature, dans la même forme que les données lues
// par la page du contrat imprimable : la page affiche cette copie à la place des données
// actuelles, pour que le contrat signé ne change plus si la réservation, le client ou le
// véhicule sont modifiés ensuite.

export type ContenuFige = {
  reservation: {
    numero: number;
    date_debut: string;
    date_fin: string;
    heure_debut: string | null;
    heure_fin: string | null;
    prix_total_usd: number | null;
    assurance: string | null;
    // Copies faites après la migration 0051 seulement.
    assurance_prix_jour_usd?: number | null;
    masquer_prix_jour: boolean | null;
    clients: {
      nom: string;
      adresse: string | null;
      telephone: string | null;
      nationalite: string | null;
      cedula: string | null;
      residencia: string | null;
      passeport: string | null;
      passeport_expiration: string | null;
      numero_permis: string | null;
      permis_expiration: string | null;
    };
    vehicules: {
      plaque: string | null;
      couleur: string | null;
      categories_vehicules: { nom: string; type: string | null } | null;
    };
  };
  contrat: {
    heure_remise: string | null;
    couleur_vehicule: string | null;
    deducible_usd: number | null;
    abono_usd: number | null;
    solde_usd: number | null;
    niveau_essence: string | null;
    accessoires: unknown;
    garant_nom: string | null;
    garant_adresse: string | null;
    garant_cedula: string | null;
    garant_telephone: string | null;
  };
};

/** Copie figée valide, ou null (contrat non signé, migration absente, contenu inattendu). */
export function lireContenuFige(valeur: unknown): ContenuFige | null {
  if (!valeur || typeof valeur !== "object") return null;
  const v = valeur as Partial<ContenuFige>;
  if (!v.reservation?.clients || !v.reservation.vehicules || !v.contrat) return null;
  return v as ContenuFige;
}
