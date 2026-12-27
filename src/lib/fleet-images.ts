// Mapping catégorie (nom exact en base) → photos réelles fournies par le client.
// gm-car.jpg et honda-fit.jpg ne correspondent à aucune catégorie officielle de la
// fiche tarifaire — volontairement absents.
export const FLEET_IMAGES: Record<string, string[]> = {
  Hyundai: ["/fleet/hyundai-i20.jpg"],
  Changan: ["/fleet/changan-rouge-las-terrenas-principale.jpg"],
  "Tucson 4x4": ["/fleet/hyundai-tucson-las-terrenas-principale.jpg"],
  "Chevrolet 4x4": ["/fleet/chevrolet-4x4.jpg"],
  "Suzuki XL 7 Personas": ["/fleet/suzuki-black.jpg"],
  "Quad 4 Roues 300cc": ["/fleet/quads-beach.JPG"],
  "Kia Picanto 2027": ["/fleet/kia-picanto-front.jpg"],
  "Kia Seltos 2027": ["/fleet/kia-seltos-2027-front.jpg"],
  "Pasola 175cc": ["/fleet/BWS-175-Lateral-derecho.png"],
};
