import type { ReactNode } from "react";
import type { ModeleContrat } from "@/lib/contrat-accessoires";

// Dessins d'inspection du contrat imprimé : traits noirs simples, intégrés au code (aucune
// image externe), pour marquer à la main rayures, coups, casse et peinture. Cinq vues par
// modèle : côté gauche, côté droit (miroir du gauche), dessus (avant à gauche), avant, arrière.
export type VueVehicule = "izquierda" | "derecha" | "superior" | "frente" | "trasera";

type Dessin = { viewBox: string; trace: ReactNode };

// Rendu côté gauche, avant du véhicule à gauche.
const AUTO_COTE: Dessin = {
  viewBox: "0 0 220 90",
  trace: (
    <>
      <path d="M8 62 L8 46 Q10 40 22 38 L58 34 L82 14 Q86 11 94 11 L150 11 Q158 11 164 16 L186 34 L206 38 Q214 40 214 48 L214 62 Z" />
      <path d="M62 34 L86 16 L118 16 L118 34 Z" />
      <path d="M124 16 L150 16 Q156 16 160 20 L174 34 L124 34 Z" />
      <path d="M121 34 L121 62" />
      <path d="M92 40 L104 40 M146 40 L158 40" />
      <circle cx="52" cy="66" r="15" fill="white" />
      <circle cx="52" cy="66" r="6" />
      <circle cx="172" cy="66" r="15" fill="white" />
      <circle cx="172" cy="66" r="6" />
      <path d="M8 48 L16 48 M206 46 L214 46" />
    </>
  ),
};

const AUTO_DESSUS: Dessin = {
  viewBox: "0 0 220 100",
  trace: (
    <>
      <rect x="8" y="14" width="204" height="72" rx="20" />
      <path d="M56 20 Q50 50 56 80 L74 74 Q70 50 74 26 Z" />
      <rect x="78" y="26" width="76" height="48" rx="6" />
      <path d="M160 26 Q166 50 160 74 L174 78 Q178 50 174 22 Z" />
      <path d="M62 14 L62 8 L70 8 M62 86 L62 92 L70 92" />
      <path d="M12 26 L22 22 M12 74 L22 78 M208 30 L200 26 M208 70 L200 74" />
    </>
  ),
};

const AUTO_AVANT: Dessin = {
  viewBox: "0 0 120 90",
  trace: (
    <>
      <path d="M10 70 L10 50 Q12 42 20 40 L30 18 Q32 14 38 14 L82 14 Q88 14 90 18 L100 40 Q108 42 110 50 L110 70 Z" />
      <path d="M32 38 L40 20 L80 20 L88 38 Z" />
      <rect x="16" y="46" width="16" height="8" rx="3" />
      <rect x="88" y="46" width="16" height="8" rx="3" />
      <rect x="40" y="48" width="40" height="10" rx="2" />
      <rect x="44" y="62" width="32" height="6" />
      <rect x="14" y="70" width="14" height="10" rx="2" />
      <rect x="92" y="70" width="14" height="10" rx="2" />
      <path d="M8 38 L2 34 L2 40 Z M112 38 L118 34 L118 40 Z" />
    </>
  ),
};

const AUTO_ARRIERE: Dessin = {
  viewBox: "0 0 120 90",
  trace: (
    <>
      <path d="M10 70 L10 50 Q12 42 20 40 L30 18 Q32 14 38 14 L82 14 Q88 14 90 18 L100 40 Q108 42 110 50 L110 70 Z" />
      <path d="M34 36 L41 20 L79 20 L86 36 Z" />
      <rect x="14" y="44" width="18" height="10" rx="2" />
      <rect x="88" y="44" width="18" height="10" rx="2" />
      <rect x="44" y="50" width="32" height="12" rx="1" />
      <path d="M10 64 L110 64" />
      <rect x="14" y="70" width="14" height="10" rx="2" />
      <rect x="92" y="70" width="14" height="10" rx="2" />
    </>
  ),
};

const QUAD_COTE: Dessin = {
  viewBox: "0 0 220 90",
  trace: (
    <>
      <path d="M20 46 Q30 32 56 32 L78 34 L96 26 L150 26 L168 34 L196 34 Q206 36 206 46" />
      <path d="M20 46 L40 46 M70 46 L150 46 M184 46 L206 46" />
      <path d="M96 26 L104 16 L150 16 L156 26" />
      <path d="M70 32 L64 14 M58 12 L72 10" />
      <path d="M86 46 L94 62 L140 62 L148 46" />
      <circle cx="56" cy="62" r="20" fill="white" />
      <circle cx="56" cy="62" r="8" />
      <circle cx="168" cy="62" r="20" fill="white" />
      <circle cx="168" cy="62" r="8" />
      <path d="M180 26 L206 26 L206 32" />
    </>
  ),
};

const QUAD_DESSUS: Dessin = {
  viewBox: "0 0 220 100",
  trace: (
    <>
      <rect x="24" y="4" width="40" height="18" rx="4" />
      <rect x="24" y="78" width="40" height="18" rx="4" />
      <rect x="156" y="4" width="40" height="18" rx="4" />
      <rect x="156" y="78" width="40" height="18" rx="4" />
      <path d="M14 30 Q14 24 26 24 L70 24 L84 34 L150 34 L160 24 L200 24 Q208 24 208 30 L208 70 Q208 76 200 76 L160 76 L150 66 L84 66 L70 76 L26 76 Q14 76 14 70 Z" />
      <rect x="100" y="38" width="46" height="24" rx="8" />
      <path d="M80 20 L80 80 M74 20 L86 20 M74 80 L86 80" />
      <path d="M168 34 L200 34 M168 50 L200 50 M168 66 L200 66 M184 30 L184 70" />
    </>
  ),
};

const QUAD_AVANT: Dessin = {
  viewBox: "0 0 120 90",
  trace: (
    <>
      <rect x="4" y="44" width="22" height="40" rx="5" />
      <rect x="94" y="44" width="22" height="40" rx="5" />
      <path d="M26 54 L40 34 L80 34 L94 54" />
      <path d="M30 34 Q30 26 40 26 L80 26 Q90 26 90 34" />
      <path d="M40 44 L80 44 L80 60 L40 60 Z" />
      <rect x="50" y="36" width="20" height="6" rx="2" />
      <path d="M22 12 L44 18 L76 18 L98 12 M60 18 L60 26" />
      <path d="M44 60 L44 74 L76 74 L76 60" />
    </>
  ),
};

const QUAD_ARRIERE: Dessin = {
  viewBox: "0 0 120 90",
  trace: (
    <>
      <rect x="4" y="44" width="22" height="40" rx="5" />
      <rect x="94" y="44" width="22" height="40" rx="5" />
      <path d="M26 54 L36 32 L84 32 L94 54" />
      <path d="M30 24 L90 24 L90 32 L30 32 Z M42 24 L42 32 M60 24 L60 32 M78 24 L78 32" />
      <rect x="50" y="40" width="20" height="6" rx="2" />
      <rect x="46" y="50" width="28" height="12" rx="1" />
      <path d="M40 66 L80 66 L80 74 L40 74 Z" />
      <path d="M50 14 L60 8 L70 14" />
    </>
  ),
};

const PASOLA_COTE: Dessin = {
  viewBox: "0 0 220 90",
  trace: (
    <>
      <circle cx="44" cy="66" r="16" fill="white" />
      <circle cx="44" cy="66" r="6" />
      <circle cx="170" cy="66" r="16" fill="white" />
      <circle cx="170" cy="66" r="6" />
      <path d="M44 66 L60 22" />
      <path d="M52 12 L66 12 M60 12 L60 22" />
      <path d="M62 22 Q74 30 72 60 L130 60 Q150 58 150 46" />
      <path d="M118 46 L190 46 Q200 46 198 56 L190 60 L186 60" />
      <path d="M120 46 Q122 34 140 34 L176 34 Q186 34 184 46" />
      <path d="M180 34 L196 34 L196 24 L180 24 Z" />
      <path d="M30 52 Q44 42 58 52" />
    </>
  ),
};

const PASOLA_DESSUS: Dessin = {
  viewBox: "0 0 220 100",
  trace: (
    <>
      <path d="M38 22 L38 78 M32 22 L44 22 M32 78 L44 78" />
      <path d="M26 44 L26 56 M26 50 L38 50" />
      <path d="M44 38 Q50 34 60 36 L190 40 Q200 42 200 50 Q200 58 190 60 L60 64 Q50 66 44 62 Z" />
      <rect x="120" y="40" width="60" height="20" rx="8" />
      <rect x="184" y="38" width="22" height="24" rx="3" />
      <path d="M70 42 L110 44 M70 58 L110 56" />
    </>
  ),
};

const PASOLA_AVANT: Dessin = {
  viewBox: "0 0 120 90",
  trace: (
    <>
      <rect x="52" y="62" width="16" height="26" rx="6" />
      <path d="M40 66 Q40 30 60 26 Q80 30 80 66 Z" />
      <path d="M48 40 L72 40 L68 52 L52 52 Z" />
      <path d="M16 18 L104 18 M60 18 L60 26" />
      <path d="M26 18 L22 6 M94 18 L98 6" />
      <ellipse cx="22" cy="5" rx="6" ry="3" />
      <ellipse cx="98" cy="5" rx="6" ry="3" />
      <path d="M44 60 L76 60" />
    </>
  ),
};

const PASOLA_ARRIERE: Dessin = {
  viewBox: "0 0 120 90",
  trace: (
    <>
      <rect x="52" y="64" width="16" height="24" rx="6" />
      <path d="M36 30 L84 30 L80 60 L40 60 Z" />
      <rect x="38" y="10" width="44" height="18" rx="3" />
      <rect x="48" y="36" width="24" height="6" rx="2" />
      <rect x="48" y="46" width="24" height="10" rx="1" />
      <path d="M16 22 L36 26 M104 22 L84 26" />
    </>
  ),
};

const DESSINS: Record<ModeleContrat, Record<"cote" | "superior" | "frente" | "trasera", Dessin>> = {
  automovil: { cote: AUTO_COTE, superior: AUTO_DESSUS, frente: AUTO_AVANT, trasera: AUTO_ARRIERE },
  quad: { cote: QUAD_COTE, superior: QUAD_DESSUS, frente: QUAD_AVANT, trasera: QUAD_ARRIERE },
  pasola: { cote: PASOLA_COTE, superior: PASOLA_DESSUS, frente: PASOLA_AVANT, trasera: PASOLA_ARRIERE },
};

export function DessinVehicule({
  modele,
  vue,
  className,
}: {
  modele: ModeleContrat;
  vue: VueVehicule;
  className?: string;
}) {
  const jeu = DESSINS[modele];
  const dessin =
    vue === "izquierda" || vue === "derecha" ? jeu.cote : jeu[vue];
  const [, , largeur] = dessin.viewBox.split(" ").map(Number);

  return (
    <svg
      viewBox={dessin.viewBox}
      className={className}
      fill="none"
      stroke="black"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Côté droit : miroir du côté gauche (l'avant passe à droite). */}
      <g transform={vue === "derecha" ? `translate(${largeur} 0) scale(-1 1)` : undefined}>
        {dessin.trace}
      </g>
    </svg>
  );
}
