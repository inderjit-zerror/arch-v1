// Everything the tower explorer shows: the building, its floors, the model
// residence and the rooms inside it.
//
// The pictures are 16:9 and 1536 x 864 at source. Positions are measured on
// them and stored as fractions (0–1) of the picture, so the DOM controls and
// the WebGL scene can both use them at any screen size.

const IMG = "/images/tower";
const SRC_W = 1536;
const SRC_H = 864;

export const tower = {
  brand: "The Maren",
  place: "Biscayne Bay · Miami",
  address: "1180 Bayshore Drive, Miami",
  tagline: "Sixty-nine residences above the bay",
  storeys: 26,
  residences: 69,
  completion: "Winter 2028",
  poster: `${IMG}/skyline-poster.webp`,
};

export const picture = (name, tier = "hi") => `${IMG}/${name}-${tier}.webp`;

/* ── The skyline photograph ─────────────────────────────────
   The tower's balcony slabs are evenly spaced, so one measured pitch places
   every floor. */
export const SKYLINE = {
  ratio: 16 / 9,
  left: 656 / SRC_W,
  right: 878 / SRC_W,
  // Underside of the penthouse: the slab above the highest typical floor.
  top: 126 / SRC_H,
  pitch: 22.6 / SRC_H,
  crown: { left: 668 / SRC_W, right: 866 / SRC_W, top: 84 / SRC_H },
};

/* ── The facade close-up ────────────────────────────────────
   The camera lands on this picture after the zoom. Whatever floor was
   chosen, it is the lit row in the middle; `pitch` is one floor down, which
   is where the shader borrows the row's unlit state from. */
export const FACADE = {
  left: 369 / SRC_W,
  right: 1167 / SRC_W,
  rowTop: 393 / SRC_H,
  rowBottom: 474.5 / SRC_H,
  litTop: 397.5 / SRC_H,
  litBottom: 470.5 / SRC_H,
  pitch: 82 / SRC_H,
  // Window bays: the first mullion, and the width of one bay.
  bayStart: 438 / SRC_W,
  bayWidth: 82.4 / SRC_W,
};

/* ── The cutaway model ──────────────────────────────────────
   `box` is the part of the picture the model itself occupies. */
export const MODEL = {
  ratio: 16 / 9,
  box: { left: 105 / SRC_W, top: 88 / SRC_H, right: 1452 / SRC_W, bottom: 772 / SRC_H },
};

/* ── Floors ─────────────────────────────────────────────────
   Twenty-three typical floors (levels 3–25) and the penthouse above them. */
const FIRST_LEVEL = 3;
const TYPICAL_FLOORS = 23;
const SOLD = new Set([4, 7, 12, 17, 21]);
const RESERVED = new Set([9, 15, 23]);

const money = (millions) => `$${millions.toFixed(2)}M`;

const typicalFloor = (index) => {
  // index 0 is the highest typical floor.
  const level = FIRST_LEVEL + TYPICAL_FLOORS - 1 - index;
  const status = SOLD.has(level) ? "sold" : RESERVED.has(level) ? "reserved" : "available";
  const price = money(1.34 + (level - FIRST_LEVEL) * 0.0138);
  return {
    id: `floor-${level}`,
    level,
    label: String(level),
    kind: "residence",
    name: "Residence A",
    summary: "2 Bed · 2.5 Bath · 1,450 SF",
    status,
    price,
    tag: status === "available" ? `Available · From ${price}` : status === "reserved" ? "Reserved" : "Sold",
    top: SKYLINE.top + index * SKYLINE.pitch,
    bottom: SKYLINE.top + (index + 1) * SKYLINE.pitch,
    left: SKYLINE.left,
    right: SKYLINE.right,
  };
};

export const PENTHOUSE = {
  id: "penthouse",
  level: FIRST_LEVEL + TYPICAL_FLOORS,
  label: "PH",
  kind: "penthouse",
  name: "The Penthouse",
  summary: "4 Bed · 4.5 Bath · 4,200 SF",
  status: "appointment",
  price: null,
  tag: "By private appointment",
  top: SKYLINE.crown.top,
  bottom: SKYLINE.top,
  left: SKYLINE.crown.left,
  right: SKYLINE.crown.right,
};

// Top to bottom, the way they stack on screen.
export const FLOORS = [PENTHOUSE, ...Array.from({ length: TYPICAL_FLOORS }, (_, index) => typicalFloor(index))];

export const getFloor = (id) => FLOORS.find((floor) => floor.id === id) || null;

export const STATUS_LABEL = {
  available: "Available",
  reserved: "Reserved",
  sold: "Sold",
  appointment: "By appointment",
};

// The box on the skyline that holds every floor button.
export const FLOOR_STACK = {
  left: SKYLINE.left,
  right: SKYLINE.right,
  top: PENTHOUSE.top,
  bottom: FLOORS[FLOORS.length - 1].bottom,
};

/* ── The residence ──────────────────────────────────────────*/
export const residence = {
  name: "Residence A",
  description:
    "A bay-facing two-bedroom behind a full wall of glass: an open kitchen with a stone island, a primary suite with a spa bath, and a balcony the width of the living room.",
  facts: [
    { value: "2", label: "Bedrooms" },
    { value: "2.5", label: "Bathrooms" },
    { value: "1,450", label: "Interior SF" },
    { value: "120", label: "Balcony SF" },
  ],
};

// `x` and `y` place the hotspot on the model picture, in percent.
export const ROOMS = [
  {
    id: "living",
    name: "Living & Kitchen",
    note: "Thirty feet of glass to the bay",
    x: 41,
    y: 42.4,
    thumb: `${IMG}/living-thumb.webp`,
    alt: "Living room with a curved sofa, dining table and open kitchen, looking over the bay at dusk",
  },
  {
    id: "bedroom",
    name: "Primary Bedroom",
    note: "Wakes to the water, with a walk-in wardrobe",
    x: 25,
    y: 33.4,
    thumb: `${IMG}/bedroom-thumb.webp`,
    alt: "Primary bedroom with an oak headboard wall and floor-to-ceiling windows over the bay at dusk",
  },
  {
    id: "bath",
    name: "Primary Bath",
    note: "Stone tub at the window, rain shower",
    x: 58.3,
    y: 67,
    thumb: `${IMG}/bath-thumb.webp`,
    alt: "Primary bathroom with a freestanding stone tub by the window and a travertine rain shower",
  },
];

export const getRoom = (id) => ROOMS.find((room) => room.id === id) || null;

/* ── Page sections ──────────────────────────────────────────*/
export const FACTS = [
  { value: "26", label: "Storeys" },
  { value: "69", label: "Residences" },
  { value: "3", label: "Per floor" },
  { value: "2028", label: "Completion" },
];

export const AMENITIES = [
  { name: "Bayfront pool deck", detail: "A 75 ft lap pool and cabanas on the level-two terrace, facing west." },
  { name: "Residents' club", detail: "Lounge, private dining room and wine storage on the mezzanine." },
  { name: "Spa and fitness", detail: "Sauna, steam, cold plunge and a studio that opens to the garden." },
  { name: "Private marina", detail: "Twelve slips at the seawall, with a tender dock and paddle storage." },
  { name: "Arrival", detail: "A porte-cochère off Bayshore Drive, valet and a 24-hour concierge." },
  { name: "Service", detail: "Chilled deliveries room, pet spa, EV charging at every parking bay." },
];

// Other sections of the page open a floor in the explorer with this event.
export const OPEN_FLOOR_EVENT = "tower:open-floor";

export function openFloor(id) {
  window.dispatchEvent(new CustomEvent(OPEN_FLOOR_EVENT, { detail: id }));
  const target = document.getElementById("tower");
  if (!target) return;
  if (window.lenis) window.lenis.scrollTo(target);
  else target.scrollIntoView({ behavior: "smooth" });
}

export function scrollToSection(id) {
  const target = document.getElementById(id);
  if (!target) return;
  if (window.lenis) window.lenis.scrollTo(target);
  else target.scrollIntoView({ behavior: "smooth" });
}
