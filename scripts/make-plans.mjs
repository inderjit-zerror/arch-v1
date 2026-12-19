// Builds the day + night versions of each cutaway floor plan.
//
// The source plans are daylight images. The night version is derived from the
// same pixels so the two stay perfectly registered and the time slider can
// simply crossfade them:
//   night = darkened, cooled plan
//         + the original plan, warmed, revealed only where lights are
//         + the lit pool
//         + small additive glows for point lights
//
// Run from the project root:  node scripts/make-plans.mjs
import sharp from "sharp";
import path from "node:path";

const SRC = path.resolve("assets-src/villa");
const OUT = path.resolve("public/images/villa");

// Source plans are 1536x864. We add PAD px of mirrored canvas on top so the
// house never sits underneath the site's top bar.
const W = 1536;
const SRC_H = 864;
const PAD = 96;
const H = SRC_H + PAD;

// Light positions are written in source-image pixels: [x, y, radius, strength]
const PLANS = {
  "plan-ground": {
    interior: [
      [345, 40, 850, 450], // main house
    ],
    pools: [
      // living room
      [505, 380, 120, 1], [395, 320, 70, 1], [610, 320, 70, 1], [395, 445, 70, 1], [610, 445, 70, 1],
      // piano lounge
      [775, 375, 95, 1], [775, 250, 70, 0.9],
      // dining
      [1025, 370, 125, 1], [930, 300, 60, 1], [1115, 300, 60, 1], [930, 445, 60, 1], [1115, 445, 60, 1], [1170, 370, 55, 1],
      // kitchen
      [1040, 160, 120, 1], [1040, 55, 80, 1], [1170, 150, 70, 1], [930, 235, 60, 0.9],
      // entrance gallery + stairs + powder room
      [655, 150, 85, 1], [750, 120, 80, 1], [690, 260, 70, 0.9], [860, 90, 55, 0.9],
      // garage
      [415, 150, 95, 0.85], [515, 150, 95, 0.85], [465, 70, 80, 0.7],
      // wall washers along the sea-facing glazing
      [400, 478, 42, 1], [510, 478, 42, 1], [620, 478, 42, 1], [730, 478, 42, 1],
      [840, 478, 42, 1], [950, 478, 42, 1], [1060, 478, 42, 1], [1160, 478, 42, 1],
      // terrace, loungers, pergola
      [545, 570, 80, 0.55], [1055, 570, 115, 0.9], [760, 560, 70, 0.4],
      [335, 545, 50, 0.9], [1205, 545, 50, 0.9],
      // garden + palm uplights
      [105, 95, 75, 0.6], [105, 255, 75, 0.6], [110, 420, 75, 0.6], [90, 590, 75, 0.6],
      [1410, 95, 75, 0.6], [1420, 255, 75, 0.6], [1410, 420, 75, 0.6], [1440, 590, 75, 0.6],
      [262, 150, 40, 0.8], [262, 350, 40, 0.8], [262, 560, 40, 0.8],
      [1265, 150, 40, 0.8], [1265, 350, 40, 0.8], [1265, 560, 40, 0.8],
    ],
    pool: [322, 636, 896, 130],
    poolLights: [400, 520, 640, 760, 880, 1000, 1120].map((x) => [x, 648]),
    sparks: [
      [335, 545], [1205, 545], [262, 150], [262, 350], [262, 560], [1265, 150], [1265, 350], [1265, 560],
      [300, 790], [520, 790], [760, 790], [1000, 790], [1230, 790],
      [105, 95], [105, 255], [110, 420], [90, 590], [1410, 95], [1420, 255], [1410, 420], [1440, 590],
    ],
  },
  "plan-first": {
    interior: [
      [372, 22, 790, 470],
    ],
    pools: [
      // guest suite I + bath
      [540, 130, 95, 1], [480, 80, 45, 1], [600, 80, 45, 1], [410, 130, 60, 0.9],
      // landing
      [765, 130, 105, 1], [700, 70, 50, 0.9], [830, 70, 50, 0.9],
      // guest suite II + bath
      [990, 130, 95, 1], [930, 80, 45, 1], [1050, 80, 45, 1], [1115, 130, 60, 0.9],
      // master bathroom
      [465, 370, 110, 1], [410, 315, 55, 1], [465, 455, 70, 1], [530, 290, 55, 0.9],
      // master bedroom
      [755, 345, 120, 1], [672, 292, 45, 1], [838, 292, 45, 1], [620, 400, 60, 0.9], [890, 400, 60, 0.9], [755, 450, 80, 1],
      // dressing room
      [1045, 365, 105, 1], [968, 300, 50, 1], [1125, 300, 50, 1], [968, 430, 50, 1], [1125, 430, 50, 1],
      // balcony
      [400, 525, 45, 0.8], [545, 525, 45, 0.8], [755, 530, 70, 0.6], [965, 525, 45, 0.8], [1118, 525, 45, 0.8],
      // lower deck, loungers, pergola
      [1020, 690, 85, 0.5], [1195, 690, 95, 0.85],
      // palm + garden uplights
      [165, 75, 75, 0.6], [160, 250, 75, 0.6], [160, 425, 75, 0.6], [140, 610, 75, 0.6],
      [1365, 70, 75, 0.6], [1375, 250, 75, 0.6], [1375, 430, 75, 0.6], [1380, 610, 75, 0.6],
      [300, 150, 40, 0.8], [300, 380, 40, 0.8], [1215, 150, 40, 0.8], [1215, 380, 40, 0.8],
    ],
    pool: [266, 636, 650, 132],
    poolLights: [330, 440, 550, 660, 770, 860].map((x) => [x, 648]),
    sparks: [
      [300, 150], [300, 380], [1215, 150], [1215, 380],
      [165, 75], [160, 250], [160, 425], [140, 610], [1365, 70], [1375, 250], [1375, 430], [1380, 610],
      [400, 525], [545, 525], [965, 525], [1118, 525],
      [250, 800], [480, 800], [720, 800], [960, 800], [1150, 800],
    ],
  },
};

const y = (v) => v + PAD;

function lightMaskSvg(plan) {
  const rects = plan.interior
    .map(([x, yy, w, h]) => `<rect x="${x}" y="${y(yy)}" width="${w}" height="${h}" fill="#fff" opacity="0.42" filter="url(#soft)"/>`)
    .join("");
  const circles = plan.pools
    .map(([x, yy, r, a], i) => `<circle cx="${x}" cy="${y(yy)}" r="${r}" fill="url(#g)" opacity="${a}"/>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <radialGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="0.45" stop-color="#fff" stop-opacity="0.62"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="14"/></filter>
    </defs>
    <rect width="100%" height="100%" fill="#000"/>
    ${rects}${circles}
  </svg>`;
}

function poolMaskSvg(plan) {
  const [x, yy, w, h] = plan.pool;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><filter id="soft"><feGaussianBlur stdDeviation="5"/></filter></defs>
    <rect width="100%" height="100%" fill="#000"/>
    <rect x="${x}" y="${y(yy)}" width="${w}" height="${h}" fill="#fff" opacity="0.92" filter="url(#soft)"/>
  </svg>`;
}

function glowSvg(plan) {
  const [px, py, pw, ph] = plan.pool;
  const poolLights = plan.poolLights
    .map(([x, yy]) => `<ellipse cx="${x}" cy="${y(yy) + 22}" rx="46" ry="62" fill="url(#aqua)" opacity="0.85"/><circle cx="${x}" cy="${y(yy)}" r="5" fill="#eaffff" opacity="0.95"/>`)
    .join("");
  const sparks = plan.sparks
    .map(([x, yy]) => `<circle cx="${x}" cy="${y(yy)}" r="26" fill="url(#warm)" opacity="0.55"/><circle cx="${x}" cy="${y(yy)}" r="3.2" fill="#fff3d6"/>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <radialGradient id="aqua"><stop offset="0" stop-color="#9ff3ff" stop-opacity="0.9"/><stop offset="1" stop-color="#19b6c9" stop-opacity="0"/></radialGradient>
      <radialGradient id="warm"><stop offset="0" stop-color="#ffd9a0" stop-opacity="0.95"/><stop offset="1" stop-color="#ffb060" stop-opacity="0"/></radialGradient>
      <clipPath id="pool"><rect x="${px}" y="${y(py)}" width="${pw}" height="${ph}"/></clipPath>
    </defs>
    <rect width="100%" height="100%" fill="#000"/>
    <g clip-path="url(#pool)">${poolLights}</g>
    ${sparks}
  </svg>`;
}

function vignetteSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><radialGradient id="v" cx="50%" cy="48%" r="72%"><stop offset="0.55" stop-color="#fff"/><stop offset="1" stop-color="#6d7488"/></radialGradient></defs>
    <rect width="100%" height="100%" fill="url(#v)"/>
  </svg>`;
}

const svgToMask = (svg) =>
  sharp(Buffer.from(svg)).flatten({ background: "#000" }).removeAlpha().extractChannel(0).raw().toBuffer();

async function withAlpha(rgbBuffer, maskRaw) {
  // rgbBuffer must already be 3-channel: sharp applies removeAlpha() after
  // joinChannel(), which would strip the mask we are adding here.
  return sharp(rgbBuffer)
    .joinChannel(maskRaw, { raw: { width: W, height: H, channels: 1 } })
    .png()
    .toBuffer();
}

async function writeOut(buffer, name) {
  await sharp(buffer)
    .resize({ width: 2560, kernel: "lanczos3" })
    .sharpen({ sigma: 0.6 })
    .webp({ quality: 84, effort: 5 })
    .toFile(path.join(OUT, `${name}.webp`));
}

for (const [name, plan] of Object.entries(PLANS)) {
  const extended = await sharp(path.join(SRC, `${name}.png`))
    .removeAlpha()
    .extend({ top: PAD, extendWith: "mirror" })
    .png()
    .toBuffer();

  // The mirrored strip only exists to give the top bar something to sit on,
  // so soften it until it reads as out-of-focus ground rather than a repeat.
  const strip = await sharp(extended)
    .extract({ left: 0, top: 0, width: W, height: PAD + 24 })
    .blur(22)
    .modulate({ brightness: 0.8 })
    .png()
    .toBuffer();
  const stripMask = await svgToMask(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${PAD + 24}">
    <defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0.72" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#f)"/></svg>`);
  const stripLayer = await sharp(strip)
    .joinChannel(stripMask, { raw: { width: W, height: PAD + 24, channels: 1 } })
    .png()
    .toBuffer();
  const dayRgba = await sharp(extended)
    .composite([{ input: stripLayer, top: 0, left: 0 }])
    .png()
    .toBuffer();
  // Compositing leaves an alpha channel behind; drop it in a separate pass.
  const day = await sharp(dayRgba).removeAlpha().png().toBuffer();

  // Unlit surfaces at night: dark, slightly desaturated, pushed towards blue.
  const dark = await sharp(day)
    .modulate({ saturation: 0.72 })
    .linear([0.2, 0.235, 0.33], [0, 0, 2])
    .png()
    .toBuffer();

  // Surfaces under warm 2700K light.
  const lit = await sharp(day)
    .modulate({ saturation: 1.12 })
    .linear([1.06, 0.9, 0.68], [4, 0, 0])
    .png()
    .toBuffer();

  // The pool, lit from below.
  const poolLit = await sharp(day)
    .modulate({ saturation: 1.3, brightness: 0.86 })
    .linear([0.62, 1.0, 1.08], [0, 0, 6])
    .png()
    .toBuffer();

  const litLayer = await withAlpha(lit, await svgToMask(lightMaskSvg(plan)));
  const poolLayer = await withAlpha(poolLit, await svgToMask(poolMaskSvg(plan)));
  const glow = await sharp(Buffer.from(glowSvg(plan))).png().toBuffer();
  const vignette = await sharp(Buffer.from(vignetteSvg())).png().toBuffer();

  const night = await sharp(dark)
    .composite([
      { input: litLayer },
      { input: poolLayer },
      { input: glow, blend: "screen" },
      { input: vignette, blend: "multiply" },
    ])
    .png()
    .toBuffer();

  await writeOut(day, `${name}-day`);
  await writeOut(night, `${name}-night`);

  // Thumbnail of the night plan for the floor tooltips.
  await sharp(night)
    .extract({ left: 268, top: PAD, width: 1000, height: 667 })
    .resize({ width: 480 })
    .webp({ quality: 78 })
    .toFile(path.join(OUT, "thumbs", `${name}.webp`));

  console.log("done", name);
}
