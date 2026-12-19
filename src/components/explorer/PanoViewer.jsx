"use client";
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { villa } from "@/data/villa";

const PanoCanvas = dynamic(() => import("./gl/PanoCanvas"), { ssr: false });

// Half height of the view on the projection plane, and the widest half angle
// the Panini projection is allowed before the edges start to stretch.
const VIEW_HALF_HEIGHT = 0.6;
const MAX_HALF_WIDTH = 2 * Math.tan((62 * Math.PI) / 360);

// Drag-to-look-around viewer.
//
// The wide room photograph fills half a turn and its mirror image the other
// half, so looking around never hits an edge and the join is seamless; one
// full loop reads as 360° on the compass.
//
// With WebGL the pair is wrapped around the visitor as a cylinder and drawn
// with real perspective (gl/PanoCanvas). Without it, the same loop is a flat
// strip that slides sideways. Input, inertia and the compass are shared.
export default function PanoViewer({ src, alt, webgl, onHeading }) {
  const wrapRef = useRef(null);
  const trackRef = useRef(null);
  const hintRef = useRef(null);
  const headingCb = useRef(onHeading);
  // `turn` is where the visitor is looking, 0..1 around the room.
  const control = useRef({ turn: 0.25, velocity: 0, drift: true, halfX: 1, halfY: VIEW_HALF_HEIGHT, render: null });
  const [failed, setFailed] = useState(false);
  const gl = webgl && !failed;

  const handleFail = useCallback(() => setFailed(true), []);

  useEffect(() => {
    headingCb.current = onHeading;
  }, [onHeading]);

  // Each room opens looking at the middle of its photograph.
  useEffect(() => {
    const state = control.current;
    state.turn = 0.25;
    state.velocity = 0;
    state.drift = true;
  }, [src]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const state = control.current;

    let viewW = 1;
    let loopW = 2;
    let perPixel = 0.001; // turns per pixel of drag
    let dragging = false;
    let lastX = 0;
    let drawn = -1;

    const measure = () => {
      const { width, height } = wrap.getBoundingClientRect();
      if (!width || !height) return;
      viewW = width;
      if (gl) {
        const aspect = width / height;
        state.halfX = Math.min(MAX_HALF_WIDTH, VIEW_HALF_HEIGHT * aspect);
        state.halfY = state.halfX / aspect;
        perPixel = (2 * state.halfX) / width / (Math.PI * 2);
      } else {
        loopW = height * villa.roomRatio * 2;
        perPixel = 1 / loopW;
      }
      drawn = -1;
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const draw = () => {
      if (gl) {
        state.render?.();
      } else if (trackRef.current) {
        const offset = (((state.turn * loopW - viewW / 2) % loopW) + loopW) % loopW;
        trackRef.current.style.transform = `translate3d(${-offset}px,0,0)`;
      }
      headingCb.current?.(state.turn * 360);
    };

    let frame;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(48, now - last) / 16.67;
      last = now;

      if (!dragging) {
        state.turn += state.velocity * dt;
        state.velocity *= Math.pow(0.93, dt);
        if (Math.abs(state.velocity) < 0.00001) state.velocity = 0;
        if (state.drift && !reduceMotion && state.velocity === 0) state.turn += 0.00014 * dt;
      }
      state.turn = ((state.turn % 1) + 1) % 1;

      // Only touch the GPU when the view actually changed.
      if (state.turn !== drawn) {
        drawn = state.turn;
        draw();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    const stopHint = () => {
      state.drift = false;
      if (hintRef.current) hintRef.current.dataset.hidden = "true";
    };

    const onDown = (event) => {
      dragging = true;
      lastX = event.clientX;
      state.velocity = 0;
      wrap.setPointerCapture?.(event.pointerId);
      wrap.dataset.dragging = "true";
      stopHint();
    };
    const onMove = (event) => {
      if (!dragging) return;
      const dx = event.clientX - lastX;
      lastX = event.clientX;
      state.turn -= dx * perPixel;
      state.velocity = -dx * perPixel;
    };
    const onUp = (event) => {
      if (!dragging) return;
      dragging = false;
      wrap.releasePointerCapture?.(event.pointerId);
      wrap.dataset.dragging = "false";
    };
    const onKey = (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      event.stopPropagation();
      stopHint();
      state.velocity += (event.key === "ArrowRight" ? 1 : -1) * 0.006;
    };

    wrap.addEventListener("pointerdown", onDown);
    wrap.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointerup", onUp);
    wrap.addEventListener("pointercancel", onUp);
    wrap.addEventListener("keydown", onKey);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      wrap.removeEventListener("pointerdown", onDown);
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerup", onUp);
      wrap.removeEventListener("pointercancel", onUp);
      wrap.removeEventListener("keydown", onKey);
    };
  }, [gl]);

  return (
    <div
      ref={wrapRef}
      className="pano"
      tabIndex={0}
      role="img"
      aria-label={`${alt}. Drag, or use the left and right arrow keys, to look around.`}
    >
      {gl ? (
        <div className="pano__gl">
          <PanoCanvas src={src} controlRef={control} onFail={handleFail} />
        </div>
      ) : (
        <div ref={trackRef} className="pano__track">
          {[0, 1, 2, 3].map((index) => (
            <img
              key={index}
              src={src}
              alt=""
              draggable={false}
              className="pano__tile"
              data-flip={index % 2 === 1}
            />
          ))}
        </div>
      )}
      <div className="pano__shade" aria-hidden="true" />
      <div ref={hintRef} className="pano__hint" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M8 7 3 12l5 5M16 7l5 5-5 5M3 12h18" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Drag to look around
      </div>
    </div>
  );
}
