// GLSL for the tower explorer.
//
// Three screen-filling layers, drawn bottom to top:
//   1. the cutaway model   (opaque)
//   2. the room photograph (fades in over the model)
//   3. the tower           (skyline + facade close-up; splits open to show 1)
//
// Every texture is uploaded top row first, so `uv.y` runs downward exactly
// like the percentages the DOM controls use. Colours are sampled and written
// as plain sRGB values: no tone mapping, so the canvas matches the pictures.

const NOISE = /* glsl */ `
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
`;

export const screenVertex = /* glsl */ `
  varying vec2 vScreen;
  void main() {
    vScreen = vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/* ── The tower ───────────────────────────────────────────────
   Two photographs of the same building: the skyline, and a close-up of the
   facade. The camera flies from one into the other, the chosen floor lights
   up, and then the picture parts on that floor so the model underneath can
   slide out. */

export const towerFragment = /* glsl */ `
  precision highp float;

  uniform sampler2D uWide;     // skyline
  uniform sampler2D uMap;      // r: depth (0 far, 1 near)   g: open water
  uniform sampler2D uClose;    // facade close-up
  uniform vec2 uCanvas;        // CSS px
  uniform vec4 uStage;         // x, y, w, h of the picture in CSS px
  uniform float uTime;
  uniform vec2 uPointer;       // -1..1, smoothed
  uniform float uIntro;        // 0 → 1 once, on load
  uniform float uZoom;         // 0 skyline, 1 close-up
  uniform float uSmear;        // radial blur while the camera travels
  uniform float uLit;          // the chosen floor's lights, 0 → 1
  uniform float uOpen;         // 0 closed, 1 fully parted
  uniform vec2 uFocus;         // the skyline point the camera flies to
  uniform vec2 uTarget;        // the same point in the close-up
  uniform float uScale;        // how much larger the close-up shows the tower
  uniform vec4 uBand;          // highlighted floor on the skyline: x0, y0, x1, y1
  uniform float uBandGlow;
  uniform vec4 uRow;           // close-up: the chosen floor, slab to slab
  uniform vec2 uLitRow;        // close-up: the rows that light up (y0, y1)
  uniform float uPitch;        // close-up: one floor down, in uv
  uniform vec2 uBays;          // close-up: first mullion, bay width

  varying vec2 vScreen;

  ${NOISE}

  // Where a point of the stage lands on each photograph.
  void locate(vec2 st, out vec2 wide, out vec2 close) {
    float z = pow(uScale, uZoom);
    vec2 anchor = mix(uFocus, uTarget, (z - 1.0) / (uScale - 1.0));
    vec2 d = st - anchor;
    wide = uFocus + d / z;
    close = uTarget + d * (uScale / z);
  }

  vec3 skyline(vec2 w) {
    vec2 data = texture2D(uMap, w).rg;

    #ifdef PARALLAX
      // The bay drifts with the pointer and the sky against it; the tower
      // itself holds still, so the floor buttons stay on their floors.
      w += uPointer * vec2(0.009, 0.005) * (data.r - 0.6) * (1.0 - uZoom);
      w = uFocus + (w - uFocus) / (1.0 - (data.r - 0.6) * 0.06 * (1.0 - uIntro));
    #endif

    // Water: two layers of travelling ripples, tighter toward the far shore.
    float glint = 0.0;
    if (data.g > 0.01) {
      float reach = clamp((w.y - 0.87) / 0.13, 0.0, 1.0);
      float freq = mix(170.0, 52.0, reach);
      float n1 = noise(vec2(w.x * 9.0 + uTime * 0.1, w.y * freq - uTime * 0.7));
      float n2 = noise(vec2(w.x * 17.0 - uTime * 0.16, w.y * freq * 1.6 + uTime * 0.5));
      w += vec2(n1 - 0.5, (n2 - 0.5) * 0.6) * mix(0.0008, 0.0042, reach) * data.g;
      glint = pow(n1 * n2, 3.0) * data.g;
    }

    // Past the picture's sides (very wide screens): a dim, soft continuation.
    float spill = smoothstep(0.0, 0.03, max(-w.x, w.x - 1.0));

    vec3 col = texture2D(uWide, w, spill * 5.0).rgb;
    col += col * glint * 1.5;
    col *= mix(1.0, 0.5, spill);

    #ifdef PARALLAX
      // Lamps and windows along the shore shimmer in the warm air.
      float warm = smoothstep(0.08, 0.32, col.r - col.b) * smoothstep(0.6, 0.78, w.y);
      col *= 1.0 + warm * 0.34 * (noise(vec2(w.x * 430.0, w.y * 240.0 + uTime * 1.5)) - 0.5);
    #endif
    return col;
  }

  vec3 facade(vec2 c, float bias) {
    vec3 col = texture2D(uClose, c, bias).rgb;

    // The photograph has the chosen floor lit. Until its lights are on, that
    // row borrows the dark floor below it; then they come on bay by bay.
    float soft = 0.0022;
    float inRow =
      smoothstep(uLitRow.x - soft, uLitRow.x + soft, c.y) *
      (1.0 - smoothstep(uLitRow.y - soft, uLitRow.y + soft, c.y));
    if (inRow > 0.0 && uLit < 0.999) {
      float bay = floor((c.x - uBays.x) / uBays.y) + 2.0;
      float order = bay + (hash(vec2(bay, 7.0)) - 0.5) * 1.6;
      float on = smoothstep(0.0, 1.0, (uLit * 14.4 - order) / 1.8);
      vec3 dark = texture2D(uClose, vec2(c.x, c.y + uPitch), bias).rgb;
      col = mix(col, dark, inRow * (1.0 - on));
    }
    return col;
  }

  vec3 shot(vec2 st, float bias) {
    vec2 w;
    vec2 c;
    locate(st, w, c);

    // The close-up takes over as it grows. While it is still smaller than the
    // screen its edges are feathered into the skyline.
    float f = 0.16 * (1.0 - uZoom) + 0.0005;
    vec2 edge = smoothstep(vec2(0.0), vec2(f), c) * (1.0 - smoothstep(vec2(1.0 - f), vec2(1.0), c));
    float m = uZoom > 0.9995 ? 1.0 : smoothstep(0.3, 0.76, uZoom) * edge.x * edge.y;

    vec3 col = vec3(0.0);
    if (m < 0.999) col = skyline(w);
    if (m > 0.001) col = mix(col, facade(c, bias), m);
    return col;
  }

  void main() {
    vec2 st = (vScreen * uCanvas - uStage.xy) / uStage.zw;

    // On load the camera settles back from a slightly closer view.
    vec2 pivot = vec2(uFocus.x, 0.52);
    st = pivot + (st - pivot) / mix(1.075, 1.0, uIntro);

    float z = pow(uScale, uZoom);
    vec2 anchor = mix(uFocus, uTarget, (z - 1.0) / (uScale - 1.0));

    // ── The opening ───────────────────────────────────────
    // Above the chosen floor the facade rises, below it sinks. Measured in
    // close-up coordinates, where the floor is the middle row.
    float o = uOpen;
    float lift = o * o * (3.0 - 2.0 * o);
    float up = 0.8 * lift;
    float down = 0.74 * lift;
    float edgeTop = uRow.y - up;
    float edgeBottom = uRow.w + down;
    float feather = 0.002 + 0.014 * o;

    vec2 w;
    vec2 c;
    locate(st, w, c);

    float inTop = smoothstep(0.0, feather, edgeTop - c.y);
    float inBottom = smoothstep(0.0, feather, c.y - edgeBottom);
    // The lit floor itself stays a moment, then dissolves into the model.
    float inRow = step(uRow.y, c.y) * step(c.y, uRow.w) * (1.0 - smoothstep(0.03, 0.2, o));
    // Closed, the seam must be invisible.
    float cover = min(1.0, max(max(inTop, inBottom), inRow) + 1.0 - smoothstep(0.0, 0.02, o));

    float shift = 0.0;
    if (c.y < edgeTop) shift = up;
    else if (c.y > edgeBottom) shift = -down;
    vec2 q = st + vec2(0.0, shift * z / uScale);
    float bias = sin(3.14159 * o) * 2.4;

    // ── The picture ───────────────────────────────────────
    vec3 col;
    if (uSmear > 0.002) {
      // Streaks toward the floor the camera is flying to.
      float jitter = hash(gl_FragCoord.xy);
      col = vec3(0.0);
      for (int i = 0; i < TAPS; i++) {
        float k = 1.0 - uSmear * (float(i) + jitter) / float(TAPS);
        col += shot(anchor + (q - anchor) * k, bias);
      }
      col /= float(TAPS);
    } else {
      col = shot(q, bias);
    }

    // ── Highlighted floor: a pale pane of light with a bright rim ──
    float glow = uBandGlow * (1.0 - smoothstep(0.05, 0.55, uLit));
    if (glow > 0.002) {
      vec2 px = 1.0 / (uStage.zw * z);
      vec2 lo = smoothstep(uBand.xy - px, uBand.xy + px, w);
      vec2 hi = 1.0 - smoothstep(uBand.zw - px, uBand.zw + px, w);
      float inside = lo.x * lo.y * hi.x * hi.y;
      float dy = min(abs(w.y - uBand.y), abs(w.y - uBand.w));
      float dx = min(abs(w.x - uBand.x), abs(w.x - uBand.z));
      float rimY = (1.0 - smoothstep(px.y * 0.5, px.y * 1.7, dy)) * lo.x * hi.x;
      float rimX = (1.0 - smoothstep(px.x * 0.5, px.x * 1.7, dx)) * lo.y * hi.y;
      float across = (w.x - uBand.x) / max(uBand.z - uBand.x, 0.0001);
      float sheen = 0.78 + 0.22 * sin(across * 3.14159);
      float fill = mix(0.34, 0.16, uZoom) * sheen;
      col = mix(col, col * 1.12 + vec3(0.7, 0.83, 1.0) * 0.5, inside * fill * glow);
      col = mix(col, vec3(0.93, 0.97, 1.0), max(rimY, rimX) * glow * mix(0.7, 0.95, uZoom));
    }

    // Warm light spilling out of the opening.
    float gapEdge = min(abs(c.y - edgeTop), abs(c.y - edgeBottom));
    float spillLight = exp(-gapEdge / (0.008 + 0.045 * o)) * sin(3.14159 * min(o * 1.35, 1.0));
    col += vec3(1.0, 0.8, 0.54) * spillLight * 0.3;

    col *= mix(0.8, 1.0, uIntro);

    // Inside the opening: only the soft shadow the two halves cast.
    float gapDepth = min(c.y - edgeTop, edgeBottom - c.y);
    float shadow = 0.5 * exp(-max(gapDepth, 0.0) / 0.05) * (1.0 - smoothstep(0.3, 0.9, o)) * smoothstep(0.1, 0.3, o);
    float fadeOut = 1.0 - smoothstep(0.62, 0.97, o);

    // Premultiplied alpha.
    gl_FragColor = vec4(col * cover, mix(shadow, 1.0, cover)) * fadeOut;
  }
`;

/* ── The cutaway model ───────────────────────────────────────
   One render of the apartment on a dark backdrop, plus a matte that says
   which pixels are the model. With the matte the model can leave its picture:
   it starts squeezed into the slot its floor left in the facade, and slides
   out to its resting place. At rest the whole picture shows, contact shadow
   and all. Later the camera flies into one of its rooms. */

export const modelFragment = /* glsl */ `
  precision highp float;

  uniform sampler2D uModel;
  uniform sampler2D uMatte;    // r: 1 where the model is
  uniform vec2 uCanvas;
  uniform vec4 uStage;         // x, y, w, h of the picture at rest, CSS px
  uniform float uOpen;
  uniform float uRoom;
  uniform float uSway;         // pointer lean, already scaled
  uniform vec4 uBox;           // the model inside its picture: x0, y0, x1, y1
  uniform vec4 uSlot;          // the floor it comes out of, stage units: centre xy, size zw
  uniform vec2 uSpot;          // the room the camera flies into (picture uv)
  uniform vec3 uSky;

  varying vec2 vScreen;

  vec3 backdrop(vec2 screen) {
    float d = length((screen - vec2(0.5, 0.46)) * vec2(1.0, 0.86));
    return mix(vec3(0.047, 0.104, 0.236), vec3(0.025, 0.067, 0.164), smoothstep(0.08, 0.74, d));
  }

  void main() {
    vec2 st = (vScreen * uCanvas - uStage.xy) / uStage.zw;
    float o = uOpen;

    // Flying into a room: push toward its hotspot and bring it to the middle.
    float r = uRoom * uRoom * (3.0 - 2.0 * uRoom);
    vec2 middle = (uCanvas * vec2(0.5, 0.56) - uStage.xy) / uStage.zw;
    st = uSpot + (st - mix(uSpot, middle, r)) / (1.0 + 3.4 * r * r);

    // Sliding out of the facade: from a thin slab in the slot to full size.
    float e = smoothstep(0.1, 1.0, o);
    vec2 boxCentre = (uBox.xy + uBox.zw) * 0.5;
    vec2 boxSize = uBox.zw - uBox.xy;
    vec2 centre = mix(uSlot.xy, boxCentre, e);
    vec2 scale = mix(uSlot.zw / boxSize, vec2(1.0), e);
    vec2 uv = boxCentre + (st - centre) / scale;

    // At rest the model leans a little with the pointer.
    uv.x += uSway * (uv.y - boxCentre.y);

    float outside = max(max(-uv.x, uv.x - 1.0), max(-uv.y, uv.y - 1.0));
    // Feathered, so the picture's own backdrop melts into the one drawn here
    // and its edge never shows on a tall screen.
    float inPicture = 1.0 - smoothstep(-0.09, -0.004, outside);
    float matte = texture2D(uMatte, uv).r * step(outside, 0.0);
    vec3 picture = texture2D(uModel, uv, r * 1.6).rgb;

    // Behind the model: dusk sky while the facade is still parting, then the
    // studio backdrop. A warm glow marks the slot the floor has just left.
    vec3 bg = mix(uSky, backdrop(vScreen), smoothstep(0.12, 0.7, o));
    float across = 1.0 - smoothstep(uSlot.z * 0.48, uSlot.z * 0.56, abs(st.x - uSlot.x));
    float slotGlow =
      exp(-abs(st.y - uSlot.y) / (uSlot.w * 0.75 + 0.0001)) * across * (1.0 - smoothstep(0.06, 0.4, o));
    bg = mix(bg, vec3(1.0, 0.84, 0.6), slotGlow * 0.7);

    // In flight only the model shows; once landed, the whole picture.
    float landed = smoothstep(0.72, 1.0, o);
    float show = max(matte * smoothstep(0.0, 0.14, o), landed * inPicture);
    vec3 col = mix(bg, picture, show);

    gl_FragColor = vec4(col, 1.0);
  }
`;

/* ── The room photograph ─────────────────────────────────────
   Fills the screen like a CSS "cover" image, with a slow push-in on arrival,
   a breath of drift afterwards, and a soft wipe from one room to the next. */

export const roomFragment = /* glsl */ `
  precision highp float;

  uniform sampler2D uFrom;
  uniform sampler2D uTo;
  uniform float uMix;
  uniform vec2 uCanvas;
  uniform float uAspect;       // of the photographs
  uniform float uAlpha;
  uniform float uPush;         // 0 just arriving, 1 settled
  uniform float uTime;
  uniform vec2 uPointer;

  varying vec2 vScreen;

  void main() {
    vec2 p = vScreen - 0.5;
    float screen = uCanvas.x / uCanvas.y;
    if (screen > uAspect) p.y *= uAspect / screen;
    else p.x *= screen / uAspect;

    // Dolly in, then drift.
    p /= mix(1.03, 1.12, uPush);
    p += vec2(sin(uTime * 0.11), cos(uTime * 0.083)) * 0.0045;
    p -= uPointer * vec2(0.007, 0.004);

    vec2 uvFrom = 0.5 + p / (1.0 + 0.05 * uMix);
    vec3 col = texture2D(uFrom, uvFrom).rgb;

    if (uMix > 0.001) {
      // A soft-edged wipe travelling left to right.
      float m = smoothstep(-0.35, 0.35, uMix * 1.7 - 0.35 - vScreen.x);
      if (m > 0.001) {
        vec2 uvTo = 0.5 + p / (1.0 + 0.06 * (1.0 - uMix));
        col = mix(col, texture2D(uTo, uvTo).rgb, m);
      }
    }

    gl_FragColor = vec4(col, uAlpha);
  }
`;
