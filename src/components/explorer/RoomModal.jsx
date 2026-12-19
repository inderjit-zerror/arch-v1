"use client";

import { useCallback, useEffect, useRef } from "react";
import PanoViewer from "./PanoViewer";
import { FLOORS, ROOMS, villa, scrollToViewing } from "@/data/villa";

// `room` stays set for a moment after `open` turns false so the card can
// animate out before it unmounts. `origin` is where on screen the room was
// opened from (offset from the centre), so the card can grow out of it.
export default function RoomModal({ room, open, origin, webgl, onClose, onChange }) {
  const degreeRef = useRef(null);
  const needleRef = useRef(null);
  const closeRef = useRef(null);

  const step = useCallback(
    (direction) => {
      if (!room) return;
      const index = ROOMS.findIndex((item) => item.id === room.id);
      const next = ROOMS[(index + direction + ROOMS.length) % ROOMS.length];
      onChange(next.id);
    },
    [room, onChange]
  );

  // Lock the page behind the viewer and wire up Escape.
  useEffect(() => {
    if (!open) return;
    window.lenis?.stop();
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });

    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = previous;
      window.lenis?.start();
    };
  }, [open, onClose]);

  const handleHeading = useCallback((degrees) => {
    if (degreeRef.current) degreeRef.current.textContent = `${Math.round(degrees) % 360}°`;
    if (needleRef.current) needleRef.current.style.transform = `rotate(${degrees}deg)`;
  }, []);

  const book = () => {
    onClose();
    // Let the scroll lock release before moving the page.
    setTimeout(scrollToViewing, 60);
  };

  const floor = room ? FLOORS[room.floor] : null;

  return (
    <div
      className="room"
      data-open={open}
      aria-hidden={!open}
      data-lenis-prevent
      style={origin ? { "--ox": `${origin.x}px`, "--oy": `${origin.y}px`, "--from": 0.3 } : undefined}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {room && (
        <div className="room__card" role="dialog" aria-modal="true" aria-label={`${room.name}, 360 degree view`}>
          <div className="room__view">
            <PanoViewer src={room.image} alt={room.name} webgl={webgl} onHeading={handleHeading} />

            <div className="room__compass" aria-hidden="true">
              <div className="room__dial">
                <span ref={needleRef} className="room__needle" />
                <span className="room__pin" />
              </div>
              <div>
                <div ref={degreeRef} className="room__degrees">
                  0°
                </div>
                <div className="room__compass-label">360° · Drag to look</div>
              </div>
            </div>

            <button ref={closeRef} type="button" className="room__close" onClick={onClose} aria-label="Close room view">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          <div className="room__foot">
            <div className="room__info">
              <div className="room__meta">
                <span>{villa.name}</span>
                <i />
                <span>{floor.name}</span>
                <i />
                <span>Room {room.no}</span>
              </div>
              <div className="room__title-row">
                <h2 className="room__title">{room.name}</h2>
                <p className="room__features">{room.features}</p>
              </div>
            </div>

            <div className="room__actions">
              <button type="button" className="room__step" onClick={() => step(-1)} aria-label="Previous room">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M14 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button type="button" className="room__step" onClick={() => step(1)} aria-label="Next room">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M10 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button type="button" className="ex-btn" onClick={book}>
                Book a viewing
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
