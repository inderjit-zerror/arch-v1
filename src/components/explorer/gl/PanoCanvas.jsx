"use client";
"use no memo";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { getQuality } from "./quality";
import { panoFragment, panoVertex } from "./shaders";
import { blankTexture, disposeTexture, loadTexture, screenTriangle } from "./textures";

// Half height of a radius-1 cylinder whose half turn is one 1792 x 768 photo.
const CYLINDER_HALF_HEIGHT = (Math.PI * (768 / 1792)) / 2;
const CROSSFADE = 0.55;

const ease = (t) => t * t * (3 - 2 * t);

// Draws the room. Where the visitor is looking lives in `control`, owned by
// PanoViewer, so pointer and keyboard input never go through React.
function buildStage() {
  const blank = blankTexture(0, 0, 0);
  const material = new THREE.ShaderMaterial({
    vertexShader: panoVertex,
    fragmentShader: panoFragment,
    uniforms: {
      uFrom: { value: blank },
      uTo: { value: blank },
      uMix: { value: 0 },
      uYaw: { value: Math.PI / 2 },
      uHalf: { value: new THREE.Vector2(1, 0.6) },
      uHeight: { value: CYLINDER_HALF_HEIGHT },
      uReveal: { value: 1 },
    },
    depthTest: false,
    depthWrite: false,
  });
  const triangle = screenTriangle();
  const mesh = new THREE.Mesh(triangle, material);
  mesh.frustumCulled = false;
  return { blank, material, triangle, mesh, from: null, to: null, mix: 0 };
}

function Pano({ src, controlRef, quality, onFail }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);
  const stageRef = useRef(null);

  useEffect(() => {
    const stage = buildStage();
    const handle = controlRef.current;
    stageRef.current = stage;
    scene.add(stage.mesh);
    handle.render = () => invalidate();
    invalidate();
    return () => {
      handle.render = null;
      scene.remove(stage.mesh);
      stageRef.current = null;
      disposeTexture(stage.from);
      disposeTexture(stage.to);
      stage.material.dispose();
      stage.triangle.dispose();
      stage.blank.dispose();
    };
  }, [controlRef, invalidate, scene]);

  // A new room crossfades in over the one on screen.
  useEffect(() => {
    let alive = true;
    loadTexture(src, { maxWidth: quality.roomWidth })
      .then((texture) => {
        if (!alive) {
          disposeTexture(texture);
          return;
        }
        const state = stageRef.current;
        if (!state) {
          disposeTexture(texture);
          return;
        }
        gl.initTexture(texture);
        const uniforms = state.material.uniforms;
        if (state.to) {
          // Still fading to the previous room: land on it first.
          disposeTexture(state.from);
          state.from = state.to;
        }
        state.to = texture;
        state.mix = 0;
        uniforms.uFrom.value = state.from ?? state.blank;
        uniforms.uTo.value = texture;
        uniforms.uMix.value = 0;
        invalidate();
      })
      .catch((error) => {
        if (alive) onFail(error);
      });
    return () => {
      alive = false;
    };
  }, [gl, invalidate, onFail, quality, src]);

  useFrame((_, delta) => {
    const state = stageRef.current;
    if (!state) return;
    const handle = controlRef.current;
    const uniforms = state.material.uniforms;
    uniforms.uYaw.value = handle.turn * Math.PI * 2;
    uniforms.uHalf.value.set(handle.halfX, handle.halfY);

    if (!state.to) return;
    state.mix = Math.min(1, state.mix + Math.min(delta, 0.05) / CROSSFADE);
    if (state.mix < 1) {
      uniforms.uMix.value = ease(state.mix);
      invalidate();
      return;
    }
    disposeTexture(state.from);
    state.from = state.to;
    state.to = null;
    uniforms.uFrom.value = state.from;
    uniforms.uMix.value = 0;
  });

  return null;
}

export default function PanoCanvas({ src, controlRef, onFail }) {
  const [quality] = useState(getQuality);

  return (
    <Canvas
      frameloop="demand"
      dpr={quality.dpr}
      flat
      resize={{ scroll: false, debounce: 0 }}
      gl={{ antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 1);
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
      <Pano src={src} controlRef={controlRef} quality={quality} onFail={onFail} />
    </Canvas>
  );
}
