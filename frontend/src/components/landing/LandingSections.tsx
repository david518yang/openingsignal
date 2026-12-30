import DeliverySection from "./DeliverySection";
import LandingFaq from "./LandingFaq";
import PreOpenMapSection from "./PreOpenMapSection";
import VendorWindowsSection from "./VendorWindowsSection";
import LeadStorySection from "./story/LeadStorySection";

/** Everything between the hero and the final call to action. */
export default function LandingSections() {
  return (
    <>
      <LeadStorySection />
      <VendorWindowsSection />
      <PreOpenMapSection />
      <DeliverySection />
      <LandingFaq />
    </>
  );
}
