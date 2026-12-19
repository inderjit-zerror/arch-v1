"use client";

import { usePathname } from "next/navigation";
import { villa } from "@/data/villa";
import { tower } from "@/data/tower";

// Two concept sites share this layout; each gets its own footer.
const SITES = {
  villa: {
    brand: villa.brand,
    line: `${villa.name} · ${villa.location}`,
    links: [
      { href: "#explorer", label: "Explorer" },
      { href: "#overview", label: "The residence" },
      { href: "#viewing", label: "Book a viewing" },
      { href: "/tower", label: "The tower demo" },
    ],
  },
  tower: {
    brand: tower.brand,
    line: `${tower.brand} · ${tower.place}`,
    links: [
      { href: "#tower", label: "The tower" },
      { href: "#residences", label: "Residences" },
      { href: "#enquire", label: "Enquire" },
      { href: "/", label: "The villa demo" },
    ],
  },
};

const Footer = () => {
  const pathname = usePathname();
  const site = pathname?.startsWith("/tower") ? SITES.tower : SITES.villa;

  return (
    <div className="bg-ink px-4 pb-8 pt-16 text-white md:px-[2.75rem] md:pb-10 md:pt-[6rem]">
      <div className="flex flex-wrap items-end justify-between gap-10">
        <p className="font-serif text-[3.4rem] leading-[0.9] tracking-[-0.02em] md:text-[8rem]">
          {site.brand}
        </p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-9 gap-y-3 pb-2 md:pb-5">
          {site.links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-white/75 transition-colors hover:text-white"
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>

      <div className="mt-10 flex flex-wrap justify-between gap-4 border-t border-white/15 pt-6 text-[0.78rem] leading-[1.5] text-white/55 md:mt-14">
        <p>{site.line}</p>
        <p className="max-w-[40rem] md:text-right">
          Concept demonstration by Zerror Studios. {site.brand} is a fictional development, the
          imagery is AI-generated, and no property is being offered for sale.
        </p>
      </div>
    </div>
  );
};

export default Footer;
