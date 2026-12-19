"use client";
/* eslint-disable @next/next/no-img-element */

import Reveal from "@/components/common/Reveal";
import { getRoom, openRoom } from "@/data/villa";

const TILES = [
  {
    roomId: "living",
    caption: "Double-height, and open to the terrace along its whole length.",
    className: "md:col-span-7 md:row-span-2",
    ratio: "aspect-[4/3] md:aspect-auto md:h-full",
  },
  {
    roomId: "master-bedroom",
    caption: "The bed faces the Gulf. So does the bath.",
    className: "md:col-span-5",
    ratio: "aspect-[4/3] md:aspect-[16/10]",
  },
  {
    roomId: "pool",
    caption: "Twenty-one metres of water, edge to edge with the horizon.",
    className: "md:col-span-5",
    ratio: "aspect-[4/3] md:aspect-[16/10]",
  },
];

const Gallery = () => {
  return (
    <section className="bg-sand text-ink px-4 pb-20 md:px-[2.75rem] md:pb-[9rem]">
      <Reveal className="flex flex-wrap items-end justify-between gap-6 border-t border-ink/15 pt-8">
        <h2 className="font-serif text-[2.2rem] leading-none tracking-[-0.02em] md:text-[3.2rem]">
          Three rooms to start with
        </h2>
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-stone">
          Select a room to look around in 360°
        </p>
      </Reveal>

      <div className="mt-8 grid gap-4 md:mt-12 md:grid-cols-12 md:grid-rows-2 md:gap-5">
        {TILES.map((tile, index) => {
          const room = getRoom(tile.roomId);
          return (
            <Reveal key={tile.roomId} delay={index * 0.08} className={tile.className}>
              <button
                type="button"
                onClick={() => openRoom(room.id)}
                className={`group relative block w-full overflow-hidden rounded-[0.9rem] bg-char text-left text-white ${tile.ratio}`}
                aria-label={`Look around the ${room.name.toLowerCase()} in 360°`}
              >
                <img
                  src={room.image}
                  alt={room.name}
                  loading="lazy"
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(0.2,0.7,0.2,1)] group-hover:scale-[1.045]"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/5 to-black/10" />

                <span className="absolute left-5 top-5 flex items-center gap-2 rounded-full border border-white/25 bg-black/35 px-3.5 py-2 text-[0.62rem] font-semibold uppercase tracking-[0.2em] backdrop-blur-md md:left-6 md:top-6">
                  <span className="h-1.5 w-1.5 rounded-full bg-cream" />
                  360° view
                </span>

                <span className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-6 md:inset-x-7 md:bottom-7">
                  <span>
                    <span className="block text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-white/70">
                      Room {room.no}
                    </span>
                    <span className="mt-2 block text-[1.7rem] font-semibold leading-none tracking-[-0.03em] md:text-[2rem]">
                      {room.name}
                    </span>
                    <span className="mt-2.5 block max-w-[24rem] text-[0.92rem] leading-[1.45] text-white/80">
                      {tile.caption}
                    </span>
                  </span>
                  <span className="grid h-11 w-11 flex-none place-items-center rounded-full bg-cream text-ink transition-transform duration-500 group-hover:-rotate-45">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </span>
              </button>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
};

export default Gallery;
