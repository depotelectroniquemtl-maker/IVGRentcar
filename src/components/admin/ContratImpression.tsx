import { ContratPrintable, type ContratPrintableData, type ContratTranslator } from "@/components/admin/ContratPrintable";
import { ContratCondicionesPrintable } from "@/components/admin/ContratCondicionesPrintable";

// Suite de pages imprimées d'un contrat, commune aux contrats liés à une réservation et
// aux contrats vierges : recto + verso par copie, chacun sur sa page.
// - Contrat lié : copie client (recto, verso) puis copie entreprise (recto, verso).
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

  return (
    <div className="flex flex-col gap-8 print:gap-0">
      {copies.map((copyLabel, i) => (
        <div key={copyLabel ?? "vierge"} className="flex flex-col gap-8 print:gap-0">
          <div className="break-inside-avoid shadow-sm print:break-after-page print:shadow-none">
            <ContratPrintable data={{ ...data, copyLabel }} t={t} />
          </div>
          <div
            className={`break-inside-avoid shadow-sm print:shadow-none ${i < copies.length - 1 ? "print:break-after-page" : ""}`}
          >
            <ContratCondicionesPrintable t={t} numero={data.numero} />
          </div>
        </div>
      ))}
    </div>
  );
}
