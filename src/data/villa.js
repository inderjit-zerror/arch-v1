// Single source of truth for the villa explorer.
// Hotspot and band positions are percentages of the image they sit on, so
// they stay glued to the picture at every screen size.

const IMG = "/images/villa";

export const villa = {
  brand: "Halcyon Bay",
  name: "Villa 04",
  tagline: "Beachfront",
  location: "Palm Jumeirah, Dubai",
  exterior: `${IMG}/exterior.webp`,
  exteriorSmall: `${IMG}/exterior-sm.webp`,
  // 1536 x 864 source
  exteriorRatio: 1536 / 864,
  // 1536 x 960 (source plan + mirrored strip under the top bar)
  planRatio: 1536 / 960,
  // 1792 x 768 room panoramas
  roomRatio: 1792 / 768,
};

export const FLOORS = {
  ground: {
    id: "ground",
    code: "G",
    label: "Ground",
    name: "Ground floor",
    title: "Living level",
    summary: "Living, dining, kitchen & garage",
    day: `${IMG}/plan-ground-day.webp`,
    night: `${IMG}/plan-ground-night.webp`,
    thumb: `${IMG}/thumbs/plan-ground.webp`,
    // Where this floor sits on the exterior photograph.
    band: { left: 29.6, top: 46.9, width: 40, height: 16.9 },
    // Regions of the plan picture as [x0, y0, x1, y1] fractions, used by the
    // WebGL explorer: the building's footprint and the pool.
    house: [0.207, 0.117, 0.796, 0.627],
    pool: [0.2096, 0.7625, 0.793, 0.898],
  },
  first: {
    id: "first",
    code: "01",
    label: "First",
    name: "First floor",
    title: "Private suites",
    summary: "Master suite & guest rooms",
    day: `${IMG}/plan-first-day.webp`,
    night: `${IMG}/plan-first-night.webp`,
    thumb: `${IMG}/thumbs/plan-first.webp`,
    band: { left: 27.9, top: 31.9, width: 43.7, height: 13.2 },
    house: [0.227, 0.107, 0.766, 0.711],
    pool: [0.173, 0.7625, 0.596, 0.9],
  },
};

export const FLOOR_ORDER = ["ground", "first"];

export const ROOMS = [
  {
    id: "living",
    no: "01",
    floor: "ground",
    name: "Living room",
    features: "Double height · Sea view",
    x: 32.9,
    y: 49.6,
  },
  {
    id: "dining",
    no: "02",
    floor: "ground",
    name: "Dining room",
    features: "Seats ten · Opens to the terrace",
    x: 66.7,
    y: 48.6,
  },
  {
    id: "kitchen",
    no: "03",
    floor: "ground",
    name: "Kitchen",
    features: "Marble island · Walnut joinery",
    x: 67.7,
    y: 26.8,
  },
  {
    id: "garage",
    no: "04",
    floor: "ground",
    name: "Garage",
    features: "Two-car gallery",
    x: 30.2,
    y: 25.4,
  },
  {
    id: "pool",
    no: "05",
    floor: "ground",
    name: "Infinity pool",
    features: "Private beach · Gulf view",
    x: 37.5,
    y: 80.6,
  },
  {
    id: "terrace",
    no: "06",
    floor: "ground",
    name: "Sunset terrace",
    features: "Pergola dining · Poolside",
    x: 68.7,
    y: 69.4,
  },
  {
    id: "master-bedroom",
    no: "07",
    floor: "first",
    name: "Master bedroom",
    features: "Sea-view balcony · Sitting area",
    x: 49.2,
    y: 50.4,
  },
  {
    id: "master-bath",
    no: "08",
    floor: "first",
    name: "Master bathroom",
    features: "Freestanding tub · Rain shower",
    x: 30.3,
    y: 46.8,
  },
  {
    id: "dressing",
    no: "09",
    floor: "first",
    name: "Dressing room",
    features: "Walk-in wardrobe · Island",
    x: 68,
    y: 52.2,
  },
  {
    id: "guest-suite",
    no: "10",
    floor: "first",
    name: "Guest suite",
    features: "Ensuite · Garden view",
    x: 35.2,
    y: 28.2,
  },
].map((room) => ({
  ...room,
  image: `${IMG}/rooms/${room.id}.webp`,
  thumb: `${IMG}/thumbs/${room.id}.webp`,
}));

export const roomsOnFloor = (floorId) => ROOMS.filter((room) => room.floor === floorId);
export const getRoom = (id) => ROOMS.find((room) => room.id === id);

// The three shortcuts on the Arrival view, positioned on the exterior photo.
export const ARRIVAL = [
  { roomId: "living", label: "Living room", caption: "Double-height salon", x: 41.6, y: 58.2 },
  { roomId: "master-bedroom", label: "Master suite", caption: "Private retreat", x: 49.6, y: 38.6 },
  { roomId: "pool", label: "Infinity pool", caption: "View of the Gulf", x: 55.4, y: 66.4 },
];

export const FACTS = [
  { value: "4", label: "Bedroom suites" },
  { value: "5", label: "Bathrooms" },
  { value: "6,450", unit: "sq ft", label: "Interior" },
  { value: "28", unit: "m", label: "Private beachfront" },
  { value: "2", label: "Car gallery" },
];

// Fire from anywhere on the page to open a room in the 360° viewer.
export const OPEN_ROOM_EVENT = "villa:open-room";
export const openRoom = (roomId) => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(OPEN_ROOM_EVENT, { detail: roomId }));
};

export const scrollToViewing = () => {
  if (typeof window === "undefined") return;
  const target = document.getElementById("viewing");
  if (!target) return;
  if (window.lenis) window.lenis.scrollTo(target, { duration: 1.6 });
  else target.scrollIntoView({ behavior: "smooth" });
};
