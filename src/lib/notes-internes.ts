// Notes internes signalées par un point violet dans les listes admin (Réservations, Clients).
// Seules comptent reservations.notes et clients.notes ; une note vide ou faite seulement
// d'espaces ne compte pas.
export function noteRemplie(texte: string | null | undefined): texte is string {
  return typeof texte === "string" && texte.trim().length > 0;
}
