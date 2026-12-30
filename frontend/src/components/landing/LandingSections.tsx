import LandingFaq from "./LandingFaq";
import LeadsAddedMapSection from "./LeadsAddedMapSection";
import WhatItDoesSection from "./WhatItDoesSection";

/** Everything between the hero and the final call to action. */
export default function LandingSections() {
  return (
    <>
      <WhatItDoesSection />
      <LeadsAddedMapSection />
      <LandingFaq />
    </>
  );
}
