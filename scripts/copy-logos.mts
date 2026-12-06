// Copies the bank and wallet logos the account cards use (DESIGN.md §9 "Account cards") from the
// idn-finlogos package into public/logos, and writes their sizes to lib/account-logos.json. Run
// `pnpm copy-logos` after updating the package or adding a brand; the output is committed.
//
// The package's built SVGs (2.5.0) carry no xmlns, and a browser draws no SVG file without it, so it is
// added here, with a width and height from the viewBox. Nothing else in the artwork is changed. Any
// other bank or wallet needs no entry here: its logo comes from Brandfetch (lib/account-logos.ts).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";

/** Prime brand id (lib/account-brands.ts) → idn-finlogos slug. Bibit and Pluang are not in the library. */
const slugs: Record<string, string> = {
  bca: "bca",
  mandiri: "mandiri",
  bri: "bri",
  bni: "bni",
  btn: "btn",
  cimb: "cimb-niaga",
  permata: "permata",
  danamon: "danamon",
  ocbc: "ocbc-nisp",
  jago: "jago",
  jenius: "jenius",
  seabank: "seabank",
  gopay: "gopay",
  ovo: "ovo",
  dana: "dana",
  shopeepay: "shopeepay",
  linkaja: "linkaja",
};

const OUT = "public/logos";
const require = createRequire(import.meta.url);
const logos: Record<string, { src: string; width: number; height: number }> = {};

await mkdir(OUT, { recursive: true });
for (const [brand, slug] of Object.entries(slugs)) {
  let svg = (await readFile(require.resolve(`idn-finlogos/icons/${slug}.svg`), "utf8")).trim();
  const viewBox = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
  if (!viewBox) throw new Error(`${slug}.svg has no viewBox`);
  if (!/^<svg[^>]*\sxmlns=/.test(svg)) svg = svg.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
  // a size of its own, so the browser reports a loaded logo as wider than 0 (components/brand-logo.tsx)
  if (!/^<svg[^>]*\swidth=/.test(svg)) svg = svg.replace(/^<svg/, `<svg width="${viewBox[1]}" height="${viewBox[2]}"`);
  await writeFile(`${OUT}/${slug}.svg`, `${svg}\n`);
  logos[brand] = { src: `/logos/${slug}.svg`, width: Number(viewBox[1]), height: Number(viewBox[2]) };
}
await writeFile("lib/account-logos.json", `${JSON.stringify(logos, null, 2)}\n`);
console.log(`${Object.keys(logos).length} logos in ${OUT}`);
