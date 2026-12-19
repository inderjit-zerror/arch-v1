"use client";
/* eslint-disable @next/next/no-img-element */

import { useState } from "react";
import Reveal from "@/components/common/Reveal";
import { AMENITIES, FACTS, FLOORS, PENTHOUSE, STATUS_LABEL, openFloor, picture, scrollToSection, tower } from "@/data/tower";

const EYEBROW = "text-[0.68rem] font-semibold uppercase tracking-[0.24em]";
const NAVY = "#0a1638";

const RESIDENCES = FLOORS.filter((floor) => floor.kind === "residence");
const AVAILABLE = RESIDENCES.filter((floor) => floor.status === "available").length;

/* ── The building in a paragraph ─────────────────────────── */

export function TowerIntro() {
  return (
    <section className="bg-[#f3f1ec] px-4 py-20 text-[#0a1638] md:px-[2.75rem] md:py-[9rem]">
      <div className="grid gap-10 md:grid-cols-12 md:gap-8">
        <Reveal className="md:col-span-3">
          <p className={`${EYEBROW} text-[#0a1638]/50`}>The building</p>
          <p className={`${EYEBROW} mt-3`}>{tower.address}</p>
        </Reveal>

        <div className="md:col-span-9">
          <Reveal as="h2" className="font-serif text-[2.5rem] leading-[1.04] tracking-[-0.02em] md:text-[4.6rem]">
            Twenty-six storeys of glass on the edge of the bay, with three residences to a floor and
            nothing between them and <em className="text-[#2f63d8]">the water.</em>
          </Reveal>

          <Reveal delay={0.1} className="mt-10 grid gap-8 md:mt-14 md:grid-cols-9">
            <p className="text-[1.05rem] leading-[1.6] text-[#0a1638]/75 md:col-span-4">
              {tower.brand} stands on the seawall at the north end of Bayshore Drive. Every residence
              runs the full depth of the tower, so the living rooms face the bay and the bedrooms
              catch the morning.
            </p>
            <p className="text-[1.05rem] leading-[1.6] text-[#0a1638]/75 md:col-span-4 md:col-start-6">
              Pick a floor on the tower above to slide it out and walk the plan, then step into the
              rooms. Completion is planned for {tower.completion.toLowerCase()}.
            </p>
          </Reveal>
        </div>
      </div>

      <Reveal as="dl" delay={0.15} className="mt-16 grid grid-cols-2 border-t border-[#0a1638]/15 md:mt-[6.5rem] md:grid-cols-4">
        {FACTS.map((fact) => (
          <div
            key={fact.label}
            className="border-b border-[#0a1638]/15 py-7 md:border-b-0 md:border-r md:py-9 md:pl-8 md:first:pl-0 md:last:border-r-0"
          >
            <dd className="font-serif text-[3rem] leading-none tracking-[-0.02em] md:text-[4.2rem]">{fact.value}</dd>
            <dt className={`${EYEBROW} mt-4 text-[#0a1638]/50`}>{fact.label}</dt>
          </div>
        ))}
      </Reveal>
    </section>
  );
}

/* ── Availability, floor by floor ────────────────────────── */

export function TowerResidences() {
  return (
    <section id="residences" className="bg-[#0a1638] px-4 py-20 text-white md:px-[2.75rem] md:py-[8rem]">
      <div className="grid gap-12 md:grid-cols-12 md:gap-8">
        <div className="md:col-span-4">
          <div className="md:sticky md:top-[6rem]">
            <Reveal>
              <p className={`${EYEBROW} text-white/50`}>Residences</p>
              <h2 className="mt-5 font-serif text-[2.6rem] leading-[1.02] tracking-[-0.02em] md:text-[4rem]">
                Residence A, floors 3 to 25
              </h2>
              <p className="mt-6 max-w-[26rem] text-[1.05rem] leading-[1.6] text-white/70">
                Two bedrooms, two and a half baths and 1,450 square feet behind thirty feet of glass.{" "}
                {AVAILABLE} of {RESIDENCES.length} are available today.
              </p>
            </Reveal>
            <Reveal delay={0.1} className="relative mt-10 hidden aspect-[4/3] overflow-hidden md:block">
              <img
                src={picture("living", "lo")}
                alt="The living room of Residence A at dusk"
                loading="lazy"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover"
              />
            </Reveal>
          </div>
        </div>

        <Reveal delay={0.1} className="md:col-span-7 md:col-start-6">
          <div className="border-t border-white/20 text-[0.95rem] md:text-[1rem]">
            <div
              aria-hidden="true"
              className={`${EYEBROW} hidden grid-cols-[4rem_1fr_7rem_8rem_3rem] gap-4 py-4 text-white/45 md:grid`}
            >
              <span>Floor</span>
              <span>Residence</span>
              <span>From</span>
              <span>Status</span>
              <span />
            </div>
            <ul aria-label="Availability by floor">
              {RESIDENCES.map((floor) => (
                <li key={floor.id}>
                  <button
                    type="button"
                    onClick={() => openFloor(floor.id)}
                    className="group grid w-full grid-cols-[2.6rem_1fr_auto] items-center gap-4 border-t border-white/12 py-4 text-left transition-colors hover:bg-white/[0.05] md:grid-cols-[4rem_1fr_7rem_8rem_3rem] md:py-[1.05rem]"
                    aria-label={`Floor ${floor.label}, ${floor.name}, ${floor.tag}. Show on the tower.`}
                  >
                    <span className="font-serif text-[1.7rem] leading-none">{floor.label}</span>
                    <span className="text-white/85">
                      {floor.name}
                      <span className="block text-[0.82rem] text-white/50">{floor.summary}</span>
                    </span>
                    <span
                      className={`hidden md:block ${floor.status === "sold" ? "text-white/35 line-through" : "text-white/85"}`}
                    >
                      {floor.price}
                    </span>
                    <span
                      className={`${EYEBROW} ${
                        floor.status === "available"
                          ? "text-white"
                          : floor.status === "reserved"
                            ? "text-[#f2c98c]"
                            : "text-white/35"
                      }`}
                    >
                      {STATUS_LABEL[floor.status]}
                    </span>
                    <span
                      aria-hidden="true"
                      className="hidden justify-self-end text-white/40 transition-all group-hover:translate-x-1 group-hover:text-white md:block"
                    >
                      →
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── The penthouse ───────────────────────────────────────── */

export function TowerPenthouse() {
  return (
    <section id="penthouse" className="relative overflow-hidden bg-[#050b22] text-white">
      <img
        src={picture("bedroom")}
        alt="A bedroom high above the bay at dusk"
        loading="lazy"
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <span className="absolute inset-0 bg-gradient-to-r from-[#050b22]/90 via-[#050b22]/45 to-transparent" />
      <div className="relative flex min-h-[34rem] flex-col justify-end px-4 py-16 md:min-h-[46rem] md:px-[2.75rem] md:py-[6rem]">
        <Reveal className="max-w-[34rem]">
          <p className={`${EYEBROW} text-white/60`}>Level {PENTHOUSE.level}</p>
          <h2 className="mt-5 font-serif text-[3rem] leading-[0.98] tracking-[-0.02em] md:text-[5.4rem]">{PENTHOUSE.name}</h2>
          <p className="mt-6 text-[1.05rem] leading-[1.6] text-white/75">
            The whole top floor: four bedrooms, a double-height living room and a terrace that wraps
            three sides of the tower. {PENTHOUSE.summary}.
          </p>
          <button
            type="button"
            onClick={() => scrollToSection("enquire")}
            className="mt-9 inline-flex h-[3.4rem] items-center bg-white px-9 text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-[#0a1638] transition-colors hover:bg-[#f2c98c]"
          >
            Shown by private appointment
          </button>
        </Reveal>
      </div>
    </section>
  );
}

/* ── Amenities ───────────────────────────────────────────── */

export function TowerAmenities() {
  return (
    <section id="amenities" className="bg-[#f3f1ec] px-4 py-20 text-[#0a1638] md:px-[2.75rem] md:py-[8rem]">
      <div className="grid gap-10 md:grid-cols-12 md:gap-8">
        <Reveal className="md:col-span-4">
          <p className={`${EYEBROW} text-[#0a1638]/50`}>Amenities</p>
          <h2 className="mt-5 font-serif text-[2.6rem] leading-[1.02] tracking-[-0.02em] md:text-[4rem]">
            Two floors given over to the people who live here
          </h2>
        </Reveal>
        <Reveal as="ol" delay={0.1} className="grid gap-x-10 md:col-span-7 md:col-start-6 md:grid-cols-2">
          {AMENITIES.map((item, index) => (
            <li key={item.name} className="border-t border-[#0a1638]/15 py-7">
              <span className={`${EYEBROW} text-[#2f63d8]`}>{String(index + 1).padStart(2, "0")}</span>
              <h3 className="mt-3 font-serif text-[1.8rem] leading-[1.1]">{item.name}</h3>
              <p className="mt-3 text-[1rem] leading-[1.6] text-[#0a1638]/70">{item.detail}</p>
            </li>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

/* ── Enquiry ─────────────────────────────────────────────── */

const FIELD =
  "w-full border-b border-[#0a1638]/25 bg-transparent py-3 text-[1.05rem] text-[#0a1638] placeholder:text-[#0a1638]/40 outline-none transition-colors focus:border-[#0a1638]";
const LABEL = `block ${EYEBROW} text-[#0a1638]/50`;

export function TowerEnquire() {
  const [sentTo, setSentTo] = useState(null);

  const submit = (event) => {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get("name")?.toString().trim();
    // Demo only: nothing leaves the browser. Connect this to your CRM or
    // mail handler when the site goes live.
    setSentTo(name || "there");
  };

  return (
    <section id="enquire" className="bg-[#f3f1ec] text-[#0a1638]">
      <div className="grid md:grid-cols-2">
        <div className="relative min-h-[22rem] overflow-hidden md:min-h-[46rem]">
          <img
            src={picture("bath")}
            alt="A stone bathtub at the window, looking over the bay at dusk"
            loading="lazy"
            draggable={false}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-[#050b22]/60 to-transparent" />
          <p className="absolute bottom-6 left-4 right-4 font-serif text-[1.7rem] leading-[1.15] text-white md:bottom-10 md:left-[2.75rem] md:max-w-[26rem] md:text-[2.3rem]">
            The sales gallery is open by appointment, seven days a week.
          </p>
        </div>

        <div className="px-4 py-16 md:px-[5rem] md:py-[7rem]">
          <Reveal>
            <p className={`${EYEBROW} text-[#0a1638]/50`}>
              {tower.brand} · {tower.place}
            </p>
            <h2 className="mt-6 font-serif text-[2.6rem] leading-[1.02] tracking-[-0.02em] md:text-[4rem]">
              Enquire about a residence
            </h2>
          </Reveal>

          {sentTo ? (
            <div className="mt-12 border-t border-[#0a1638]/20 pt-8" role="status">
              <p className="font-serif text-[1.9rem] leading-[1.15]">Thank you, {sentTo}.</p>
              <p className="mt-4 max-w-[30rem] text-[1.02rem] leading-[1.6] text-[#0a1638]/70">
                This is a concept demo, so your enquiry was not sent anywhere. On a live site the
                sales team would reply within one working day.
              </p>
              <button
                type="button"
                onClick={() => setSentTo(null)}
                className="mt-8 text-[0.7rem] font-semibold uppercase tracking-[0.2em] underline underline-offset-[0.4rem]"
              >
                Send another enquiry
              </button>
            </div>
          ) : (
            <Reveal as="form" delay={0.1} onSubmit={submit} className="mt-12 grid gap-8 md:grid-cols-2">
              <label className="md:col-span-2">
                <span className={LABEL}>Full name</span>
                <input name="name" type="text" required autoComplete="name" placeholder="Your name" className={FIELD} />
              </label>
              <label>
                <span className={LABEL}>Email</span>
                <input name="email" type="email" required autoComplete="email" placeholder="you@email.com" className={FIELD} />
              </label>
              <label>
                <span className={LABEL}>Phone</span>
                <input name="phone" type="tel" autoComplete="tel" placeholder="Optional" className={FIELD} />
              </label>
              <label className="md:col-span-2">
                <span className={LABEL}>Interested in</span>
                <select name="interest" defaultValue="residence" className={FIELD}>
                  <option value="residence">Residence A · two bedrooms</option>
                  <option value="penthouse">The Penthouse</option>
                  <option value="any">Not sure yet</option>
                </select>
              </label>
              <label className="md:col-span-2">
                <span className={LABEL}>Anything we should know</span>
                <textarea name="message" rows={2} placeholder="Optional" className={`${FIELD} resize-none`} />
              </label>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  style={{ backgroundColor: NAVY }}
                  className="inline-flex h-[3.4rem] items-center px-9 text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-white transition-opacity hover:opacity-85"
                >
                  Send enquiry
                </button>
              </div>
            </Reveal>
          )}
        </div>
      </div>
    </section>
  );
}
