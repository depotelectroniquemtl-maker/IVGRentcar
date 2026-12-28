import { ContratPrintable, type ContratPrintableData, type ContratTranslator } from "@/components/admin/ContratPrintable";
import { ContratCondicionesPrintable } from "@/components/admin/ContratCondicionesPrintable";

// Suite de pages imprimées d'un contrat, commune aux contrats liés à une réservation et
// aux contrats vierges : recto + verso par copie, chacun sur sa page.
// - Contrat lié : copie client (recto, verso) puis copie entreprise (recto seul : le verso
//   des conditions ne sert qu'au client, l'entreprise ne l'imprime pas).
// - Contrat vierge : un seul recto (aucune case de copie cochée) + verso.
export function ContratImpression({
  data,
  t,
  vierge = false,
}: {
  data: Omit<ContratPrintableData, "copyLabel">;
  t: ContratTranslator;
  vierge?: boolean;
}) {
  const copies: ContratPrintableData["copyLabel"][] = vierge ? [null] : ["cliente", "compania"];

  // Pages dans l'ordre d'impression ; chacune sauf la dernière force un saut de page.
  const pages = copies.flatMap((copyLabel) => {
    const cle = copyLabel ?? "vierge";
    const recto = <ContratPrintable data={{ ...data, copyLabel }} t={t} />;
    if (copyLabel === "compania") return [{ cle: `${cle}-recto`, contenu: recto }];
    return [
      { cle: `${cle}-recto`, contenu: recto },
      { cle: `${cle}-verso`, contenu: <ContratCondicionesPrintable t={t} numero={data.numero} /> },
    ];
  });

  return (
    <div className="flex flex-col gap-8 print:gap-0">
      {pages.map((page, i) => (
        <div
          key={page.cle}
          className={`break-inside-avoid shadow-sm print:shadow-none ${i < pages.length - 1 ? "print:break-after-page" : ""}`}
        >
          {page.contenu}
        </div>
      ))}
    </div>
  );
}
