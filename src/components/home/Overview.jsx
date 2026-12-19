import Reveal from "@/components/common/Reveal";
import { FACTS, villa } from "@/data/villa";

const Overview = () => {
  return (
    <section id="overview" className="bg-sand text-ink px-4 py-20 md:px-[2.75rem] md:py-[9rem]">
      <div className="grid gap-10 md:grid-cols-12 md:gap-8">
        <Reveal className="md:col-span-3">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-stone">
            The residence
          </p>
          <p className="mt-3 text-[0.68rem] font-semibold uppercase tracking-[0.24em]">
            {villa.name} · {villa.location}
          </p>
        </Reveal>

        <div className="md:col-span-9">
          <Reveal as="h2" className="font-serif text-[2.5rem] leading-[1.04] tracking-[-0.02em] md:text-[4.6rem]">
            A four-suite villa drawn around the water. Every principal room opens to the pool, the
            beach and the <em className="text-bronze">sunset beyond.</em>
          </Reveal>

          <Reveal delay={0.1} className="mt-10 grid gap-8 md:mt-14 md:grid-cols-9">
            <p className="text-[1.05rem] leading-[1.6] text-ink/75 md:col-span-4 md:col-start-1">
              {villa.name} sits on the outer crescent of {villa.brand}, on twenty-eight metres of
              private shoreline. Honed travertine runs from the entrance gallery to the pool edge;
              walnut, bronze and linen do the rest.
            </p>
            <p className="text-[1.05rem] leading-[1.6] text-ink/75 md:col-span-4 md:col-start-6">
              Use the explorer above to walk both floors and stand in each room. Then come and see
              it in person, ideally an hour before the sun goes down.
            </p>
          </Reveal>
        </div>
      </div>

      <Reveal
        as="dl"
        delay={0.15}
        className="mt-16 grid grid-cols-2 border-t border-ink/15 md:mt-[6.5rem] md:grid-cols-5"
      >
        {FACTS.map((fact) => (
          <div key={fact.label} className="border-b border-ink/15 py-7 md:border-b-0 md:border-r md:py-9 md:pl-8 md:first:pl-0 md:last:border-r-0">
            <dd className="font-serif text-[3rem] leading-none tracking-[-0.02em] md:text-[4.2rem]">
              {fact.value}
              {fact.unit && (
                <span className="ml-2 font-sans text-[0.8rem] font-medium uppercase tracking-[0.12em] text-stone">
                  {fact.unit}
                </span>
              )}
            </dd>
            <dt className="mt-4 text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-stone">
              {fact.label}
            </dt>
          </div>
        ))}
      </Reveal>
    </section>
  );
};

export default Overview;
