// Turns the full-size source PNGs in assets-src/villa into the optimised
// WebP files the site serves from public/images/villa.
// Run from the project root:  node scripts/process-images.mjs
import sharp from "sharp";
import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";

const SRC = path.resolve("assets-src/villa");
const OUT = path.resolve("public/images/villa");

const WIDE = ["exterior", "plan-ground", "plan-first"];

await mkdir(path.join(OUT, "rooms"), { recursive: true });
await mkdir(path.join(OUT, "thumbs"), { recursive: true });

const files = (await readdir(SRC)).filter((f) => f.endsWith(".png"));

for (const file of files) {
  const name = path.basename(file, ".png");
  const input = path.join(SRC, file);
  const isWide = WIDE.includes(name);

  if (isWide) {
    await sharp(input)
      .resize({ width: 2560, kernel: "lanczos3" })
      .sharpen({ sigma: 0.6 })
      .webp({ quality: 84, effort: 5 })
      .toFile(path.join(OUT, `${name}.webp`));
    await sharp(input)
      .resize({ width: 1280, kernel: "lanczos3" })
      .webp({ quality: 80, effort: 5 })
      .toFile(path.join(OUT, `${name}-sm.webp`));
  } else {
    await sharp(input)
      .resize({ height: 1152, kernel: "lanczos3" })
      .sharpen({ sigma: 0.5 })
      .webp({ quality: 82, effort: 5 })
      .toFile(path.join(OUT, "rooms", `${name}.webp`));
  }

  // Small centre crop used on cards and tooltips.
  await sharp(input)
    .resize({ width: 480, height: 320, fit: "cover", position: "centre" })
    .webp({ quality: 76 })
    .toFile(path.join(OUT, "thumbs", `${name}.webp`));

  console.log("done", name);
}
