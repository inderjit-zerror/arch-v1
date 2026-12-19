// Builds the textures the WebGL explorer uploads to the GPU.
//
//   node scripts/make-gl-assets.mjs
//
// The page images are 2560 px wide for crisp <img> rendering, but the artwork
// is only 1536 px wide at source, so the GPU gets two honest sizes instead:
// "hi" (1920) for desktops and "lo" (1280) for phones and weak GPUs. That is
// roughly a third of the texture memory of the page images.
//
// It also paints the exterior "data map": red = depth (0 far, 1 near) for the
// parallax and dolly, green = open water for the ripple shader.

import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "public/images/villa");
const OUT = path.join(SRC, "gl");

const SIZES = { hi: 1920, lo: 1280 };

const IMAGES = [
  "exterior",
  "plan-ground-day",
  "plan-ground-night",
  "plan-first-day",
  "plan-first-night",
];

// Depth is drawn on the 1536 x 864 exterior, far to near.
const W = 1536;
const H = 864;
const px = (n) => Math.round((n / 1100) * W); // measured on a 1100 px preview

function exteriorMapSvg() {
  const horizon = px(420);
  const water = px(445);
  const grey = (v) => {
    const c = Math.round(v * 255);
    return `rgb(${c},${c},${c})`;
  };
  const ellipse = (cx, cy, rx, ry, v) =>
    `<ellipse cx="${px(cx)}" cy="${px(cy)}" rx="${px(rx)}" ry="${px(ry)}" fill="${grey(v)}"/>`;
  const rect = (x, y, w, h, v) =>
    `<rect x="${px(x)}" y="${px(y)}" width="${px(w)}" height="${px(h)}" fill="${grey(v)}"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${grey(0)}"/><stop offset="1" stop-color="${grey(0.08)}"/>
      </linearGradient>
      <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${grey(0.72)}"/><stop offset="1" stop-color="${grey(1)}"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${horizon}" fill="url(#sky)"/>
    <!-- neighbouring villas and garden walls -->
    ${rect(0, 205, 300, 215, 0.4)}
    ${rect(770, 250, 330, 170, 0.4)}
    <!-- palms -->
    ${ellipse(125, 215, 120, 75, 0.46)}
    ${rect(105, 240, 40, 170, 0.46)}
    ${ellipse(245, 290, 55, 50, 0.44)}
    ${ellipse(1025, 235, 95, 70, 0.46)}
    ${rect(1015, 250, 40, 160, 0.46)}
    ${ellipse(950, 300, 40, 35, 0.43)}
    <!-- planting along the beach -->
    ${rect(0, 335, 300, 80, 0.5)}
    ${rect(780, 335, 320, 80, 0.5)}
    <!-- the villa: rooftop pavilion, main volume, pergola -->
    ${rect(405, 100, 270, 75, 0.53)}
    ${rect(272, 166, 546, 232, 0.55)}
    ${rect(742, 310, 196, 88, 0.57)}
    <!-- pool deck, beach, sea -->
    ${rect(0, 395, 1100, 27, 0.62)}
    ${rect(0, 420, 1100, 27, 0.67)}
    <rect y="${water}" width="${W}" height="${H - water}" fill="url(#sea)"/>
  </svg>`;
}

function waterMaskSvg() {
  const water = px(446);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <rect width="${W}" height="${H}" fill="#000"/>
    <rect y="${water}" width="${W}" height="${H - water}" fill="#fff"/>
    <rect x="${px(240)}" y="${px(400)}" width="${px(690)}" height="${px(17)}" fill="rgb(90,90,90)"/>
  </svg>`;
}

const channel = (svg, blur) =>
  sharp(Buffer.from(svg))
    .flatten({ background: "#000" })
    .removeAlpha()
    .extractChannel(0)
    .resize(512, 288)
    .blur(blur)
    .raw()
    .toBuffer();

async function run() {
  await mkdir(OUT, { recursive: true });

  for (const name of IMAGES) {
    for (const [tier, width] of Object.entries(SIZES)) {
      const file = path.join(OUT, `${name}-${tier}.webp`);
      const info = await sharp(path.join(SRC, `${name}.webp`))
        .resize({ width, kernel: "lanczos3" })
        .webp({ quality: tier === "hi" ? 84 : 80, effort: 5 })
        .toFile(file);
      console.log(`${name}-${tier}.webp  ${info.width}x${info.height}  ${(info.size / 1024).toFixed(0)} kB`);
    }
  }

  const depth = await channel(exteriorMapSvg(), 5);
  const water = await channel(waterMaskSvg(), 1.6);
  const zero = Buffer.alloc(512 * 288, 0);
  const info = await sharp(depth, { raw: { width: 512, height: 288, channels: 1 } })
    .joinChannel(water, { raw: { width: 512, height: 288, channels: 1 } })
    .joinChannel(zero, { raw: { width: 512, height: 288, channels: 1 } })
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT, "exterior-map.png"));
  console.log(`exterior-map.png  ${info.width}x${info.height}  ${(info.size / 1024).toFixed(0)} kB`);
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
