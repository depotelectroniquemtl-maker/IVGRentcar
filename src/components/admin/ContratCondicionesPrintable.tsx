import type { getAdminTranslator } from "@/lib/admin-i18n";
import { TAUX_TAXE } from "@/lib/constants";

type ContratTranslator = Awaited<ReturnType<typeof getAdminTranslator<"admin.contratoImprimible">>>;

// Le "verso" du contrat papier — jusqu'ici jamais implémenté alors que le recto y fait
// déjà référence ("ayant déclaré avoir lu le verso de ce contrat", legal_signature). Texte
// fourni par le client, transcrit tel quel (y compris sa ponctuation d'origine côté
// espagnol) plutôt que "corrigé" : c'est un texte juridique, pas une simple chaîne d'UI.
export function ContratCondicionesPrintable({ t }: { t: ContratTranslator }) {
  // t.raw() ne fait aucune interpolation : le taux de taxe ({taux}) est inséré ici, depuis
  // la constante unique TAUX_TAXE.
  const clauses = (t.raw("condiciones_items") as string[]).map((clause) =>
    clause.replaceAll("{taux}", String(TAUX_TAXE)),
  );

  return (
    // À l'impression, le verso doit tenir sur une seule page Lettre dans les 3 langues
    // (l'espagnol est le plus long) : pas de marge intérieure en plus de @page (10 mm),
    // police à 8 pt (minimum demandé par le client), interligne et espaces resserrés.
    // Marge mesurée : l'espagnol occupe ~810 px sur ~980 px utiles.
    <div className="mx-auto w-full max-w-[680px] break-inside-avoid bg-white p-8 text-[10.5px] leading-relaxed text-black print:p-0 print:text-[8pt] print:leading-[1.45]">
      <h1 className="border-b-2 border-black pb-3 text-center text-sm font-bold uppercase print:pb-1.5">
        {t("condiciones_titulo")}
      </h1>

      <ol className="mt-4 flex flex-col gap-3 print:mt-2 print:gap-1.5">
        {clauses.map((clause, i) => (
          <li key={i} className="flex gap-2 text-justify">
            <span className="shrink-0 font-bold">{i + 1}.</span>
            <span>{clause}</span>
          </li>
        ))}
      </ol>

      <p className="mt-4 text-justify font-medium print:mt-2">{t("condiciones_cierre")}</p>
    </div>
  );
}
