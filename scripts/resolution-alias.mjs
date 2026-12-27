// Résolution des imports « @/… » et des chemins sans extension pour les tests Node, comme le
// fait Next.js (tsconfig paths). Utilisé par les scripts de test via module.register.
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = new URL("../src/", import.meta.url);

function versFichier(url) {
  const chemin = fileURLToPath(url);
  for (const c of [chemin, `${chemin}.ts`, `${chemin}.tsx`, `${chemin}/index.ts`]) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return pathToFileURL(c).href;
  }
  return null;
}

export async function resolve(specifier, context, next) {
  if (specifier.startsWith("@/")) {
    const url = versFichier(new URL(specifier.slice(2), SRC));
    if (url) return { url, shortCircuit: true };
  }
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.includes("/src/")) {
    const url = versFichier(new URL(specifier, context.parentURL));
    if (url) return { url, shortCircuit: true };
  }
  return next(specifier, context);
}
