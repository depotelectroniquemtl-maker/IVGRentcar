// Libellé d'un véhicule pour l'affichage dans l'administration.
//
// Règle : la plaque d'immatriculation ne sert qu'au contrat de location (et à la fiche du
// véhicule, où on la saisit). Partout ailleurs dans l'administration, un véhicule est
// désigné par son nom commercial (nom de la catégorie).
//
// Exception : les quads « Quad 4 Roues 300cc » sont plusieurs unités du même nom. Leur
// champ « plaque » contient aujourd'hui leur nom d'unité (Quad A, Quad B…), seul moyen de
// les distinguer : pour cette catégorie uniquement, ce champ est affiché comme nom d'unité.
//
// Ne pas utiliser dans les contrats (ContratPrintable, contrat/*) ni sur la fiche véhicule :
// ils gardent leur propre libellé avec la plaque. Affichage seulement : les requêtes, tris,
// identifiants et valeurs des sélecteurs ne dépendent pas de cette fonction.

export const CATEGORIE_QUAD_UNITES = "Quad 4 Roues 300cc";

const SEPARATEUR = " · ";

type Source = {
  categorie: string | null | undefined;
  plaque: string | null | undefined;
};

/** Nom d'unité affichable (quads uniquement), sinon null. */
export function uniteVehiculeAdmin({ categorie, plaque }: Source): string | null {
  const unite = plaque?.trim();
  return categorie === CATEGORIE_QUAD_UNITES && unite ? unite : null;
}

/**
 * Libellé complet : « Quad 4 Roues 300cc · Quad A » pour un quad, le nom commercial seul
 * pour tout autre véhicule. `repli` est affiché si la catégorie est inconnue.
 */
export function libelleVehiculeAdmin(source: Source, repli = "—"): string {
  const nom = source.categorie?.trim() || repli;
  const unite = uniteVehiculeAdmin(source);
  return unite ? `${nom}${SEPARATEUR}${unite}` : nom;
}

/** Libellé court (place réduite) : « Quad A » pour un quad, le nom commercial sinon. */
export function libelleVehiculeAdminCourt(source: Source, repli = "—"): string {
  return uniteVehiculeAdmin(source) ?? (source.categorie?.trim() || repli);
}
