import Explorer from "@/components/explorer/Explorer";
import Overview from "@/components/home/Overview";
import Gallery from "@/components/home/Gallery";
import Specification from "@/components/home/Specification";
import Viewing from "@/components/home/Viewing";
import { createPageMetadata } from "@/lib/seo";

const HomePage = () => {
  return (
    <>
      <Explorer />
      <Overview />
      <Gallery />
      <Specification />
      <Viewing />
    </>
  );
};

export default HomePage;

export async function generateMetadata() {
  return createPageMetadata("/");
}
