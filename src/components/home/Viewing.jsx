"use client";
/* eslint-disable @next/next/no-img-element */

import { useState } from "react";
import Reveal from "@/components/common/Reveal";
import { getRoom, villa } from "@/data/villa";

const FIELD =
  "w-full border-b border-ink/25 bg-transparent py-3 text-[1.05rem] text-ink placeholder:text-ink/40 outline-none transition-colors focus:border-ink";
const LABEL = "block text-[0.64rem] font-semibold uppercase tracking-[0.22em] text-stone";

const Viewing = () => {
  const [sentTo, setSentTo] = useState(null);
  const terrace = getRoom("terrace");

  const submit = (event) => {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get("name")?.toString().trim();
    // Demo only: nothing leaves the browser. Connect this to your CRM or
    // mail handler when the site goes live.
    setSentTo(name || "there");
  };

  return (
    <section id="viewing" className="bg-sand text-ink">
      <div className="grid md:grid-cols-2">
        <div className="relative min-h-[22rem] overflow-hidden md:min-h-[46rem]">
          <img
            src={terrace.image}
            alt="The pergola dining terrace beside the pool at dusk"
            loading="lazy"
            draggable={false}
            className="absolute inset-0 h-full w-full object-cover object-[38%_50%]"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
          <p className="absolute bottom-6 left-4 right-4 font-serif text-[1.7rem] leading-[1.15] text-white md:bottom-10 md:left-[2.75rem] md:max-w-[26rem] md:text-[2.3rem]">
            Viewings are by appointment, and best an hour before sunset.
          </p>
        </div>

        <div className="px-4 py-16 md:px-[5rem] md:py-[7rem]">
          <Reveal>
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-stone">
              {villa.name} · {villa.location}
            </p>
            <h2 className="mt-6 font-serif text-[2.6rem] leading-[1.02] tracking-[-0.02em] md:text-[4rem]">
              Arrange a private viewing
            </h2>
          </Reveal>

          {sentTo ? (
            <div className="mt-12 border-t border-ink/20 pt-8" role="status">
              <p className="font-serif text-[1.9rem] leading-[1.15]">Thank you, {sentTo}.</p>
              <p className="mt-4 max-w-[30rem] text-[1.02rem] leading-[1.6] text-ink/70">
                This is a concept demo, so your request was not sent anywhere. On a live site the
                sales team would confirm a time within one working day.
              </p>
              <button
                type="button"
                onClick={() => setSentTo(null)}
                className="mt-8 text-[0.7rem] font-semibold uppercase tracking-[0.2em] underline underline-offset-[0.4rem]"
              >
                Send another request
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
              <label>
                <span className={LABEL}>Preferred date</span>
                <input name="date" type="date" className={FIELD} />
              </label>
              <label>
                <span className={LABEL}>Time of day</span>
                <select name="slot" defaultValue="sunset" className={FIELD}>
                  <option value="morning">Morning</option>
                  <option value="afternoon">Afternoon</option>
                  <option value="sunset">Sunset</option>
                </select>
              </label>
              <label className="md:col-span-2">
                <span className={LABEL}>Anything we should know</span>
                <textarea name="message" rows={2} placeholder="Optional" className={`${FIELD} resize-none`} />
              </label>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  className="inline-flex h-[3.4rem] items-center rounded-full bg-ink px-9 text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-cream transition-colors hover:bg-bronze"
                >
                  Request a viewing
                </button>
              </div>
            </Reveal>
          )}
        </div>
      </div>
    </section>
  );
};

export default Viewing;
