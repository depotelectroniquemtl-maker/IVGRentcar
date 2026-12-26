import { createClient } from "@/lib/supabase/server";

// Signature de la gérante (data URI), lue en base (migration 0050) avec la session du
// personnel connecté. Ne jamais la remettre dans public/ : tout y est téléchargeable.
// null si la lecture échoue : le contrat s'imprime avec la ligne vide, à signer à la main.
export async function lireSignatureGerante(): Promise<string | null> {
  const { data, error } = await createClient()
    .from("signature_gerante")
    .select("image")
    .eq("id", 1)
    .maybeSingle();
  if (error) console.error("Lecture de la signature de la gérante impossible", error.message);
  return data?.image ?? null;
}
