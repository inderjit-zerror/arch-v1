import gsap from "gsap";
import { FACADE, SKYLINE } from "@/data/tower";

// The camera rig for the tower explorer: one plain object that says where the
// film is. React decides which view is showing, GSAP moves these numbers
// there, and the WebGL scene reads them every frame. Each number eases from
// wherever it currently is, so a visitor can change their mind mid-move.
//
//   tower  →  zoom 0   lit 0   open 0   room 0
//   plan   →  zoom 1   lit 1   open 1   room 0
//   room   →  zoom 1   lit 1   open 1   room 1
export const rig = {
  // Animated
  intro: 0, // 0 → 1 once, when the skyline first appears
  zoom: 0, // skyline → close on the facade
  lit: 0, // the chosen floor's windows coming on, bay by bay
  open: 0, // the facade parts and the model slides out
  room: 0, // flying into the model, through to the room photograph
  mix: 0, // cross-fade from one room photograph to the next

  // Set directly, smoothed in the render loop
  pointerX: 0,
  pointerY: 0,
  band: null, // highlighted floor on the skyline: { left, top, right, bottom }

  // Where the zoom lands (skyline uv) and what the model flies into (model uv)
  focusX: (SKYLINE.left + SKYLINE.right) / 2,
  focusY: 0.5,
  spotX: 0.41,
  spotY: 0.42,
  roomFrom: "living",
  roomTo: "living",

  // Layout, in CSS px relative to the canvas
  canvas: { w: 1, h: 1 },
  skyline: { x: 0, y: 0, w: 1, h: 1 },
  model: { x: 0, y: 0, w: 1, h: 1 },

  // The hotspot layer leans with the model as the pointer moves.
  hotspots: null,

  inView: true,
  reducedMotion: false,
  kick: () => {},
};

// How much larger the close-up shows the tower than the skyline does.
export const ZOOM_SCALE = (FACADE.right - FACADE.left) / (SKYLINE.right - SKYLINE.left);

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => (resolve = done));
  return { promise, resolve, done: false };
};

// Resolved by the scene as each group of pictures reaches the GPU.
export const ready = { plan: deferred(), rooms: {} };

export function resetReady(roomIds) {
  ready.plan = deferred();
  ready.rooms = Object.fromEntries(roomIds.map((id) => [id, deferred()]));
}

const whenReady = (gate, run) => {
  if (!gate || gate.done) run();
  else gate.promise.then(run);
};

function move(key, value, duration, ease, delay = 0, onComplete) {
  gsap.killTweensOf(rig, key);
  if (rig.reducedMotion) {
    rig[key] = value;
    onComplete?.();
    rig.kick();
    return;
  }
  const kick = () => rig.kick();
  gsap.to(rig, {
    [key]: value,
    duration,
    ease,
    delay,
    onUpdate: kick,
    onComplete: () => {
      onComplete?.();
      rig.kick();
    },
  });
}

export const isMoving = () => gsap.isTweening(rig);

// Jump every move in progress to its end (used when tuning, and by tests).
export const finishMoves = () => gsap.getTweensOf(rig).forEach((tween) => tween.progress(1));

let request = 0;

// Each of these returns how long the move takes, so the interface can hold
// its controls back until the camera has settled.

export function goTower() {
  request += 1;
  const fromRoom = rig.room > 0.02;
  const fromPlan = rig.open > 0.02;
  const wait = fromRoom ? 0.55 : 0;
  if (fromRoom) move("room", 0, 0.8, "power2.inOut");
  if (!fromPlan && !fromRoom && rig.zoom < 0.02) return 0;
  // The model slides back into the facade, the lights go off, the camera
  // pulls away.
  move("open", 0, 1.0, "power2.inOut", wait);
  move("lit", 0, 0.5, "power1.out", wait + (fromPlan ? 0.8 : 0));
  move("zoom", 0, 1.1, "power3.inOut", wait + (fromPlan ? 0.85 : 0));
  return wait + (fromPlan ? 1.95 : 1.1);
}

export function goPlan(floor) {
  const id = ++request;
  const fromRoom = rig.room > 0.02;
  const fromTower = rig.open < 0.04;

  if (fromRoom) {
    move("room", 0, 1.15, "power2.inOut");
    move("open", 1, 0.4, "power2.out");
    move("zoom", 1, 0.4, "power2.out");
    move("lit", 1, 0.4, "power2.out");
    return 1.15;
  }

  if (!fromTower) {
    // Already inside (stepping to another floor): just finish any dive. The
    // facade is out of sight, so the camera can re-aim at the new floor.
    if (floor && rig.open > 0.96) {
      rig.focusX = (floor.left + floor.right) / 2;
      rig.focusY = (floor.top + floor.bottom) / 2;
    }
    move("zoom", 1, 0.6, "power2.out");
    move("lit", 1, 0.6, "power2.out");
    move("open", 1, 0.8, "power2.out");
    return 0.4;
  }

  if (floor && rig.zoom < 0.04) {
    rig.focusX = (floor.left + floor.right) / 2;
    rig.focusY = (floor.top + floor.bottom) / 2;
  }

  whenReady(ready.plan, () => {
    if (id !== request) return;
    // Fly to the floor, switch its lights on, then slide it out of the tower.
    move("zoom", 1, 0.95, "power3.inOut");
    move("lit", 1, 0.95, "power1.inOut", 0.7);
    move("open", 1, 1.35, "power2.inOut", 1.65);
  });
  return 3.0;
}

export function goRoom(room) {
  const id = ++request;
  whenReady(ready.rooms[room.id], () => {
    if (id !== request) return;
    if (rig.room < 0.05) {
      // Flying in from the model: aim at this room's hotspot.
      rig.spotX = room.x / 100;
      rig.spotY = room.y / 100;
      gsap.killTweensOf(rig, "mix");
      rig.roomFrom = room.id;
      rig.roomTo = room.id;
      rig.mix = 0;
      move("open", 1, 0.4, "power2.out");
      move("zoom", 1, 0.4, "power2.out");
      move("lit", 1, 0.4, "power2.out");
      move("room", 1, 1.75, "power2.inOut");
      return;
    }
    // Already in a room: wipe across to the next photograph.
    if (rig.roomTo === room.id && rig.mix === 0) return;
    gsap.killTweensOf(rig, "mix");
    if (rig.mix > 0.5) rig.roomFrom = rig.roomTo;
    rig.roomTo = room.id;
    rig.mix = 0;
    move("room", 1, 0.6, "power2.out");
    move("mix", 1, 1.1, "power2.inOut", 0, () => {
      rig.roomFrom = rig.roomTo;
      rig.mix = 0;
    });
  });
  return rig.room < 0.05 ? 1.75 : 0.6;
}

export function playIntro() {
  move("intro", 1, 3.2, "power2.out");
}

// Measures where the DOM stages sit, so the pictures are drawn exactly under
// the controls that are positioned on them.
export function measure(section, skylineStage, modelStage) {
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
  rect(skylineStage, rig.skyline);
  rect(modelStage, rig.model);
  rig.kick();
}
