// Lets a Node script import app modules as Next.js does (F15): `@/x` is the project root, and an
// import without an extension finds its `.ts`, `.tsx` or `index.ts`. Loaded with
// `node --import ./scripts/lib/register-app.mjs`.
import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(fileURLToPath(import.meta.url), "../../..");
const endings = ["", ".ts", ".tsx", ".mts", "/index.ts", "/index.tsx"];

function find(base) {
  for (const end of endings) {
    const file = base + end;
    if (existsSync(file) && statSync(file).isFile()) return pathToFileURL(file).href;
  }
  return null;
}

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) {
      const hit = find(path.join(root, specifier.slice(2)));
      if (hit) return next(hit, context);
    }
    // only the app's own files: packages resolve their imports themselves
    const parent = context.parentURL?.startsWith("file:") ? fileURLToPath(context.parentURL) : "";
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && parent.toLowerCase().startsWith(root.toLowerCase()) && !parent.includes("node_modules")) {
      const hit = find(path.resolve(path.dirname(parent), specifier));
      if (hit) return next(hit, context);
    }
    return next(specifier, context);
  },
});
