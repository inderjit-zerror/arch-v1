import Reveal from "@/components/common/Reveal";

const COLUMNS = [
  {
    title: "Finishes",
    items: [
      "Honed travertine floors and walls",
      "American walnut joinery and panelling",
      "Bronze-framed sliding glazing, floor to ceiling",
      "Herringbone oak in every suite",
      "Veined marble bathrooms",
    ],
  },
  {
    title: "Included",
    items: [
      "Two-car garage gallery",
      "21 m infinity pool with underwater lighting",
      "Pergola dining terrace",
      "Rooftop pavilion and terrace",
      "Warm 2700K scene lighting throughout",
    ],
  },
];

const Specification = () => {
  return (
    <section className="bg-ink text-white px-4 py-20 md:px-[2.75rem] md:py-[8.5rem]">
      <div className="grid gap-12 md:grid-cols-12 md:gap-8">
        <Reveal className="md:col-span-4">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-white/55">
            Specification
          </p>
          <h2 className="mt-6 font-serif text-[2.4rem] leading-[1.05] tracking-[-0.02em] md:text-[3.4rem]">
            Built from four materials, and very little else.
          </h2>
        </Reveal>

        <div className="grid gap-12 md:col-span-7 md:col-start-6 md:grid-cols-2 md:gap-10">
          {COLUMNS.map((column, columnIndex) => (
            <Reveal key={column.title} delay={columnIndex * 0.1}>
              <h3 className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-white/55">
                {column.title}
              </h3>
              <ul className="mt-5 border-t border-white/15">
                {column.items.map((item) => (
                  <li key={item} className="border-b border-white/15 py-4 text-[1.02rem] leading-[1.4] text-white/90">
                    {item}
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Specification;
