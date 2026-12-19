"use client";
"use no memo";

import { useEffect, useRef, useState } from "react";
import { Canvas, advance, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FACADE, MODEL, ROOMS, picture } from "@/data/tower";
import { getQuality } from "@/components/explorer/gl/quality";
import { blankTexture, disposeTexture, loadTexture, screenTriangle } from "@/components/explorer/gl/textures";
import { ZOOM_SCALE, finishMoves, isMoving, playIntro, ready, resetReady, rig } from "./rig";
import { modelFragment, roomFragment, screenVertex, towerFragment } from "./shaders";

const MAPS = "/images/tower";
// How far the model leans across the pointer's full travel.
const SWAY = 0.02;

const smooth = (edge0, edge1, x) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

function buildStage(quality) {
  const blank = blankTexture(6, 20, 62);
  const taps = { high: 6, mid: 5, low: 3 }[quality.tier];

  const towerMaterial = new THREE.ShaderMaterial({
    vertexShader: screenVertex,
    fragmentShader: towerFragment,
    defines: { TAPS: taps, ...(quality.parallax ? { PARALLAX: "" } : {}) },
    uniforms: {
      uWide: { value: blank },
      uMap: { value: blank },
      uClose: { value: blank },
      uCanvas: { value: new THREE.Vector2(1, 1) },
      uStage: { value: new THREE.Vector4(0, 0, 1, 1) },
      uTime: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uIntro: { value: 0 },
      uZoom: { value: 0 },
      uSmear: { value: 0 },
      uLit: { value: 0 },
      uOpen: { value: 0 },
      uFocus: { value: new THREE.Vector2(0.5, 0.5) },
      uTarget: {
        value: new THREE.Vector2((FACADE.left + FACADE.right) / 2, (FACADE.rowTop + FACADE.rowBottom) / 2),
      },
      uScale: { value: ZOOM_SCALE },
      uBand: { value: new THREE.Vector4(0, 0, 0, 0) },
      uBandGlow: { value: 0 },
      uRow: { value: new THREE.Vector4(FACADE.left, FACADE.rowTop, FACADE.right, FACADE.rowBottom) },
      uLitRow: { value: new THREE.Vector2(FACADE.litTop, FACADE.litBottom) },
      uPitch: { value: FACADE.pitch },
      uBays: { value: new THREE.Vector2(FACADE.bayStart, FACADE.bayWidth) },
    },
    transparent: true,
    premultipliedAlpha: true,
    depthTest: false,
    depthWrite: false,
  });

  const modelMaterial = new THREE.ShaderMaterial({
    vertexShader: screenVertex,
    fragmentShader: modelFragment,
    uniforms: {
      uModel: { value: blank },
      uMatte: { value: blank },
      uCanvas: { value: new THREE.Vector2(1, 1) },
      uStage: { value: new THREE.Vector4(0, 0, 1, 1) },
      uOpen: { value: 0 },
      uRoom: { value: 0 },
      uSway: { value: 0 },
      uBox: { value: new THREE.Vector4(MODEL.box.left, MODEL.box.top, MODEL.box.right, MODEL.box.bottom) },
      uSlot: { value: new THREE.Vector4(0.5, 0.5, 0.5, 0.1) },
      uSpot: { value: new THREE.Vector2(0.5, 0.5) },
      // The dusk sky either side of the tower in the close-up.
      uSky: { value: new THREE.Vector3(0.0, 0.245, 0.665) },
    },
    depthTest: false,
    depthWrite: false,
  });

  const roomMaterial = new THREE.ShaderMaterial({
    vertexShader: screenVertex,
    fragmentShader: roomFragment,
    uniforms: {
      uFrom: { value: blank },
      uTo: { value: blank },
      uMix: { value: 0 },
      uCanvas: { value: new THREE.Vector2(1, 1) },
      uAspect: { value: 16 / 9 },
      uAlpha: { value: 0 },
      uPush: { value: 0 },
      uTime: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

  const triangle = screenTriangle();
  // Nothing here needs a depth buffer: the draw order is fixed.
  const mesh = (material, order) => {
    const object = new THREE.Mesh(triangle, material);
    object.renderOrder = order;
    object.frustumCulled = false;
    return object;
  };
  const modelMesh = mesh(modelMaterial, 1);
  const roomMesh = mesh(roomMaterial, 2);
  const towerMesh = mesh(towerMaterial, 3);
  modelMesh.visible = false;
  roomMesh.visible = false;

  return {
    blank,
    towerMaterial,
    modelMaterial,
    roomMaterial,
    modelMesh,
    roomMesh,
    towerMesh,
    rooms: {},
    dispose() {
      towerMaterial.dispose();
      modelMaterial.dispose();
      roomMaterial.dispose();
      triangle.dispose();
      blank.dispose();
    },
  };
}

function Scene({ quality, onReady, onFail, onDpr }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);

  // Materials, meshes and textures: built once, mutated every frame.
  const stageRef = useRef(null);

  // Values that ease toward their targets inside the render loop.
  const live = useRef({
    clock: 0,
    glow: 0,
    band: { left: 0, top: 0, right: 0, bottom: 0 },
    px: 0,
    py: 0,
    lean: "",
    dpr: quality.dpr,
    frames: 0,
    slow: 0,
    timer: 0,
  });

  // Load the pictures in the order a visitor meets them.
  useEffect(() => {
    let alive = true;
    const owned = [];
    const stage = buildStage(quality);
    stageRef.current = stage;
    scene.add(stage.modelMesh, stage.roomMesh, stage.towerMesh);
    const tier = quality.textures;

    rig.kick = () => invalidate();
    rig.reducedMotion = quality.reducedMotion;
    resetReady(ROOMS.map((room) => room.id));

    const keep = (texture) => {
      if (!alive) {
        disposeTexture(texture);
        return null;
      }
      owned.push(texture);
      gl.initTexture(texture);
      return texture;
    };

    (async () => {
      try {
        const [wide, map] = await Promise.all([
          loadTexture(picture("skyline", tier)),
          loadTexture(`${MAPS}/skyline-map.png`, { mipmaps: false }),
        ]);
        const wideTexture = keep(wide);
        const mapTexture = keep(map);
        if (!alive) return;
        stage.towerMaterial.uniforms.uWide.value = wideTexture;
        stage.towerMaterial.uniforms.uMap.value = mapTexture;
        invalidate();
        // Give the first real frame a moment to reach the screen.
        requestAnimationFrame(() => {
          if (!alive) return;
          onReady();
          playIntro();
        });

        // The close-up and the model: needed the moment a floor is chosen.
        const [close, model, matte] = await Promise.all([
          loadTexture(picture("facade", tier)),
          loadTexture(picture("model", tier)),
          loadTexture(`${MAPS}/model-map.png`, { mipmaps: false }),
        ]);
        const closeTexture = keep(close);
        const modelTexture = keep(model);
        const matteTexture = keep(matte);
        if (!alive) return;
        stage.towerMaterial.uniforms.uClose.value = closeTexture;
        stage.modelMaterial.uniforms.uModel.value = modelTexture;
        stage.modelMaterial.uniforms.uMatte.value = matteTexture;
        ready.plan.done = true;
        ready.plan.resolve();
        invalidate();

        // The rooms, one at a time so they never compete with a camera move.
        for (const room of ROOMS) {
          const texture = keep(await loadTexture(picture(room.id, tier)));
          if (!alive) return;
          stage.rooms[room.id] = texture;
          ready.rooms[room.id].done = true;
          ready.rooms[room.id].resolve();
        }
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
      scene.remove(stage.modelMesh, stage.roomMesh, stage.towerMesh);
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
    const fast = rig.reducedMotion ? 1 : 1 - Math.exp(-dt * 11);
    const slow = rig.reducedMotion ? 1 : 1 - Math.exp(-dt * 3.5);
    const glowTarget = rig.band ? 1 : 0;
    if (rig.band) {
      // A fresh highlight appears in place; an existing one glides.
      const glide = state.glow < 0.05 ? 1 : fast;
      for (const side of ["left", "top", "right", "bottom"]) {
        state.band[side] += (rig.band[side] - state.band[side]) * glide;
      }
    }
    state.glow += (glowTarget - state.glow) * fast;
    state.px += (rig.pointerX - state.px) * slow;
    state.py += (rig.pointerY - state.py) * slow;
    const bandSettled =
      !rig.band ||
      (Math.abs(rig.band.top - state.band.top) < 0.0002 && Math.abs(rig.band.left - state.band.left) < 0.0002);
    const settled =
      bandSettled &&
      Math.abs(glowTarget - state.glow) < 0.004 &&
      Math.abs(rig.pointerX - state.px) < 0.002 &&
      Math.abs(rig.pointerY - state.py) < 0.002;

    const { canvas, skyline, model } = rig;
    const inside = rig.open > 0.001;
    const roomAlpha = smooth(0.42, 0.84, rig.room);

    // ── Tower: skyline, close-up, the parting facade ─────────
    const tu = stage.towerMaterial.uniforms;
    tu.uCanvas.value.set(canvas.w, canvas.h);
    tu.uStage.value.set(skyline.x, skyline.y, skyline.w, skyline.h);
    tu.uTime.value = state.clock;
    tu.uPointer.value.set(state.px, state.py);
    tu.uIntro.value = rig.intro;
    tu.uZoom.value = rig.zoom;
    tu.uSmear.value = Math.sin(Math.PI * rig.zoom) * 0.17;
    tu.uLit.value = rig.lit;
    tu.uOpen.value = rig.open;
    tu.uFocus.value.set(rig.focusX, rig.focusY);
    tu.uBand.value.set(state.band.left, state.band.top, state.band.right, state.band.bottom);
    tu.uBandGlow.value = state.glow;
    stage.towerMesh.visible = rig.open < 0.999;

    // ── Model ───────────────────────────────────────────────
    // The slot is the lit floor, which the close-up shows on the skyline's
    // stage; the model's own stage sits somewhere else on the screen.
    const mu = stage.modelMaterial.uniforms;
    const atRest = smooth(0.85, 1, rig.open) * (1 - smooth(0, 0.3, rig.room));
    const sway = state.px * SWAY * atRest;
    mu.uCanvas.value.set(canvas.w, canvas.h);
    mu.uStage.value.set(model.x, model.y, model.w, model.h);
    mu.uOpen.value = rig.open;
    mu.uRoom.value = rig.room;
    mu.uSway.value = sway;
    mu.uSpot.value.set(rig.spotX, rig.spotY);
    mu.uSlot.value.set(
      (skyline.x + ((FACADE.left + FACADE.right) / 2) * skyline.w - model.x) / model.w,
      (skyline.y + ((FACADE.rowTop + FACADE.rowBottom) / 2) * skyline.h - model.y) / model.h,
      ((FACADE.right - FACADE.left) * skyline.w) / model.w,
      ((FACADE.rowBottom - FACADE.rowTop) * skyline.h) / model.h
    );
    stage.modelMesh.visible = inside && roomAlpha < 0.999;

    // The hotspots are DOM buttons: lean them exactly as the picture leans.
    if (rig.hotspots) {
      const lean = Math.abs(sway) < 0.00002 ? "" : `matrix(1, 0, ${(-sway * model.w) / model.h}, 1, 0, 0)`;
      if (lean !== state.lean) {
        rig.hotspots.style.transform = lean;
        state.lean = lean;
      }
    }

    // ── Room photograph ─────────────────────────────────────
    const ru = stage.roomMaterial.uniforms;
    ru.uCanvas.value.set(canvas.w, canvas.h);
    ru.uFrom.value = stage.rooms[rig.roomFrom] || stage.blank;
    ru.uTo.value = stage.rooms[rig.roomTo] || stage.blank;
    ru.uMix.value = rig.mix;
    ru.uAlpha.value = roomAlpha;
    ru.uPush.value = smooth(0.35, 1, rig.room);
    ru.uTime.value = state.clock;
    ru.uPointer.value.set(state.px, state.py);
    stage.roomMesh.visible = roomAlpha > 0.001;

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
      // Idle. The skyline's water keeps moving; a room drifts very slowly, so
      // a low frame rate is plenty; the model at rest is perfectly still.
      const onSkyline = rig.zoom < 0.999;
      const inRoom = rig.room > 0.999;
      if (onSkyline) {
        if (quality.idleFps >= 60) invalidate();
        else state.timer = setTimeout(invalidate, 1000 / quality.idleFps);
      } else if (inRoom) {
        state.timer = setTimeout(invalidate, 1000 / 30);
      }
    }
  });

  return null;
}

export default function TowerCanvas({ onReady, onFail }) {
  const [quality] = useState(getQuality);
  const [dpr, setDpr] = useState(quality.dpr);

  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    // Handy in the console while tuning the camera moves.
    window.__tower = { rig, advance, finishMoves, quality };
    return () => {
      delete window.__tower;
    };
  }, [quality]);

  return (
    <Canvas
      frameloop="demand"
      dpr={dpr}
      flat
      resize={{ scroll: false, debounce: 0 }}
      gl={{ antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x06143e, 1);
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
