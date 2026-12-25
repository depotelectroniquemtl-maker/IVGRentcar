import Image from "next/image";
import { Link } from "@/i18n/navigation";
import type { Block, Inline } from "@/lib/blog";

// Rendu du corps d'un article de blogue (voir src/lib/blog.ts pour la syntaxe acceptée).
// Les liens internes s'écrivent avec le chemin interne (/flotte/voitures) : Link les traduit
// vers l'adresse de la langue.
function Inlines({ inlines }: { inlines: Inline[] }) {
  return (
    <>
      {inlines.map((part, i) => {
        let node: React.ReactNode = part.text;
        if (part.href) {
          node = part.href.startsWith("/") ? (
            <Link href={part.href} className="font-semibold text-brand underline underline-offset-4 hover:text-ink">
              {part.text}
            </Link>
          ) : (
            <a href={part.href} target="_blank" rel="noopener noreferrer" className="text-brand underline">
              {part.text}
            </a>
          );
        }
        return part.bold ? (
          <strong key={i} className="font-semibold text-ink">
            {node}
          </strong>
        ) : (
          <span key={i}>{node}</span>
        );
      })}
    </>
  );
}

export function BlogContent({ blocks }: { blocks: Block[] }) {
  return (
    <div className="flex flex-col gap-5">
      {blocks.map((block, i) => {
        switch (block.type) {
          case "h2":
            return (
              <h2 key={i} className="mt-4 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                {block.text}
              </h2>
            );
          case "p":
            return (
              <p key={i} className="text-lg leading-relaxed text-ink-soft">
                <Inlines inlines={block.inlines} />
              </p>
            );
          case "ul":
            return (
              <ul key={i} className="flex list-disc flex-col gap-2 pl-5 text-lg leading-relaxed text-ink-soft">
                {block.items.map((item, j) => (
                  <li key={j}>
                    <Inlines inlines={item} />
                  </li>
                ))}
              </ul>
            );
          case "img":
            return (
              <figure key={i} className="my-2">
                <Image
                  src={block.src}
                  alt={block.alt}
                  width={1600}
                  height={900}
                  sizes="(min-width: 800px) 768px, 100vw"
                  className="h-auto w-full rounded-lg"
                />
              </figure>
            );
          case "table":
            return (
              <div key={i} className="overflow-x-auto rounded-lg border border-black/10 bg-white">
                <table className="w-full text-left text-base">
                  <thead className="bg-black/[0.03]">
                    <tr>
                      {block.head.map((h) => (
                        <th key={h} className="px-4 py-3 font-bold text-ink">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/10">
                    {block.rows.map((row) => (
                      <tr key={row[0]}>
                        {row.map((cell, j) => (
                          <td key={j} className={j === 0 ? "px-4 py-3 font-semibold text-ink" : "px-4 py-3 text-ink-soft"}>
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </div>
  );
}
