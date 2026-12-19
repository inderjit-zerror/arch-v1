import "@/styles/tower.css";
import TowerExplorer from "@/components/tower/TowerExplorer";
import {
  TowerAmenities,
  TowerEnquire,
  TowerIntro,
  TowerPenthouse,
  TowerResidences,
} from "@/components/tower/TowerSections";
import { createPageMetadata } from "@/lib/seo";

const TowerPage = () => {
  return (
    <>
      <TowerExplorer />
      <TowerIntro />
      <TowerResidences />
      <TowerPenthouse />
      <TowerAmenities />
      <TowerEnquire />
    </>
  );
};

export default TowerPage;

export async function generateMetadata() {
  const metadata = await createPageMetadata("/tower");
  // The tower is its own brand: keep the villa's name out of the tab title.
  return { ...metadata, title: { absolute: "The Maren — Biscayne Bay, Miami" } };
}
