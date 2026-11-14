/**
 * Real photos for the rep guides, from Wikimedia Commons. Each license
 * requires credit, a license link and a note that we resized the file.
 * Never swap these for generated images.
 */

export interface GuidePhoto {
  src: string;
  width: number;
  height: number;
  alt: string;
  author: string;
  license: "CC BY 2.0" | "CC BY 4.0";
  source: string;
  /** CSS object-position for the 16:10 crop of landscape photos. */
  focus?: string;
}

const LICENSE_URLS: Record<GuidePhoto["license"], string> = {
  "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
};

export function licenseUrl(photo: GuidePhoto): string {
  return LICENSE_URLS[photo.license];
}

export const GUIDE_PHOTOS = {
  liquorNotice: {
    src: "/images/guides/liquor-license-notice.webp",
    width: 1200,
    height: 900,
    alt: "A California ABC public notice of application to sell alcoholic beverages, taped inside a window. It lists the applicant, license type, business name and premises address.",
    author: "Missvain (Sarah Stierch)",
    license: "CC BY 4.0",
    source: "https://commons.wikimedia.org/wiki/File:Public_notice_of_application_to_sell_alcoholic_beverages_-_July_2023_-_Sarah_Stierch.jpg",
  },
  comingSoon: {
    src: "/images/guides/coming-soon-new-build.webp",
    width: 1200,
    height: 900,
    focus: "50% 80%",
    alt: "A Coming Soon sign for Trep's on a post in front of a new single-story building with a fresh concrete patio in New Orleans.",
    author: "Bart Everson",
    license: "CC BY 2.0",
    source: "https://commons.wikimedia.org/wiki/File:Coming_Soon_-_Trep%27s_Fuel_for_Humans,_New_Orleans.jpg",
  },
  nowHiring: {
    src: "/images/guides/now-hiring-sign.webp",
    width: 1200,
    height: 800,
    alt: "A restaurant pole sign with a letter board below it that reads Now hiring all positions.",
    author: "Mr. Blue MauMau",
    license: "CC BY 2.0",
    source: "https://commons.wikimedia.org/wiki/File:Now_hiring_at_Golden_Corral.jpg",
  },
  grandOpening: {
    src: "/images/guides/grand-opening-banner.webp",
    width: 800,
    height: 1082,
    alt: "A hand-lettered Grand Opening banner for Teriyaki Boy hung over a storefront, with pennant flags.",
    author: "Rick Obst",
    license: "CC BY 4.0",
    source: "https://commons.wikimedia.org/wiki/File:Teriyaki_Boy_Grand_Opening_in_Eugene,_Oregon.jpg",
  },
  distributorDelivery: {
    src: "/images/guides/distributor-delivery.webp",
    width: 1200,
    height: 800,
    alt: "A Sysco truck parked at the curb with a pallet of boxed food and hand carts on the sidewalk.",
    author: "Tony Webster",
    license: "CC BY 2.0",
    source: "https://commons.wikimedia.org/wiki/File:Sysco_Food_Service_Truck_-_Pallet_Delivery_(49539528381).jpg",
  },
} satisfies Record<string, GuidePhoto>;

export type GuidePhotoId = keyof typeof GUIDE_PHOTOS;
