// Builds every image the tower explorer uses, from the sources in
// assets-src/tower.
//
//   node scripts/make-tower-assets.mjs
//
// The artwork is 1536 px wide at source. Each picture is written twice:
// "hi" (1920, for desktops) and "lo" (1280, for phones and weak GPUs). The
// same files feed the WebGL scene and the plain-image fallback.
//
// Two small data maps are painted as well:
//   skyline-map.png  red = depth (0 far, 1 near) · green = open water
//   model-map.png    red = where the apartment model is (its cut-out matte)

import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "assets-src/tower");
const OUT = path.join(ROOT, "public/images/tower");

const SIZES = { hi: { width: 1920, quality: 84 }, lo: { width: 1280, quality: 78 } };

const IMAGES = {
  skyline: "tower-wide.png",
  facade: "tower-close.png",
  model: "model.png",
  living: "room-living.png",
  bedroom: "room-bedroom.png",
  bath: "room-bath.png",
};

const W = 1536;
const H = 864;

async function pictures() {
  for (const [name, file] of Object.entries(IMAGES)) {
    const input = path.join(SRC, file);
    for (const [tier, { width, quality }] of Object.entries(SIZES)) {
      let image = sharp(input).resize({ width, kernel: "lanczos3" });
      // Enlarging softens the picture a little; put the edge contrast back.
      if (width > W) image = image.sharpen({ sigma: 0.7, m1: 0.6, m2: 1.4 });
      const out = path.join(OUT, `${name}-${tier}.webp`);
      const info = await image.webp({ quality, effort: 6, smartSubsample: true }).toFile(out);
      console.log(`${name}-${tier}.webp`, `${Math.round(info.size / 1024)} kB`);
    }
  }

  // Shown instantly while the full picture and the WebGL scene load.
  const poster = await sharp(path.join(SRC, IMAGES.skyline))
    .resize({ width: 960 })
    .webp({ quality: 62, effort: 6 })
    .toFile(path.join(OUT, "skyline-poster.webp"));
  console.log("skyline-poster.webp", `${Math.round(poster.size / 1024)} kB`);

  // Room thumbnails for the residence panel.
  for (const name of ["living", "bedroom", "bath"]) {
    const info = await sharp(path.join(SRC, IMAGES[name]))
      .resize({ width: 480, height: 320, fit: "cover", position: "centre" })
      .webp({ quality: 72, effort: 6 })
      .toFile(path.join(OUT, `${name}-thumb.webp`));
    console.log(`${name}-thumb.webp`, `${Math.round(info.size / 1024)} kB`);
  }
}

// ── Skyline data map ───────────────────────────────────────
// Measured on the 1536 x 864 source: the tower spans x 656–878, its roof is
// at y 84, the promenade at y 745 and the water runs from there down.
function skylineMapSvg() {
  const grey = (v) => {
    const c = Math.round(v * 255);
    return `rgb(${c},${c},${c})`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${grey(0)}"/><stop offset="1" stop-color="${grey(0.12)}"/>
      </linearGradient>
      <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${grey(0.66)}"/><stop offset="1" stop-color="${grey(1)}"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#sky)"/>
    <!-- far shoreline: trees, houses, the neighbouring blocks -->
    <rect x="0" y="640" width="${W}" height="110" fill="${grey(0.42)}"/>
    <rect x="10" y="560" width="220" height="100" fill="${grey(0.4)}"/>
    <rect x="1420" y="556" width="116" height="110" fill="${grey(0.4)}"/>
    <!-- the tower and its podium -->
    <rect x="652" y="80" width="230" height="670" fill="${grey(0.6)}"/>
    <rect x="590" y="640" width="360" height="106" fill="${grey(0.6)}"/>
    <!-- seawall and water -->
    <rect x="0" y="738" width="${W}" height="14" fill="${grey(0.64)}"/>
    <rect x="0" y="750" width="${W}" height="${H - 750}" fill="url(#sea)"/>
  </svg>`;
}

function waterMaskSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <rect width="${W}" height="${H}" fill="black"/>
    <rect x="0" y="756" width="${W}" height="${H - 756}" fill="white"/>
  </svg>`;
}

async function skylineMap() {
  const size = { width: 512, height: 288 };
  const depth = await sharp(Buffer.from(skylineMapSvg()))
    .resize(size)
    .blur(2.2)
    .extractChannel(0)
    .raw()
    .toBuffer();
  const water = await sharp(Buffer.from(waterMaskSvg()))
    .resize(size)
    .blur(1.2)
    .extractChannel(0)
    .raw()
    .toBuffer();
  const pixels = Buffer.alloc(size.width * size.height * 3);
  for (let i = 0; i < size.width * size.height; i += 1) {
    pixels[i * 3] = depth[i];
    pixels[i * 3 + 1] = water[i];
    pixels[i * 3 + 2] = 0;
  }
  const info = await sharp(pixels, { raw: { ...size, channels: 3 } })
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT, "skyline-map.png"));
  console.log("skyline-map.png", `${Math.round(info.size / 1024)} kB`);
}

// ── Apartment model matte ──────────────────────────────────
// The model is cream, oak and bright window-blue on a dark navy backdrop, so
// the backdrop can be keyed out by colour; a close-and-feather pass fills the
// small shadowed gaps inside the model.
async function modelMap() {
  const { data, info } = await sharp(path.join(SRC, IMAGES.model))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const key = Buffer.alloc(width * height);
  for (let i = 0; i < width * height; i += 1) {
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];
    const luma = 0.3 * r + 0.59 * g + 0.11 * b;
    const isModel = luma > 78 || r > b * 0.95 || b > 150;
    key[i] = isModel ? 255 : 0;
  }
  const raw = { raw: { width, height, channels: 1 } };
  // Close small holes, then drop specks, then feather the edge. (sharp hands
  // back three channels after a threshold, hence the extractChannel.)
  const closed = await sharp(key, raw).blur(5).threshold(70).extractChannel(0).raw().toBuffer();
  const opened = await sharp(closed, raw).blur(3).threshold(150).extractChannel(0).raw().toBuffer();
  const matte = await sharp(opened, raw)
    .blur(1.4)
    .resize({ width: 1024, height: 576 })
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT, "model-map.png"));
  console.log("model-map.png", `${Math.round(matte.size / 1024)} kB`);

  // Report the backdrop colours, used by the shader while the model flies in.
  const at = (x, y) => {
    const i = (y * width + x) * 3;
    return [data[i], data[i + 1], data[i + 2]].map((v) => (v / 255).toFixed(3)).join(", ");
  };
  console.log("backdrop top-left", at(40, 40), "· top-right", at(width - 40, 40));
  console.log("backdrop bottom-left", at(40, height - 40), "· bottom-right", at(width - 40, height - 40));
  console.log("backdrop centre-top", at(width / 2, 24), "· centre-bottom", at(width / 2, height - 24));
}

await mkdir(OUT, { recursive: true });
await pictures();
await skylineMap();
await modelMap();
