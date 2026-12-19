// GLSL for the villa explorer.
//
// Every texture is uploaded top row first, so `uv.y` runs downward exactly
// like the percentages the DOM hotspots use. Colours are sampled and written
// as plain sRGB values: no tone mapping, no colour management, so the canvas
// matches the photographs pixel for pixel.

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

/* ── Exterior photograph ─────────────────────────────────────
   One screen-filling triangle. The fragment shader places the photo on the
   same rectangle the DOM stage occupies, then layers on:
   · depth parallax under the pointer and a dolly push-in on load
   · moving water with sparkling reflections
   · the "roof lift": the picture splits on the chosen floor's roofline and
     the two halves fly apart while the camera pushes through the gap. */

export const exteriorVertex = /* glsl */ `
  varying vec2 vScreen;
  void main() {
    vScreen = vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const exteriorFragment = /* glsl */ `
  precision highp float;

  uniform sampler2D uTex;
  uniform sampler2D uMap;      // r: depth (0 far, 1 near)   g: open water
  uniform vec2 uCanvas;        // CSS px
  uniform vec4 uStage;         // x, y, w, h of the picture in CSS px
  uniform float uFade;         // soft edge when the picture doesn't cover
  uniform float uTime;
  uniform vec2 uPointer;       // -1..1, smoothed
  uniform float uIntro;        // 0 → 1 once, on load
  uniform float uOpen;         // 0 closed, 1 fully lifted away
  uniform float uSplit;        // roofline, as uv.y
  uniform float uFocusX;
  uniform vec4 uBand;          // hovered floor: x0, y0, x1, y1
  uniform float uBandGlow;
  uniform float uBlur;

  varying vec2 vScreen;

  ${NOISE}

  float box(vec2 p, vec4 r, float soft) {
    vec2 a = smoothstep(r.xy - soft, r.xy + soft, p);
    vec2 b = 1.0 - smoothstep(r.zw - soft, r.zw + soft, p);
    return a.x * a.y * b.x * b.y;
  }

  void main() {
    vec2 st = (vScreen * uCanvas - uStage.xy) / uStage.zw;

    float o = uOpen;
    float e = o * o;
    float lift = o * o * (3.0 - 2.0 * o);
    vec2 focus = vec2(uFocusX, uSplit);

    // Camera: settle in on load, push through the house on a dive.
    float zoom = mix(1.0 / 1.06, 1.0, uIntro) * (1.0 + 1.15 * e);
    vec2 p = focus + (st - focus) / zoom;
    p.y += 0.035 * e;

    // Roof lift. Above the roofline the picture rises, below it sinks.
    float up = 0.66 * lift;
    float down = 0.52 * lift;
    float edgeTop = uSplit - up;
    float edgeBottom = uSplit + down;
    float feather = 0.0025 + 0.02 * o;

    float inTop = smoothstep(0.0, feather, edgeTop - p.y);
    float inBottom = smoothstep(0.0, feather, p.y - edgeBottom);

    vec2 sTop = vec2(focus.x + (p.x - focus.x) / (1.0 + 0.3 * e), p.y + up);
    vec2 sBottom = vec2(
      focus.x + (p.x - focus.x) / (1.0 + 0.45 * e),
      uSplit + (p.y - edgeBottom) / (1.0 + 0.55 * e)
    );
    vec2 s = p.y < uSplit - up + (up + down) * 0.5 ? sTop : sBottom;
    // Closed, the seam must be invisible.
    float cover = min(1.0, max(inTop, inBottom) + 1.0 - smoothstep(0.0, 0.02, o));

    vec2 data = texture2D(uMap, s).rg;
    float depth = data.r;
    float sea = data.g;

    #ifdef PARALLAX
      // Things nearer than the house drift with the pointer, the sky against it.
      float rest = 1.0 - smoothstep(0.0, 0.35, o);
      s += uPointer * vec2(0.011, 0.006) * (depth - 0.55) * rest;
      // Dolly: near water rushes past faster than the skyline.
      s = focus + (s - focus) / (1.0 + (depth - 0.55) * (0.28 * e - 0.07 * (1.0 - uIntro)));
    #endif

    // Water: two layers of travelling ripples, tighter toward the horizon.
    float glint = 0.0;
    if (sea > 0.01) {
      float reach = clamp((s.y - 0.72) / 0.28, 0.0, 1.0);
      float freq = mix(120.0, 26.0, reach);
      float t = uTime;
      float n1 = noise(vec2(s.x * 7.0 + t * 0.12, s.y * freq - t * 0.9));
      float n2 = noise(vec2(s.x * 13.0 - t * 0.2, s.y * freq * 1.7 + t * 0.6));
      vec2 wobble = vec2(n1 - 0.5, (n2 - 0.5) * 0.7) * mix(0.0012, 0.0075, reach);
      s += wobble * sea;
      glint = pow(n1 * n2, 3.0) * sea;
    }

    // Beyond the picture (portrait screens): a dim, defocused continuation.
    float outside = max(max(-s.x, s.x - 1.0), max(-s.y, s.y - 1.0));
    float spill = smoothstep(-uFade, 0.03, outside);

    vec3 col = texture2D(uTex, s, uBlur + spill * 5.5).rgb;
    col += col * glint * 1.6;
    col *= mix(1.0, 0.42, spill);

    // Hovered floor glows from within.
    col *= 1.0 + 0.2 * uBandGlow * box(s, uBand, 0.012);

    // Warm light spilling out of the opening.
    float gapEdge = min(abs(p.y - edgeTop), abs(p.y - edgeBottom));
    float spillLight = exp(-gapEdge / (0.01 + 0.05 * o)) * sin(3.14159 * min(o * 1.3, 1.0));
    col += vec3(1.0, 0.78, 0.5) * spillLight * 0.42;

    col *= mix(0.82, 1.0, uIntro);

    float fadeOut = 1.0 - smoothstep(0.62, 0.96, o);

    // Inside the opening: only the soft shadow the two halves cast on the plan.
    float gapDepth = min(p.y - edgeTop, edgeBottom - p.y);
    float shadow = 0.6 * exp(-max(gapDepth, 0.0) / 0.07) * (1.0 - smoothstep(0.35, 0.9, o));

    // Premultiplied alpha.
    gl_FragColor = vec4(col * cover, mix(shadow, 1.0, cover)) * fadeOut;
  }
`;

/* ── Cutaway floor plans ─────────────────────────────────────
   A real plane lying on the ground, seen by a real perspective camera, so the
   fly-down and the sliding floor slab are true 3D moves. The plane is larger
   than the picture; beyond the picture it shows a dim, defocused
   continuation, which is what fills portrait screens and the horizon during
   the descent. */

export const planVertex = /* glsl */ `
  uniform float uSpan;
  varying vec2 vUv;
  varying float vDist;
  void main() {
    vUv = (vec2(uv.x, 1.0 - uv.y) - 0.5) * uSpan + 0.5;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vDist = -view.z;
    gl_Position = projectionMatrix * view;
  }
`;

export const planFragment = /* glsl */ `
  precision highp float;

  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform float uNightMix;
  uniform float uGolden;
  uniform float uTime;
  uniform float uAspect;
  uniform float uFade;
  uniform vec4 uPool;          // x0, y0, x1, y1
  uniform vec4 uHouse;         // footprint of this floor
  uniform float uSlab;         // 1: only the footprint is drawn (a sliding slab)
  uniform float uAlpha;
  uniform vec4 uShadow;        // footprint of the slab hovering above
  uniform float uShadowStrength;
  uniform float uShadowSoft;
  uniform float uDim;
  uniform float uFog;
  uniform vec2 uFogRange;

  varying vec2 vUv;
  varying float vDist;

  ${NOISE}

  float box(vec2 p, vec4 r, float soft) {
    vec2 a = smoothstep(r.xy - soft, r.xy + soft, p);
    vec2 b = 1.0 - smoothstep(r.zw - soft, r.zw + soft, p);
    return a.x * a.y * b.x * b.y;
  }

  // Tileable water caustics (after David Hoskins' "Tileable Water Caustic").
  float caustic(vec2 p, float t) {
    vec2 i = p;
    float c = 1.0;
    const float inten = 0.005;
    for (int n = 0; n < CAUSTIC_STEPS; n++) {
      float tt = t * (1.0 - 3.5 / float(n + 1));
      i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
      c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
    }
    c /= float(CAUSTIC_STEPS);
    c = 1.17 - pow(c, 1.4);
    return pow(abs(c), 8.0);
  }

  void main() {
    vec2 uv = vUv;

    float outside = max(max(-uv.x, uv.x - 1.0), max(-uv.y, uv.y - 1.0));
    float spill = smoothstep(-uFade, 0.035, outside);

    // The pool is alive: light ripples across its floor and bends what's below.
    float pool = box(uv, uPool, 0.004);
    float ripple = 0.0;
    if (pool > 0.001) {
      vec2 w = (uv - uPool.xy) * vec2(uAspect, 1.0);
      ripple = caustic(mod(w * 69.0, 6.28318) - 250.0, uTime * 0.5 + 23.0);
      uv += (vec2(noise(w * 30.0 + uTime * 0.35), noise(w * 30.0 - uTime * 0.3)) - 0.5) * 0.0032 * pool;
    }

    float bias = spill * 5.0;
    vec3 day = texture2D(uDay, uv, bias).rgb;
    vec3 night = texture2D(uNight, uv, bias).rgb;
    vec3 col = mix(day, night, uNightMix);

    // Golden hour sits between the two photographs.
    col = mix(col, col * vec3(1.14, 0.96, 0.79) + vec3(0.035, 0.012, 0.0), uGolden);

    col += pool * ripple * mix(vec3(0.16, 0.2, 0.18), vec3(0.1, 0.3, 0.34), uNightMix);

    // Shadow of the floor slab passing overhead.
    col *= 1.0 - uShadowStrength * box(uv, uShadow, uShadowSoft);
    col *= uDim;
    col *= mix(1.0, 0.4, spill);

    // Distance haze while the camera is still low.
    vec3 haze = mix(vec3(0.6, 0.63, 0.68), vec3(0.03, 0.04, 0.065), uNightMix);
    col = mix(col, haze, smoothstep(uFogRange.x, uFogRange.y, vDist) * uFog);

    float alpha = uAlpha * mix(1.0, box(vUv, uHouse, 0.005), uSlab);
    gl_FragColor = vec4(col, alpha);
  }
`;

/* ── 360° room view ──────────────────────────────────────────
   The wide room photograph is wrapped around the viewer as a cylinder:
   the picture fills one half turn, its mirror image the other, so the loop
   never shows a seam. A Panini projection keeps verticals straight while
   giving a wide, immersive field of view. */

export const panoVertex = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vPos = position.xy;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const panoFragment = /* glsl */ `
  precision highp float;

  uniform sampler2D uFrom;
  uniform sampler2D uTo;
  uniform float uMix;
  uniform float uYaw;       // radians
  uniform vec2 uHalf;       // half extent of the view on the projection plane
  uniform float uHeight;    // half height of the cylinder (radius 1)
  uniform float uReveal;

  varying vec2 vPos;

  const float PI = 3.14159265;

  vec3 room(sampler2D tex, vec2 uv) {
    return texture2D(tex, uv).rgb;
  }

  void main() {
    vec2 q = vPos * uHalf;
    // Inverse Panini (d = 1): screen → angle around, height up the wall.
    float theta = 2.0 * atan(q.x * 0.5);
    float h = q.y / (1.0 + q.x * q.x * 0.25);

    vec2 uv = vec2((theta + uYaw) / PI, 0.5 - h / (2.0 * uHeight));

    vec3 col = mix(room(uFrom, uv), room(uTo, uv), uMix);

    float vignette = smoothstep(1.35, 0.35, length(vPos * vec2(0.85, 1.0)));
    col *= mix(0.72, 1.0, vignette);
    col *= uReveal;

    gl_FragColor = vec4(col, 1.0);
  }
`;
