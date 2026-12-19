"use client";
"use no memo";

import { useEffect, useRef, useState } from "react";
import { Canvas, advance, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FLOORS } from "@/data/villa";
import { getQuality } from "./quality";
import { finishMoves, floorReady, isMoving, playIntro, resetFloorReady, rig } from "./rig";
import { exteriorFragment, exteriorVertex, planFragment, planVertex } from "./shaders";
import { blankTexture, disposeTexture, loadTexture, screenTriangle } from "./textures";

const GL = "/images/villa/gl";

// The plan lies on the ground: 16 x 10 world units, sea side toward +Z.
const PLAN_W = 16;
const PLAN_D = 10;
// The plane is three times the picture, so there is ground all the way to the
// horizon while the camera is low, and on tall portrait screens.
const SPAN = 3;
const FOV = 32;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
// Where the camera starts a dive from: 52° above the horizon, closer in.
const LOW_PITCH = THREE.MathUtils.degToRad(52);
const HIGH_PITCH = Math.PI / 2;
// The first-floor slab arrives from behind the house, 2.6 units up.
const SLAB_TRAVEL = 0.92;
const SLAB_HEIGHT = 2.6;

const smooth = (edge0, edge1, x) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

function planMaterial(floor, quality, blank, transparent) {
  return new THREE.ShaderMaterial({
    vertexShader: planVertex,
    fragmentShader: planFragment,
    defines: { CAUSTIC_STEPS: quality.caustics },
    uniforms: {
      uDay: { value: blank },
      uNight: { value: blank },
      uNightMix: { value: 1 },
      uGolden: { value: 0 },
      uTime: { value: 0 },
      uAspect: { value: PLAN_W / PLAN_D },
      uSpan: { value: SPAN },
      uFade: { value: 0 },
      uPool: { value: new THREE.Vector4(...floor.pool) },
      uHouse: { value: new THREE.Vector4(...floor.house) },
      uSlab: { value: 0 },
      uAlpha: { value: 1 },
      uShadow: { value: new THREE.Vector4(0, 0, 0, 0) },
      uShadowStrength: { value: 0 },
      uShadowSoft: { value: 0.02 },
      uDim: { value: 1 },
      uFog: { value: 0 },
      uFogRange: { value: new THREE.Vector2(20, 60) },
    },
    transparent,
    depthTest: false,
    depthWrite: false,
  });
}

function buildStage(quality) {
  const blank = blankTexture();

  const exterior = new THREE.ShaderMaterial({
    vertexShader: exteriorVertex,
    fragmentShader: exteriorFragment,
    defines: quality.parallax ? { PARALLAX: "" } : {},
    uniforms: {
      uTex: { value: blank },
      uMap: { value: blank },
      uCanvas: { value: new THREE.Vector2(1, 1) },
      uStage: { value: new THREE.Vector4(0, 0, 1, 1) },
      uFade: { value: 0 },
      uTime: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uIntro: { value: 0 },
      uOpen: { value: 0 },
      uSplit: { value: 0.47 },
      uFocusX: { value: 0.5 },
      uBand: { value: new THREE.Vector4(0, 0, 0, 0) },
      uBandGlow: { value: 0 },
      uBlur: { value: 0 },
    },
    transparent: true,
    premultipliedAlpha: true,
    depthTest: false,
    depthWrite: false,
  });

  const plans = {
    ground: planMaterial(FLOORS.ground, quality, blank, false),
    first: planMaterial(FLOORS.first, quality, blank, true),
  };

  const triangle = screenTriangle();
  const plane = new THREE.PlaneGeometry(PLAN_W * SPAN, PLAN_D * SPAN);

  // Nothing here needs a depth buffer: the draw order is fixed.
  const mesh = (geometry, material, order) => {
    const object = new THREE.Mesh(geometry, material);
    object.renderOrder = order;
    object.frustumCulled = false;
    return object;
  };
  const groundMesh = mesh(plane, plans.ground, 1);
  const firstMesh = mesh(plane, plans.first, 2);
  const exteriorMesh = mesh(triangle, exterior, 3);
  groundMesh.rotation.x = -Math.PI / 2;
  firstMesh.rotation.x = -Math.PI / 2;
  groundMesh.visible = false;
  firstMesh.visible = false;

  return {
    blank,
    exterior,
    plans,
    groundMesh,
    firstMesh,
    exteriorMesh,
    dispose() {
      exterior.dispose();
      plans.ground.dispose();
      plans.first.dispose();
      triangle.dispose();
      plane.dispose();
      blank.dispose();
    },
  };
}

function Scene({ quality, onReady, onFail, onDpr }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);

  // Materials, meshes and textures: built once, mutated every frame.
  const stageRef = useRef(null);

  // Values that ease toward their targets inside the render loop.
  const live = useRef({
    clock: 0,
    night: 1,
    golden: 0,
    glow: 0,
    px: 0,
    py: 0,
    dpr: quality.dpr,
    frames: 0,
    slow: 0,
    timer: 0,
  });

  // Load the pictures: the exterior first, the plans once it is on screen.
  useEffect(() => {
    let alive = true;
    const owned = [];
    const stage = buildStage(quality);
    stageRef.current = stage;
    scene.add(stage.groundMesh, stage.firstMesh, stage.exteriorMesh);
    const anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    const tier = quality.textures;

    rig.kick = () => invalidate();
    rig.reducedMotion = quality.reducedMotion;
    resetFloorReady();

    const keep = (texture) => {
      if (!alive) {
        disposeTexture(texture);
        return null;
      }
      owned.push(texture);
      gl.initTexture(texture);
      return texture;
    };

    const loadFloor = async (id) => {
      const [night, day] = await Promise.all([
        loadTexture(`${GL}/plan-${id}-night-${tier}.webp`, { anisotropy }),
        loadTexture(`${GL}/plan-${id}-day-${tier}.webp`, { anisotropy }),
      ]);
      const nightTexture = keep(night);
      const dayTexture = keep(day);
      if (!alive) return;
      stage.plans[id].uniforms.uNight.value = nightTexture;
      stage.plans[id].uniforms.uDay.value = dayTexture;
      floorReady[id].done = true;
      floorReady[id].resolve();
      invalidate();
    };

    (async () => {
      try {
        const [photo, map] = await Promise.all([
          loadTexture(`${GL}/exterior-${tier}.webp`),
          loadTexture(`${GL}/exterior-map.png`, { mipmaps: false }),
        ]);
        const photoTexture = keep(photo);
        const mapTexture = keep(map);
        if (!alive) return;
        stage.exterior.uniforms.uTex.value = photoTexture;
        stage.exterior.uniforms.uMap.value = mapTexture;
        invalidate();
        // Give the first real frame a moment to reach the screen.
        requestAnimationFrame(() => {
          if (!alive) return;
          onReady();
          playIntro();
        });
        await loadFloor("ground");
        await loadFloor("first");
      } catch (error) {
        if (alive) onFail(error);
      }
    })();

    const wake = () => invalidate();
    document.addEventListener("visibilitychange", wake);

    const state = live.current;
    return () => {
      alive = false;
      rig.kick = () => {};
      clearTimeout(state.timer);
      document.removeEventListener("visibilitychange", wake);
      scene.remove(stage.groundMesh, stage.firstMesh, stage.exteriorMesh);
      stageRef.current = null;
      owned.forEach(disposeTexture);
      stage.dispose();
    };
  }, [gl, invalidate, onFail, onReady, quality, scene]);

  useFrame((_, delta) => {
    const stage = stageRef.current;
    if (!stage) return;
    const state = live.current;
    const dt = Math.min(delta, 0.05);
    const moving = isMoving();
    if (!rig.reducedMotion) state.clock += dt;

    // ── Ease the directly-set values ────────────────────────
    const nightTarget = smooth(0.3, 0.92, rig.time);
    const goldenTarget = Math.sin(Math.PI * smooth(0.18, 1.05, rig.time)) * (1 - nightTarget * 0.55) * 0.8;
    const glowTarget = rig.band ? 1 : 0;
    const fast = rig.reducedMotion ? 1 : 1 - Math.exp(-dt * 9);
    const slow = rig.reducedMotion ? 1 : 1 - Math.exp(-dt * 3.5);
    state.night += (nightTarget - state.night) * fast;
    state.golden += (goldenTarget - state.golden) * fast;
    state.glow += (glowTarget - state.glow) * fast;
    state.px += (rig.pointerX - state.px) * slow;
    state.py += (rig.pointerY - state.py) * slow;
    const settled =
      Math.abs(nightTarget - state.night) < 0.002 &&
      Math.abs(goldenTarget - state.golden) < 0.002 &&
      Math.abs(glowTarget - state.glow) < 0.004 &&
      Math.abs(rig.pointerX - state.px) < 0.002 &&
      Math.abs(rig.pointerY - state.py) < 0.002;

    const { canvas, exterior: ext, plan } = rig;
    const covers = (box) => box.y <= 0.5 && box.y + box.h >= canvas.h - 0.5;

    // ── Exterior photograph ─────────────────────────────────
    const eu = stage.exterior.uniforms;
    eu.uCanvas.value.set(canvas.w, canvas.h);
    eu.uStage.value.set(ext.x, ext.y, ext.w, ext.h);
    eu.uFade.value = covers(ext) ? 0 : 0.14;
    eu.uTime.value = state.clock;
    eu.uPointer.value.set(state.px, state.py);
    eu.uIntro.value = rig.intro;
    eu.uOpen.value = rig.open;
    eu.uSplit.value = rig.split;
    eu.uFocusX.value = rig.focusX;
    eu.uBlur.value = Math.sin(Math.PI * rig.open) * 1.1;
    eu.uBandGlow.value = state.glow;
    if (rig.band) {
      const band = FLOORS[rig.band].band;
      eu.uBand.value.set(band.left / 100, band.top / 100, (band.left + band.width) / 100, (band.top + band.height) / 100);
    }
    stage.exteriorMesh.visible = rig.open < 0.999;

    // ── Camera ──────────────────────────────────────────────
    // At rest it hangs straight above the plan, at exactly the height that
    // makes the plane fill the DOM stage — so the hotspots line up.
    const fly = rig.fly;
    const restHeight = (PLAN_D * canvas.h) / (2 * TAN * plan.h);
    const restX = -((plan.x + plan.w / 2 - canvas.w / 2) * PLAN_W) / plan.w;
    const restZ = -((plan.y + plan.h / 2 - canvas.h / 2) * PLAN_D) / plan.h;
    const pitch = lerp(LOW_PITCH, HIGH_PITCH, fly);
    const distance = lerp(restHeight * 0.6, restHeight, fly);
    const targetX = lerp(0, restX, fly);
    const targetZ = lerp(1.4, restZ, fly);
    camera.position.set(targetX, Math.sin(pitch) * distance, targetZ + Math.cos(pitch) * distance);
    camera.rotation.set(-pitch, 0, 0);

    // ── Floor plans ─────────────────────────────────────────
    const inside = rig.open > 0.001;
    const slide = rig.floor;
    const away = 1 - slide;
    const fade = covers(plan) ? 0 : 0.1;
    const fog = (1 - fly) * 0.9;

    for (const material of [stage.plans.ground, stage.plans.first]) {
      const u = material.uniforms;
      u.uNightMix.value = state.night;
      u.uGolden.value = state.golden;
      u.uTime.value = state.clock;
      u.uFade.value = fade;
      u.uFog.value = fog;
      u.uFogRange.value.set(distance * 1.1, distance * 2.5);
    }

    const ground = stage.plans.ground.uniforms;
    const house = FLOORS.first.house;
    ground.uShadow.value.set(house[0], house[1] - away * SLAB_TRAVEL, house[2], house[3] - away * SLAB_TRAVEL);
    ground.uShadowStrength.value = 0.55 * smooth(0, 0.12, slide);
    ground.uShadowSoft.value = 0.012 + 0.07 * away;
    ground.uDim.value = 1 - 0.28 * slide;

    const first = stage.plans.first.uniforms;
    first.uAlpha.value = smooth(0, 0.1, slide);
    first.uSlab.value = 1 - smooth(0.6, 1, slide);

    stage.groundMesh.visible = inside && slide < 0.999;
    stage.firstMesh.visible = inside && slide > 0.001;
    stage.firstMesh.position.set(0, SLAB_HEIGHT * away, -PLAN_D * SLAB_TRAVEL * away);
    stage.firstMesh.rotation.x = -Math.PI / 2 + 0.2 * Math.sin(Math.PI * slide);

    // ── Keep rendering only while there is something to see ──
    clearTimeout(state.timer);
    if (!rig.inView || document.hidden) return;

    if (moving || !settled) {
      invalidate();
      // Shed resolution if this device can't hold the frame rate in motion.
      if (moving && delta < 0.2) {
        state.frames += 1;
        if (delta > 0.03) state.slow += 1;
        if (state.frames >= 40) {
          if (state.slow > 20 && state.dpr > quality.minDpr) {
            state.dpr = Math.max(quality.minDpr, state.dpr - 0.25);
            onDpr(state.dpr);
          }
          state.frames = 0;
          state.slow = 0;
        }
      }
    } else if (!rig.reducedMotion) {
      // Idle: only the water moves. Weak devices get it at half rate.
      if (quality.idleFps >= 60) invalidate();
      else state.timer = setTimeout(invalidate, 1000 / quality.idleFps);
    }
  });

  return null;
}

export default function VillaCanvas({ onReady, onFail }) {
  const [quality] = useState(getQuality);
  const [dpr, setDpr] = useState(quality.dpr);

  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    // Handy in the console while tuning the camera moves.
    window.__villa = { rig, advance, finishMoves, quality };
    return () => {
      delete window.__villa;
    };
  }, [quality]);

  return (
    <Canvas
      frameloop="demand"
      dpr={dpr}
      flat
      resize={{ scroll: false, debounce: 0 }}
      gl={{ antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" }}
      camera={{ fov: FOV, near: 0.1, far: 500, position: [0, 20, 0] }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x0b0c10, 1);
        gl.domElement.addEventListener(
          "webglcontextlost",
          (event) => {
            event.preventDefault();
            onFail(new Error("WebGL context lost"));
          },
          { once: true }
        );
      }}
    >
      <Scene quality={quality} onReady={onReady} onFail={onFail} onDpr={setDpr} />
    </Canvas>
  );
}
