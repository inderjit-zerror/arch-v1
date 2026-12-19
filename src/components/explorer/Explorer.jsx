"use client";
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import RoomModal from "./RoomModal";
import { supportsWebGL } from "./gl/quality";
import { goView, measure, rig } from "./gl/rig";
import {
  ARRIVAL,
  FLOORS,
  FLOOR_ORDER,
  OPEN_ROOM_EVENT,
  getRoom,
  roomsOnFloor,
  scrollToViewing,
  villa,
} from "@/data/villa";

// three.js and the scene are a separate chunk, fetched after first paint.
const VillaCanvas = dynamic(() => import("./gl/VillaCanvas"), { ssr: false });

// "pending" on the server and during hydration, then the real answer.
const noSubscription = () => () => {};
const readRenderer = () => (supportsWebGL() ? "gl" : "css");
const readPending = () => "pending";

const isPlanView = (view) => view === "ground" || view === "first";

const VIEWS = [
  { id: "villa", label: "Villa" },
  { id: "ground", label: "Ground" },
  { id: "first", label: "First" },
  { id: "arrival", label: "Arrival" },
];

const SUBTITLE = {
  villa: villa.tagline,
  ground: "Ground",
  first: "First",
  arrival: "Arrival",
};

const smooth = (edge0, edge1, x) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

// Slider 0 → 1 runs from noon to half past seven.
const formatTime = (t) => {
  const minutes = Math.round((12 * 60 + t * 7.5 * 60) / 15) * 15;
  const hour24 = Math.floor(minutes / 60);
  const hour = hour24 > 12 ? hour24 - 12 : hour24;
  return `${hour}:${String(minutes % 60).padStart(2, "0")} PM`;
};

export default function Explorer() {
  const [view, setView] = useState("villa");
  const [time, setTime] = useState(1);
  const [roomId, setRoomId] = useState(null);
  const [roomOpen, setRoomOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuFloor, setMenuFloor] = useState("ground");
  const [band, setBand] = useState(null);
  const [origin, setOrigin] = useState(null);
  // How long the camera takes to settle; hotspots wait for it.
  const [settle, setSettle] = useState(0.75);

  // The explorer is drawn in WebGL where the GPU allows it, and falls back to
  // the plain photographs (with CSS transitions) where it doesn't.
  const detected = useSyncExternalStore(noSubscription, readRenderer, readPending);
  const [glFailed, setGlFailed] = useState(false);
  const [glReady, setGlReady] = useState(false);
  const [posterGone, setPosterGone] = useState(false);
  const mode = detected === "gl" && glFailed ? "css" : detected;
  const useGl = mode === "gl";

  const sectionRef = useRef(null);
  const exteriorStageRef = useRef(null);
  const planStageRef = useRef(null);
  const tabsRef = useRef(null);
  const pillRef = useRef(null);
  const closeTimer = useRef(null);

  const isPlan = isPlanView(view);
  const night = smooth(0.3, 0.92, time);
  const golden = Math.sin(Math.PI * smooth(0.18, 1.05, time)) * 0.9;

  const changeView = useCallback(
    (next) => {
      setView(next);
      setBand(null);
      if (isPlanView(next)) setMenuFloor(next);
      if (useGl) setSettle(goView(next));
    },
    [useGl]
  );

  const go = useCallback(
    (next) => {
      changeView(next);
      setMenuOpen(false);
    },
    [changeView]
  );

  // `from` is the control that opened the room: the viewer grows out of it.
  const showRoom = useCallback((id, from) => {
    clearTimeout(closeTimer.current);
    if (from?.getBoundingClientRect) {
      const box = from.getBoundingClientRect();
      setOrigin({
        x: box.left + box.width / 2 - window.innerWidth / 2,
        y: box.top + box.height / 2 - window.innerHeight / 2,
      });
    } else {
      setOrigin(null);
    }
    setRoomId(id);
    setRoomOpen(true);
    setMenuOpen(false);
  }, []);

  const handleGlReady = useCallback(() => setGlReady(true), []);
  const handleGlFail = useCallback(() => setGlFailed(true), []);

  const hideRoom = useCallback(() => {
    setRoomOpen(false);
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setRoomId(null), 450);
  }, []);

  // Other sections of the page can open a room in the viewer.
  useEffect(() => {
    const onOpen = (event) => showRoom(event.detail);
    window.addEventListener(OPEN_ROOM_EVENT, onOpen);
    return () => {
      window.removeEventListener(OPEN_ROOM_EVENT, onOpen);
      clearTimeout(closeTimer.current);
    };
  }, [showRoom]);

  // Slide the highlight pill under the active tab.
  useLayoutEffect(() => {
    const tabs = tabsRef.current;
    const pill = pillRef.current;
    if (!tabs || !pill) return;
    const place = () => {
      const active = tabs.querySelector('[aria-selected="true"]');
      if (!active) return;
      pill.style.width = `${active.offsetWidth}px`;
      pill.style.transform = `translateX(${active.offsetLeft}px)`;
    };
    place();
    // Tab widths change when the web font swaps in and when the viewport
    // (and with it the root font-size) changes.
    document.fonts?.ready.then(place);
    const observer = new ResizeObserver(place);
    observer.observe(tabs);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [view]);

  // Keep the WebGL scene in step with the page: where the stages sit, whether
  // the explorer is on screen, the time of day and the hovered floor.
  useEffect(() => {
    if (!useGl) return;
    const section = sectionRef.current;
    const update = () => measure(section, exteriorStageRef.current, planStageRef.current);
    update();
    const resize = new ResizeObserver(update);
    resize.observe(section);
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
      rig.inView = true;
    };
  }, [useGl]);

  useEffect(() => {
    rig.time = time;
    rig.band = band;
    rig.kick();
  }, [time, band]);

  // Once WebGL has drawn the exterior, the placeholder photograph fades away.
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

  const exteriorState = view === "villa" ? "villa" : view === "arrival" ? "arrival" : "out";
  const activeFloor = isPlan ? FLOORS[view] : null;
  const room = roomId ? getRoom(roomId) : null;

  return (
    <>
      <section
        ref={sectionRef}
        className="ex"
        id="explorer"
        data-view={view}
        data-gl={useGl}
        style={{ "--settle": `${settle}s` }}
        onPointerMove={trackPointer}
        aria-label={`${villa.name} interactive explorer`}
      >
        {/* ── WebGL stage: exterior, plans and every camera move ── */}
        {useGl && (
          <div className="ex-gl" role="img" aria-label={`${villa.name} seen from the water at sunset`}>
            <VillaCanvas onReady={handleGlReady} onFail={handleGlFail} />
          </div>
        )}

        {/* ── Exterior photograph ───────────────────────────── */}
        <div className="ex-layer ex-exterior" data-state={exteriorState} inert={exteriorState === "out"}>
          {mode === "css" && <div className="ex-backdrop" style={{ backgroundImage: `url(${villa.exteriorSmall})` }} />}
          <div className="ex-stage ex-stage--exterior" ref={exteriorStageRef}>
            {/* Shown until WebGL takes over, and for good where it can't. */}
            {!(useGl && posterGone) && (
              <img
                src={mode === "css" ? villa.exterior : villa.exteriorSmall}
                alt={useGl ? "" : `${villa.name} seen from the water at sunset`}
                className="ex-img ex-poster"
                data-hidden={useGl && glReady}
                fetchPriority="high"
                draggable={false}
              />
            )}

            {FLOOR_ORDER.map((id) => {
              const floor = FLOORS[id];
              return (
                <button
                  key={id}
                  type="button"
                  className="ex-band"
                  data-active={band === id}
                  style={{
                    left: `${floor.band.left}%`,
                    top: `${floor.band.top}%`,
                    width: `${floor.band.width}%`,
                    height: `${floor.band.height}%`,
                  }}
                  disabled={view !== "villa"}
                  onMouseEnter={() => setBand(id)}
                  onMouseLeave={() => setBand(null)}
                  onFocus={() => setBand(id)}
                  onBlur={() => setBand(null)}
                  onClick={() => go(id)}
                  aria-label={`Open the ${floor.name.toLowerCase()}: ${floor.summary}`}
                >
                  <span className="ex-band__chip">
                    {floor.name}
                    <Arrow />
                  </span>
                  <span className="ex-band__tip">
                    <span className="ex-band__thumb">
                      <img src={floor.thumb} alt="" draggable={false} />
                    </span>
                    <span className="ex-band__text">
                      <span>
                        <strong>{floor.title}</strong>
                        <em>{floor.summary}</em>
                      </span>
                      <span className="ex-band__go">
                        <Arrow />
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}

            {ARRIVAL.map((item, index) => (
              <button
                key={item.roomId}
                type="button"
                className="ex-dot ex-dot--arrival"
                style={{ left: `${item.x}%`, top: `${item.y}%`, "--i": index }}
                disabled={view !== "arrival"}
                onClick={(event) => showRoom(item.roomId, event.currentTarget)}
                aria-label={`View the ${item.label.toLowerCase()}`}
              >
                {String(index + 1).padStart(2, "0")}
              </button>
            ))}
          </div>
        </div>

        {/* ── Cutaway floor plans ───────────────────────────── */}
        {FLOOR_ORDER.map((id) => {
          const floor = FLOORS[id];
          const on = view === id;
          return (
            <div key={id} className="ex-layer ex-plan" data-on={on} inert={!on}>
              {mode === "css" && <div className="ex-backdrop" style={{ backgroundImage: `url(${floor.thumb})` }} />}
              <div className="ex-stage ex-stage--plan" ref={id === "ground" ? planStageRef : undefined}>
                {mode === "css" && (
                  <>
                    <img src={floor.day} alt={`${floor.name} plan in daylight`} className="ex-img" draggable={false} />
                    <img
                      src={floor.night}
                      alt=""
                      className="ex-img ex-img--night"
                      style={{ opacity: night }}
                      draggable={false}
                    />
                    <div className="ex-golden" style={{ opacity: golden * (1 - night * 0.55) }} />
                  </>
                )}

                {roomsOnFloor(id).map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    className="ex-dot"
                    style={{ left: `${item.x}%`, top: `${item.y}%`, "--i": index }}
                    data-side={item.x > 58 ? "left" : "right"}
                    data-rise={item.y > 66}
                    onClick={(event) => showRoom(item.id, event.currentTarget)}
                    aria-label={`View the ${item.name.toLowerCase()}`}
                  >
                    {item.no}
                    <span className="ex-dot__card" aria-hidden="true">
                      {on && <img src={item.thumb} alt="" draggable={false} />}
                      <span>
                        <strong>
                          {item.no}. {item.name}
                        </strong>
                        <em>{item.features}</em>
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}

        <div className="ex-scrim ex-scrim--top" />
        <div className="ex-scrim ex-scrim--bottom" />

        {/* ── Top bar ───────────────────────────────────────── */}
        <header className="ex-bar">
          <button type="button" className="ex-brand" onClick={() => go("villa")} aria-label={`${villa.brand} — back to the villa`}>
            <span className="ex-brand__name">{villa.brand}</span>
            <span className="ex-brand__sub">
              {villa.name}
              <i />
              {SUBTITLE[view]}
            </span>
          </button>

          <div className="ex-tabs" role="tablist" aria-label="Explorer views" ref={tabsRef}>
            <span className="ex-tabs__pill" ref={pillRef} aria-hidden="true" />
            {VIEWS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={view === item.id}
                className="ex-tab"
                onClick={() => go(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button type="button" className="ex-btn ex-bar__book" onClick={scrollToViewing}>
            Book a viewing
          </button>
        </header>

        {/* ── Floor / room menu ─────────────────────────────── */}
        <div className="ex-menu" data-show={isPlan} data-open={menuOpen} inert={!isPlan}>
          <button
            type="button"
            className="ex-menu__toggle"
            onClick={() => setMenuOpen((value) => !value)}
            aria-expanded={menuOpen}
          >
            <span>Choose a floor</span>
            <span className="ex-menu__current">
              <b>{activeFloor?.code ?? FLOORS[menuFloor].code}</b>
              {activeFloor?.label ?? FLOORS[menuFloor].label}
              <svg viewBox="0 0 10 6" width="9" height="6" aria-hidden="true">
                <path d="M0 0h10L5 6z" fill="currentColor" />
              </svg>
            </span>
          </button>

          <div className="ex-menu__panel" inert={!menuOpen}>
            {FLOOR_ORDER.map((id) => {
              const floor = FLOORS[id];
              const expanded = menuFloor === id;
              return (
                <div key={id} className="ex-menu__group" data-expanded={expanded}>
                  <button
                    type="button"
                    className="ex-menu__floor"
                    aria-expanded={expanded}
                    onClick={() => {
                      if (view !== id) changeView(id);
                      else setMenuFloor(id);
                    }}
                  >
                    <b>{floor.code}</b>
                    <span>{floor.name}</span>
                    <i>{expanded ? "–" : "+"}</i>
                  </button>
                  <ul className="ex-menu__rooms" inert={!expanded}>
                    {roomsOnFloor(id).map((item) => (
                      <li key={item.id}>
                        <button type="button" onClick={(event) => showRoom(item.id, event.currentTarget)}>
                          <b>{item.no}</b>
                          {item.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Villa view: headline + hint ───────────────────── */}
        <div className="ex-intro" data-show={view === "villa"} inert={view !== "villa"}>
          <p className="ex-eyebrow">{villa.location}</p>
          <h1 className="ex-headline">
            {villa.name}
            <span>Four suites on twenty-eight metres of private beach</span>
          </h1>
          <p className="ex-hint">
            <i />
            <span className="ex-hint__hover">Hover a floor to explore</span>
            <span className="ex-hint__touch">Tap a floor to explore</span>
          </p>
        </div>

        {/* ── Arrival view: shortcuts ───────────────────────── */}
        <div className="ex-arrival" data-show={view === "arrival"} inert={view !== "arrival"}>
          <p className="ex-eyebrow">Arrival</p>
          <h2 className="ex-arrival__title">
            Explore {villa.name}
            <span>{villa.location.split(",")[0]}</span>
          </h2>
          <div className="ex-arrival__cards">
            {ARRIVAL.map((item) => {
              const target = getRoom(item.roomId);
              return (
                <button
                  key={item.roomId}
                  type="button"
                  className="ex-card"
                  onClick={(event) => showRoom(item.roomId, event.currentTarget)}
                >
                  <img src={target.thumb} alt="" draggable={false} />
                  <span>
                    <strong>{item.label}</strong>
                    <em>{item.caption}</em>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Day / night slider ────────────────────────────── */}
        <div className="ex-time" data-show={isPlan} inert={!isPlan}>
          <div className="ex-time__inner">
            <SunIcon />
            <div className="ex-time__track" style={{ "--t": time }}>
              <output className="ex-time__label">{formatTime(time)}</output>
              <span className="ex-time__thumb" aria-hidden="true" />
              <input
                type="range"
                min="0"
                max="1"
                step="0.005"
                value={time}
                onChange={(event) => setTime(Number(event.target.value))}
                aria-label="Time of day"
                aria-valuetext={formatTime(time)}
              />
            </div>
            <MoonIcon />
          </div>
        </div>

        <button type="button" className="ex-scroll" onClick={() => window.lenis?.scrollTo("#overview", { duration: 1.4 })}>
          The residence
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M12 5v14M6 13l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </section>

      <RoomModal room={room} open={roomOpen} origin={origin} webgl={useGl} onClose={hideRoom} onChange={showRoom} />
    </>
  );
}

function Arrow() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg className="ex-time__icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="12" r="4.4" />
      <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3 7 7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7" />
      </g>
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg className="ex-time__icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.2 14.6A8.5 8.5 0 0 1 9.4 3.8a.6.6 0 0 0-.8-.7 9.5 9.5 0 1 0 12.3 12.3.6.6 0 0 0-.7-.8Z" />
    </svg>
  );
}
