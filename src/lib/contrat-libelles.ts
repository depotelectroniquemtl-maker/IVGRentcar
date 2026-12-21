// Libellés du contrat imprimé (recto), toujours en espagnol quelle que soit la langue du
// panneau : ce sont des termes du document, comme le slogan, pas du texte d'interface.
// Les textes juridiques (nota_no_devolucion, legal_garantia, legal_signature) et le verso
// restent dans es.json (admin.contratoImprimible) et sont repris mot pour mot.
export const LIBELLES_CONTRAT = {
  titulo_automovil: "CONTRATO DE ALQUILER DE AUTOMÓVIL N.º {numero}",
  titulo_quad: "CONTRATO DE ALQUILER DE CUATRIMOTO (QUAD) N.º {numero}",
  titulo_pasola: "CONTRATO DE ALQUILER DE PASOLA N.º {numero}",
  fecha: "Fecha",
  copia_cliente: "COPIA CLIENTE",
  copia_empresa: "COPIA EMPRESA",
  section_cliente: "Datos del cliente",
  section_cliente_edad: "(edad mínima: 16 años)",
  section_vehiculo: "Datos del vehículo",
  section_montos: "Montos (US$)",
  section_garante: "Datos del garante",
  section_garante_nota: "(si corresponde)",
  section_accesorios: "Accesorios entregados",
  section_accesorios_nota: "(marcar los que correspondan)",
  section_estado: "Estado del vehículo a la entrega",
  nombre: "Nombre",
  telefono: "Teléfono",
  direccion: "Dirección",
  pasaporte: "Pasaporte",
  licencia: "Licencia de conducir",
  licencia_no_requerida: "Licencia de conducir (no requerida)",
  nacionalidad: "Nacionalidad",
  residencia: "Residencia",
  cedula: "Cédula",
  vencimiento_pasaporte: "Vencimiento del pasaporte",
  vencimiento_licencia: "Vencimiento de la licencia",
  fecha_nacimiento: "Fecha de nacimiento",
  vehiculo: "Vehículo (marca y modelo)",
  placa: "Placa",
  color: "Color",
  entrega: "Entrega (fecha / hora)",
  devolucion: "Devolución prevista (fecha / hora)",
  zona_uso: "Zona de uso: alrededores de Las Terrenas",
  combustible: "Combustible a la entrega",
  precio_dia: "Precio por día",
  dias: "Días",
  precio_total: "Precio total (alquiler)",
  seguro: "Seguro",
  anticipo: "Anticipo (abono)",
  saldo: "SALDO A PAGAR",
  garantias: "Garantías (no se suman al saldo)",
  deposito_garantia: "Depósito de garantía (caución)",
  no_aplica: "No aplica",
  franquicia: "Franquicia",
  leyenda_titulo: "Marcar en el dibujo:",
  leyenda_rayon: "Rayón",
  leyenda_golpe: "Golpe (abolladura)",
  leyenda_rotura: "Rotura (vidrio, faro, etc.)",
  leyenda_pintura: "Pintura (daño)",
  vista_izquierda: "Lado izquierdo",
  vista_derecha: "Lado derecho",
  vista_superior: "Vista superior (frente a la izquierda)",
  vista_frente: "Frente",
  vista_trasera: "Parte trasera",
  observaciones: "Observaciones",
  firma_cliente: "Firma del cliente",
  firma_garante: "Firma del garante (si corresponde)",
  firma_entregado_por: "Entregado por IVJ Rentcar",
  pie_numero: "Contrato N.º {numero}",
  pie_reverso: "Las condiciones generales de alquiler se encuentran al reverso de este contrato.",
} as const;

// Titre sur une ligne, avec le numéro du contrat.
export function titreContrat(modele: "automovil" | "quad" | "pasola", numero: string): string {
  const titres = {
    automovil: LIBELLES_CONTRAT.titulo_automovil,
    quad: LIBELLES_CONTRAT.titulo_quad,
    pasola: LIBELLES_CONTRAT.titulo_pasola,
  };
  return titres[modele].replace("{numero}", numero);
}

export function mentionNumero(numero: string): string {
  return LIBELLES_CONTRAT.pie_numero.replace("{numero}", numero);
}
