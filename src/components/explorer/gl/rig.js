import gsap from "gsap";
import { FLOORS } from "@/data/villa";

// The camera rig: one plain object that says where the film is.
//
// React decides *which* view is showing; GSAP moves these numbers there; the
// WebGL scene reads them every frame. Each number always eases from wherever
// it currently is, so a visitor can change their mind halfway through a move
// and nothing snaps.
export const rig = {
  // Animated
  open: 0, // 0: the exterior photograph is whole · 1: it has lifted away
  fly: 0, // 0: camera low over the water · 1: directly above the plan
  floor: 0, // 0: ground floor · 1: first-floor slab slid into place
  intro: 0, // 0 → 1 once, when the picture first appears

  // Set directly, smoothed in the render loop
  time: 1,
  pointerX: 0,
  pointerY: 0,
  band: null,

  // Where the dive opens the picture
  split: FLOORS.ground.band.top / 100,
  focusX: 0.5,

  // Layout, in CSS px relative to the canvas
  canvas: { w: 1, h: 1 },
  exterior: { x: 0, y: 0, w: 1, h: 1 },
  plan: { x: 0, y: 0, w: 1, h: 1 },

  inView: true,
  reducedMotion: false,
  kick: () => {},
};

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => (resolve = done));
  return { promise, resolve, done: false };
};

// Resolved by the scene when a floor's textures are on the GPU.
export const floorReady = { ground: deferred(), first: deferred() };

export function resetFloorReady() {
  floorReady.ground = deferred();
  floorReady.first = deferred();
}

function move(key, value, duration, ease, delay = 0) {
  gsap.killTweensOf(rig, key);
  if (rig.reducedMotion) {
    rig[key] = value;
    rig.kick();
    return;
  }
  const kick = () => rig.kick();
  gsap.to(rig, { [key]: value, duration, ease, delay, onUpdate: kick, onComplete: kick });
}

export const isMoving = () => gsap.isTweening(rig);

// Jump every move in progress to its end (used when tuning, and by tests).
export const finishMoves = () => gsap.getTweensOf(rig).forEach((tween) => tween.progress(1));

let request = 0;

// Returns how long the move takes, so the interface can hold its hotspots
// back until the camera has settled.
export function goView(view) {
  const id = ++request;
  const isPlan = view === "ground" || view === "first";

  if (!isPlan) {
    // Back out: the camera drops toward the water, then the house closes up.
    if (rig.open < 0.02) return 0;
    move("fly", 0, 1.35, "power3.inOut");
    move("open", 0, 1.3, "power2.inOut", 0.25);
    return 1.55;
  }

  const target = view === "first" ? 1 : 0;
  const fromExterior = rig.open < 0.04;

  const start = () => {
    if (id !== request) return;
    if (rig.open < 0.04) {
      // Dive: open the picture on this floor's roofline and fly in over it.
      const band = FLOORS[view].band;
      rig.split = band.top / 100;
      rig.focusX = (band.left + band.width / 2) / 100;
      gsap.killTweensOf(rig, "floor");
      rig.floor = target;
      move("open", 1, 1.4, "power2.inOut");
      move("fly", 1, 1.8, "power3.inOut", 0.1);
    } else {
      // Already inside: finish any dive, then slide the slab.
      move("open", 1, 0.8, "power2.out");
      move("fly", 1, 1.0, "power3.out");
      move("floor", target, 1.2, "power3.inOut");
    }
  };

  const ready = floorReady[view];
  if (ready.done) start();
  else ready.promise.then(start);

  return fromExterior ? 1.55 : 1.0;
}

export function playIntro() {
  move("intro", 1, 2.8, "power2.out");
}

// Measures where the DOM stages sit, so the photographs are drawn exactly
// under the hotspots that are positioned on them.
export function measure(section, exteriorStage, planStage) {
  const base = section.getBoundingClientRect();
  if (!base.width || !base.height) return;
  const rect = (element, into) => {
    const box = element.getBoundingClientRect();
    into.x = box.left - base.left;
    into.y = box.top - base.top;
    into.w = box.width;
    into.h = box.height;
  };
  rig.canvas.w = base.width;
  rig.canvas.h = base.height;
  rect(exteriorStage, rig.exterior);
  rect(planStage, rig.plan);
  rig.kick();
}
