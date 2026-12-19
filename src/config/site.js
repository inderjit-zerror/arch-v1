export const siteConfig = {
  name: "Halcyon Bay — Villa 04",
  description:
    "Walk through Villa 04 at Halcyon Bay before you arrive: a four-suite beachfront villa on Palm Jumeirah, explored floor by floor and room by room in 360°.",
  url: "https://localhost:3000",
  locale: "en_IN",
  language: "en-IN",
  ogImage: "/og.png",
  keywords: [
    "beachfront villa",
    "Palm Jumeirah villa",
    "luxury real estate",
    "interactive floor plan",
  ],
  contact: {
    phone: "",
    email: "",
  },
  address: {
    street: "",
    city: "",
    state: "",
    postalCode: "",
    country: "IN",
  },
  socials: {
    facebook: "",
    instagram: "",
    twitter: "",
    linkedin: "",
  },
};

export const siteRoutes = [
  {
    path: "/",
    label: "Home",
    title: "Home",
    description: siteConfig.description,
    priority: 1,
  },
  {
    path: "/tower",
    label: "The Maren",
    title: "The Maren — Biscayne Bay, Miami",
    description:
      "Explore The Maren floor by floor: pick a level on the tower, slide the residence out of the facade, and step into its rooms.",
    priority: 0.9,
  },
  {
    path: "/about",
    label: "About",
    title: "About",
    description: "",
    priority: 0.8,
  },
  {
    path: "/contact",
    label: "Contact",
    title: "Contact",
    description: "",
    priority: 0.7,
  },
];
