// Makes the PWA icons (F11, DESIGN.md §6, DS27): the mark in white on a teal (#0b6b6e) square,
// from public/img/prime-logo.avif. Run `pnpm make-icons` after the mark changes; the PNGs are committed.
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const TEAL = "#0b6b6e";
const SOURCE = "public/img/prime-logo.avif";
const OUT = "public/icons";

/** The mark's shape, filled white, fitted into `size` px. */
async function whiteMark(size: number): Promise<Buffer> {
  const alpha = await sharp(SOURCE)
    .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extractChannel("alpha")
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 3, background: "#ffffff" } })
    .joinChannel(alpha)
    .png()
    .toBuffer();
}

/** A teal square with the mark at `scale` of its width, centred. */
async function icon(size: number, scale: number, file: string) {
  const markSize = Math.round(size * scale);
  const offset = Math.round((size - markSize) / 2);
  await sharp({ create: { width: size, height: size, channels: 4, background: TEAL } })
    .composite([{ input: await whiteMark(markSize), top: offset, left: offset }])
    .png()
    .toFile(`${OUT}/${file}`);
}

await mkdir(OUT, { recursive: true });
// "any" icons: the mark fills most of the square
await icon(192, 0.68, "icon-192.png");
await icon(512, 0.68, "icon-512.png");
// "maskable": Android crops to a circle, so the mark stays inside the inner 80 % safe zone
await icon(512, 0.5, "maskable-512.png");
// iOS home screen; iOS rounds the corners itself
await icon(180, 0.66, "apple-touch-icon.png");
await icon(32, 0.72, "favicon-32.png");
console.log(`icons written to ${OUT}`);
