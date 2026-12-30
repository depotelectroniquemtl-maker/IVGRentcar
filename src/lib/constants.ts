// Coordonnées réelles du client, reprises de la fiche tarifaire fournie.
export const WHATSAPP_NUMBER = "18492052571"; // +1 849 205 25 71, sans espaces ni "+"
// Pays écrit en toutes lettres (demande du client, 30 déc. 2026 : plus de « R.D. »), dans la
// langue de la page. BUSINESS_ADDRESS (espagnol) reste pour les documents admin (reçu).
const BUSINESS_STREET = "Plaza Italia #22, Avenida Juan Pablo Duarte, Las Terrenas";
const COUNTRY_BY_LOCALE: Record<string, string> = {
  es: "República Dominicana",
  en: "Dominican Republic",
  fr: "République dominicaine",
};
export function businessAddress(locale: string): string {
  return `${BUSINESS_STREET}, ${COUNTRY_BY_LOCALE[locale] ?? COUNTRY_BY_LOCALE.es}`;
}
export const BUSINESS_ADDRESS = businessAddress("es");
// Affichage lisible du même numéro (« +1 849 205 2571 ») ; les liens wa.me / tel: gardent le
// format international sans espaces (WHATSAPP_NUMBER).
const formatPhoneDisplay = (n: string) =>
  `+${n.slice(0, 1)} ${n.slice(1, 4)} ${n.slice(4, 7)} ${n.slice(7)}`;
export const PHONE_DISPLAY = formatPhoneDisplay(WHATSAPP_NUMBER);

// Deuxième téléphone général (+1 514 994 7652), affiché dans le pied de page sous le premier.
export const WHATSAPP_NUMBER_2 = "15149947652";
export const PHONE_2_DISPLAY = formatPhoneDisplay(WHATSAPP_NUMBER_2);
export const BUSINESS_NAME = "IVJ Rentcar";
// RNC (numéro fiscal dominicain) de IVJ Polanco Rent a Car SRL, affiché en haut du contrat.
// Le même numéro est écrit en dur dans les Mentions légales (src/messages/*.json).
export const BUSINESS_RNC = "132-87003-4";

// Fiche Google : valeurs statiques saisies à la main (note sur 5, nombre d'avis). À mettre à
// jour ici quand les avis changent. Affichées par GoogleReviews ; jamais dans le JSON-LD.
export const GOOGLE_RATING = 4.9;
export const GOOGLE_REVIEWS_COUNT = 20;
export const GOOGLE_MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=IVJ%20Rentcar%20Las%20Terrenas&query_place_id=ChIJU1vGf-77ro4RIzLeBzA-Ep4";
export const BUSINESS_EMAIL = "contact@ivjrentcar.com";

// Taux de la taxe exigée par le Gouvernement, en pourcentage. Seule source du chiffre affiché
// dans la clause des conditions du contrat (« {taux} » dans condiciones_items, fr/es/en).
// Aucun calcul de prix n'ajoute cette taxe : c'est un texte contractuel.
export const TAUX_TAXE = 18;

// Domaine canonique du site public — utilisé par les metadata (canonical/hreflang/OG),
// robots.txt, sitemap.xml et le balisage JSON-LD, tous regroupés sur cette seule source.
export const SITE_URL = "https://ivjrentcar.com";

// Identifiant JSON-LD de l'entreprise (LocalBusiness) : les pages produit s'y rattachent.
export const BUSINESS_ID = `${SITE_URL}/#business`;

export function whatsappUrl(message?: string) {
  const base = `https://wa.me/${WHATSAPP_NUMBER}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

// Numéro WhatsApp des boutons de contact du site public (fiches, flotte, réservation,
// conditions, aéroport) : le seul numéro WhatsApp de l'entreprise, +1 829 341 0539 (identique à
// WHATSAPP_FLOATING_NUMBER). WHATSAPP_NUMBER et WHATSAPP_NUMBER_2 sont des téléphones (appel).
export const WHATSAPP_CONTACT_NUMBER = "18293410539";
export const WHATSAPP_CONTACT_DISPLAY = formatPhoneDisplay(WHATSAPP_CONTACT_NUMBER);

export function whatsappContactUrl(message?: string) {
  const base = `https://wa.me/${WHATSAPP_CONTACT_NUMBER}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

// Numéro du bouton WhatsApp vert flottant, de sa fenêtre de bienvenue et du bouton noir du menu
// (+1 829 341 0539), distinct des autres boutons de contact (WHATSAPP_CONTACT_NUMBER).
export const WHATSAPP_FLOATING_NUMBER = "18293410539";

// Affichage lisible du même numéro (« +1 829 341 0539 »), pour la page Contact.
export const WHATSAPP_FLOATING_DISPLAY = formatPhoneDisplay(WHATSAPP_FLOATING_NUMBER);

export function whatsappFloatingUrl(message?: string) {
  const base = `https://wa.me/${WHATSAPP_FLOATING_NUMBER}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

// Fiche Google Maps (identifiant 0x8eaefbee7fc65b53:0x9e123e3007de3223) : coordonnées lues sur
// la fiche elle-même, horaires identiques à ceux de la fiche (lundi à samedi, dimanche fermé).
export const BUSINESS_GEO = { latitude: 19.3119707, longitude: -69.5429003 };
export const BUSINESS_HOURS = {
  days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  opens: "09:00",
  closes: "19:00",
};
export const FACEBOOK_URL = "https://www.facebook.com/profile.php?id=61574743263900";
// Compte Instagram de l'entreprise (@rentcar.ivj.lasterrenas), dont la bio renvoie vers ivjrentcar.com.
export const INSTAGRAM_URL = "https://www.instagram.com/rentcar.ivj.lasterrenas/";
// Lien permanent de la fiche Google (identifiant CID = partie droite de 0x…:0x9e123e3007de3223 en
// décimal). Sert aux moteurs et aux assistants IA à relier le site à la fiche Google.
export const GOOGLE_MAPS_CID_URL = "https://maps.google.com/?cid=11390234783584760355";
// Code postal de Las Terrenas, tel qu'affiché sur la fiche Google.
export const BUSINESS_POSTAL_CODE = "32000";
