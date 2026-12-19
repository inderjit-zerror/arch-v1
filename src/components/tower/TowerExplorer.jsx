"use client";
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { supportsWebGL } from "@/components/explorer/gl/quality";
import { goPlan, goRoom, goTower, measure, rig } from "./gl/rig";
import {
  FLOORS,
  FLOOR_STACK,
  OPEN_FLOOR_EVENT,
  ROOMS,
  STATUS_LABEL,
  getFloor,
  getRoom,
  picture,
  residence,
  scrollToSection,
  tower,
} from "@/data/tower";

// three.js and the scene are a separate chunk, fetched after first paint.
const TowerCanvas = dynamic(() => import("./gl/TowerCanvas"), { ssr: false });

// "pending" on the server and during hydration, then the real answer.
const noSubscription = () => () => {};
const readRenderer = () => (supportsWebGL() ? "gl" : "css");
const readPending = () => "pending";

const NAV = [
  { id: "residences", label: "Residences" },
  { id: "penthouse", label: "Penthouse" },
  { id: "amenities", label: "Amenities" },
];

const RESIDENCE_FLOORS = FLOORS.filter((floor) => floor.kind === "residence");
const STACK_HEIGHT = FLOOR_STACK.bottom - FLOOR_STACK.top;
const percent = (value) => `${(value * 100).toFixed(3)}%`;

const describe = (floor) =>
  floor.kind === "penthouse"
    ? `${floor.name}, level ${floor.level}: ${floor.summary}. ${floor.tag}.`
    : `Floor ${floor.label}, ${floor.name}: ${floor.summary}. ${floor.tag}.`;

const Arrow = ({ back = false }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className="tw-arrow" data-back={back}>
    <path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.3" />
  </svg>
);

export default function TowerExplorer() {
  const [view, setView] = useState("tower");
  const [hovered, setHovered] = useState(null);
  // The card keeps its last floor while it fades out.
  const [cardId, setCardId] = useState("floor-19");
  const [floorId, setFloorId] = useState("floor-19");
  const [roomId, setRoomId] = useState("living");
  const [spot, setSpot] = useState(null);
  const [touch, setTouch] = useState(false);
  // How long the camera takes to settle; the controls wait for it.
  const [settle, setSettle] = useState(0);

  // Drawn in WebGL where the GPU allows it; plain photographs with CSS
  // transitions where it doesn't.
  const detected = useSyncExternalStore(noSubscription, readRenderer, readPending);
  const [glFailed, setGlFailed] = useState(false);
  const [glReady, setGlReady] = useState(false);
  const [posterGone, setPosterGone] = useState(false);
  const mode = detected === "gl" && glFailed ? "css" : detected;
  const useGl = mode === "gl";

  const sectionRef = useRef(null);
  const skylineStageRef = useRef(null);
  const modelStageRef = useRef(null);
  const spotsRef = useRef(null);
  const press = useRef({ kind: "mouse", wasActive: false });

  const floor = getFloor(floorId);
  const room = getRoom(roomId);
  const card = getFloor(cardId);
  const floorIndex = RESIDENCE_FLOORS.indexOf(floor);

  const highlight = useCallback((id) => {
    setHovered(id);
    if (id) setCardId(id);
  }, []);

  const showTower = useCallback(() => {
    setView("tower");
    setHovered(null);
    setSpot(null);
    setSettle(useGl ? goTower() : 0.6);
  }, [useGl]);

  const showPlan = useCallback(
    (id) => {
      const next = getFloor(id);
      if (!next) return;
      if (next.kind !== "residence") {
        // The penthouse has no public plan: it is shown by appointment.
        scrollToSection("penthouse");
        return;
      }
      setFloorId(id);
      setCardId(id);
      setHovered(null);
      setSpot(null);
      setView("plan");
      setSettle(useGl ? goPlan(next) : 0.6);
    },
    [useGl]
  );

  const showRoom = useCallback(
    (id) => {
      const next = getRoom(id);
      if (!next) return;
      setRoomId(id);
      setSpot(null);
      setView("room");
      setSettle(useGl ? goRoom(next) : 0.6);
    },
    [useGl]
  );

  const back = useCallback(() => {
    if (view === "room") showPlan(floorId);
    else if (view === "plan") showTower();
  }, [floorId, showPlan, showTower, view]);

  const handleGlReady = useCallback(() => setGlReady(true), []);
  const handleGlFail = useCallback(() => setGlFailed(true), []);

  // Other sections of the page can open a floor here.
  useEffect(() => {
    const onOpen = (event) => showPlan(event.detail);
    window.addEventListener(OPEN_FLOOR_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_FLOOR_EVENT, onOpen);
  }, [showPlan]);

  // Escape steps back out: room → plan → tower.
  useEffect(() => {
    if (view === "tower") return;
    const onKey = (event) => {
      if (event.key === "Escape") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [back, view]);

  // Keep the WebGL scene in step with the page: where the stages sit and
  // whether the explorer is on screen.
  useEffect(() => {
    if (!useGl) return;
    const section = sectionRef.current;
    const update = () => measure(section, skylineStageRef.current, modelStageRef.current);
    update();
    rig.hotspots = spotsRef.current;
    const resize = new ResizeObserver(update);
    resize.observe(section);
    resize.observe(modelStageRef.current);
    window.addEventListener("resize", update);
    const visible = new IntersectionObserver(([entry]) => {
      rig.inView = entry.isIntersecting;
      if (entry.isIntersecting) rig.kick();
    });
    visible.observe(section);
    return () => {
      resize.disconnect();
      visible.disconnect();
      window.removeEventListener("resize", update);
      rig.hotspots = null;
      rig.inView = true;
    };
  }, [useGl]);

  // The shader draws the highlighted floor: the hovered one on the skyline,
  // the chosen one while the camera flies to it.
  useEffect(() => {
    const lit = view === "tower" ? getFloor(hovered) : floor;
    rig.band = lit ? { left: lit.left, top: lit.top, right: lit.right, bottom: lit.bottom } : null;
    rig.kick();
  }, [floor, hovered, view]);

  // Once WebGL has drawn the skyline, the placeholder photograph fades away.
  useEffect(() => {
    if (!glReady) return;
    const timer = setTimeout(() => setPosterGone(true), 1100);
    return () => clearTimeout(timer);
  }, [glReady]);

  const trackPointer = (event) => {
    if (!useGl || event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    rig.pointerX = ((event.clientX - box.left) / box.width) * 2 - 1;
    rig.pointerY = ((event.clientY - box.top) / box.height) * 2 - 1;
    rig.kick();
  };

  const pressFloor = (event, id) => {
    press.current = { kind: event.pointerType, wasActive: hovered === id };
    setTouch(event.pointerType === "touch");
  };

  // A mouse click opens the floor. A first tap only selects it, so the card
  // can be read; a second tap (or the card's button) opens it.
  const clickFloor = (id) => {
    if (press.current.kind === "touch" && !press.current.wasActive) {
      highlight(id);
      return;
    }
    showPlan(id);
  };

  const stepFloor = (direction) => {
    const next = RESIDENCE_FLOORS[floorIndex + direction];
    if (next) showPlan(next.id);
  };

  const cardOn = view === "tower" && hovered !== null;
  const zoomOrigin = `${percent((floor.left + floor.right) / 2)} ${percent((floor.top + floor.bottom) / 2)}`;

  return (
    <section
      ref={sectionRef}
      className="tw"
      id="tower"
      data-view={view}
      data-gl={useGl}
      style={{ "--settle": `${settle}s` }}
      onPointerMove={trackPointer}
      aria-label={`${tower.brand} interactive building explorer`}
    >
      {/* ── WebGL stage: every picture and every camera move ── */}
      {useGl && (
        <div className="tw-gl" role="img" aria-label={`${tower.brand} seen across the bay at dusk`}>
          <TowerCanvas onReady={handleGlReady} onFail={handleGlFail} />
        </div>
      )}

      <div className="tw-frame">
        {/* ── Skyline: one button per floor ─────────────────── */}
        <div className="tw-stage tw-stage--skyline" ref={skylineStageRef} style={{ "--origin": zoomOrigin }}>
          {/* Shown until WebGL takes over, and for good where it can't. */}
          {!(useGl && posterGone) && (
            <img
              src={mode === "css" ? picture("skyline") : tower.poster}
              alt={useGl ? "" : `${tower.brand} seen across the bay at dusk`}
              className="tw-img tw-poster"
              data-hidden={useGl && glReady}
              fetchPriority="high"
              draggable={false}
            />
          )}

          <div
            className="tw-floors"
            inert={view !== "tower"}
            style={{
              left: percent(FLOOR_STACK.left),
              top: percent(FLOOR_STACK.top),
              width: percent(FLOOR_STACK.right - FLOOR_STACK.left),
              height: percent(STACK_HEIGHT),
            }}
          >
            {FLOORS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="tw-floor"
                data-active={hovered === item.id}
                style={{
                  top: percent((item.top - FLOOR_STACK.top) / STACK_HEIGHT),
                  height: percent((item.bottom - item.top) / STACK_HEIGHT),
                }}
                onPointerEnter={(event) => event.pointerType === "mouse" && highlight(item.id)}
                onPointerLeave={(event) => event.pointerType === "mouse" && setHovered(null)}
                onPointerDown={(event) => pressFloor(event, item.id)}
                onFocus={() => highlight(item.id)}
                onBlur={() => setHovered(null)}
                onClick={() => clickFloor(item.id)}
                aria-label={describe(item)}
              />
            ))}
          </div>
        </div>

        {/* ── The card that follows the highlighted floor ───── */}
        <div
          className="tw-card"
          data-on={cardOn}
          data-touch={touch}
          style={{ "--fy": ((card.top + card.bottom) / 2).toFixed(4) }}
          aria-hidden={!touch}
        >
          <span className="tw-card__level">
            <small>{card.kind === "penthouse" ? "Level" : "Floor"}</small>
            <strong>{card.label}</strong>
          </span>
          <span className="tw-card__body">
            <strong>{card.name}</strong>
            <span>{card.summary}</span>
            <em data-status={card.status}>{card.tag}</em>
          </span>
          {touch && (
            <button type="button" className="tw-card__go" tabIndex={cardOn ? 0 : -1} onClick={() => showPlan(card.id)}>
              {card.kind === "penthouse" ? "Enquire" : "View"}
              <Arrow />
            </button>
          )}
        </div>

        {/* ── Cutaway model: one hotspot per room ───────────── */}
        <div className="tw-stage tw-stage--model" ref={modelStageRef}>
          {mode === "css" && (
            <img src={picture("model")} alt="" className="tw-img tw-model-img" loading="lazy" draggable={false} />
          )}
          <div className="tw-spots" ref={spotsRef} inert={view !== "plan"}>
            {ROOMS.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className="tw-spot"
                data-active={spot === item.id}
                style={{ left: `${item.x}%`, top: `${item.y}%`, "--i": index }}
                onPointerEnter={(event) => event.pointerType === "mouse" && setSpot(item.id)}
                onPointerLeave={(event) => event.pointerType === "mouse" && setSpot(null)}
                onFocus={() => setSpot(item.id)}
                onBlur={() => setSpot(null)}
                onClick={() => showRoom(item.id)}
                aria-label={`Step into the ${item.name.toLowerCase()}`}
              >
                <span className="tw-spot__dot" />
                <span className="tw-spot__label">{item.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* ── Room photographs, where WebGL can't draw them ─── */}
        {mode === "css" && (
          <div className="tw-rooms-fallback" aria-hidden="true">
            {ROOMS.map((item) => (
              <img
                key={item.id}
                src={picture(item.id)}
                alt=""
                className="tw-img"
                data-on={view === "room" && roomId === item.id}
                loading="lazy"
                draggable={false}
              />
            ))}
          </div>
        )}
        <div className="tw-scrim" aria-hidden="true" />

        {/* ── Top bar ───────────────────────────────────────── */}
        <div className="tw-top">
          <button type="button" className="tw-brand" onClick={showTower} aria-label={`${tower.brand}: back to the tower`}>
            <span className="tw-brand__mark" aria-hidden="true">
              M
            </span>
            <span className="tw-brand__name">{tower.brand}</span>
            <span className="tw-brand__place">{tower.place}</span>
          </button>
          <nav className="tw-nav" aria-label="Sections">
            {NAV.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  scrollToSection(link.id);
                }}
              >
                {link.label}
              </a>
            ))}
            <button type="button" className="tw-enquire" onClick={() => scrollToSection("enquire")}>
              Enquire
            </button>
          </nav>
        </div>

        {/* ── Tower view: hint and legend ───────────────────── */}
        <div className="tw-foot" data-on={view === "tower"} aria-hidden={view !== "tower"}>
          <div>
            <p className="tw-tagline">{tower.tagline}</p>
            <p className="tw-hint">
              <span className="tw-hint__icon" aria-hidden="true" />
              <span className="tw-hint__mouse">Hover a floor to explore</span>
              <span className="tw-hint__touch">Tap a floor to explore</span>
            </p>
          </div>
          <ul className="tw-legend" aria-label="Availability key">
            <li data-status="available">Available</li>
            <li data-status="reserved">Reserved</li>
            <li data-status="sold">Sold</li>
          </ul>
        </div>

        {/* ── Plan view: the residence panel ────────────────── */}
        <aside className="tw-panel" data-on={view === "plan"} inert={view !== "plan"} aria-label="Residence details">
          <div className="tw-panel__head">
            <p className="tw-eyebrow">
              Floor {floor.label} <i aria-hidden="true">·</i>{" "}
              <span data-status={floor.status}>{STATUS_LABEL[floor.status]}</span>
            </p>
            <div className="tw-step">
              <button type="button" onClick={() => stepFloor(-1)} disabled={floorIndex <= 0} aria-label="Floor above">
                <Arrow />
              </button>
              <button
                type="button"
                onClick={() => stepFloor(1)}
                disabled={floorIndex >= RESIDENCE_FLOORS.length - 1}
                aria-label="Floor below"
              >
                <Arrow />
              </button>
            </div>
          </div>
          <h2 className="tw-panel__title">{residence.name}</h2>

          <dl className="tw-facts">
            {residence.facts.map((fact) => (
              <div key={fact.label}>
                <dd>{fact.value}</dd>
                <dt>{fact.label}</dt>
              </div>
            ))}
          </dl>

          <p className="tw-price" data-status={floor.status}>
            <small>{floor.status === "sold" ? "Last asking" : "From"}</small>
            {floor.price}
          </p>
          <p className="tw-panel__text">{residence.description}</p>

          <ul className="tw-roomlist">
            {ROOMS.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  data-active={spot === item.id}
                  onPointerEnter={(event) => event.pointerType === "mouse" && setSpot(item.id)}
                  onPointerLeave={(event) => event.pointerType === "mouse" && setSpot(null)}
                  onFocus={() => setSpot(item.id)}
                  onBlur={() => setSpot(null)}
                  onClick={() => showRoom(item.id)}
                >
                  <i aria-hidden="true" />
                  <span>{item.name}</span>
                  <Arrow />
                </button>
              </li>
            ))}
          </ul>

          <div className="tw-panel__actions">
            <button type="button" className="tw-btn" onClick={showTower}>
              <Arrow back />
              Back to tower
            </button>
            <button type="button" className="tw-btn tw-btn--solid" onClick={() => scrollToSection("enquire")}>
              Enquire
            </button>
          </div>
        </aside>

        {/* ── Room view ─────────────────────────────────────── */}
        <div className="tw-room" data-on={view === "room"} inert={view !== "room"}>
          <div className="tw-room__info">
            <button type="button" className="tw-btn tw-btn--dark" onClick={() => showPlan(floorId)}>
              <Arrow back />
              Back to floor plan
            </button>
            <div>
              <p className="tw-eyebrow">
                Floor {floor.label} <i aria-hidden="true">·</i> {residence.name}
              </p>
              <h2 className="tw-room__title" aria-live="polite">
                {room.name}
              </h2>
            </div>
          </div>
          <div className="tw-tabs" role="tablist" aria-label="Rooms">
            {ROOMS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={roomId === item.id}
                onClick={() => showRoom(item.id)}
              >
                {item.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
