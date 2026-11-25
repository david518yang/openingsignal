import type { LeadStatus } from "./MapSignalCard";

export type ShowcaseLead = {
  id: string;
  restaurantName: string;
  shortName: string;
  address: string;
  city: string;
  neighborhood: string;
  status: LeadStatus;
  openingWindow: string;
  openingShort: string;
  signalStrength: string;
  contactName: string;
  contactRole: string;
  contactDetail: string;
  mapPhone: string | null;
  overview: string;
  cardLine1: string;
  cardLine2: string;
  salesAngle: string;
  sources: string[];
  evidencePills: [string, string, string];
  evidenceHighlights: Array<{
    label: string;
    snippet: string;
  }>;
  coordinates: {
    latitude: number;
    longitude: number;
  };
};

export const showcaseLeads: ShowcaseLead[] = [
  {
    id: "mee-greet-overland",
    restaurantName: "Mee & Greet",
    shortName: "Mee & Greet",
    address: "3605 S Overland Ave",
    city: "Los Angeles",
    neighborhood: "Palms / Culver City",
    status: "opening_soon",
    openingWindow: "Feb-Mar 2027",
    openingShort: "Feb-Mar",
    signalStrength: "High confidence",
    contactName: "Patrick Seraphin",
    contactRole: "Manager / member",
    contactDetail: "Business phone and inbox resolved",
    mapPhone: "(310) 881-9498",
    overview:
      "Relocating restaurant at 3605 S Overland. Permits show tenant improvement and hood work are active.",
    cardLine1: "Permits show TI and hood work at Overland",
    cardLine2: "Best outreach now: POS, payroll, suppliers, and kitchen closeout",
    salesAngle:
      "Late-winter opening window makes this a live outreach target for POS, payroll, kitchen closeout, and supplier setup.",
    sources: ["CA SOS", "Building Permit", "Website", "Contact"],
    evidencePills: ["TI permit issued", "hood work active", "contact resolved"],
    evidenceHighlights: [
      {
        label: "Tenant improvement",
        snippet:
          "Restaurant TI and hood permit activity support a near-term build-out timeline.",
      },
      {
        label: "Opening estimate",
        snippet:
          "Public opening language points to late winter 2027 at the Overland address.",
      },
      {
        label: "Contact context",
        snippet:
          "Manager/member identity plus business phone and inbox are available for outreach routing.",
      },
    ],
    coordinates: { latitude: 34.022421694576, longitude: -118.409909780494 },
  },
  {
    id: "porta-via-canon",
    restaurantName: "Porta Via",
    shortName: "Porta Via",
    address: "184 N Canon Dr",
    city: "Beverly Hills",
    neighborhood: "Beverly Hills",
    status: "opening_soon",
    openingWindow: "Spring 2027",
    openingShort: "Spring",
    signalStrength: "High confidence",
    contactName: "Elena Russo",
    contactRole: "Brand relocation",
    contactDetail: "Owner contact resolved",
    mapPhone: "(310) 274-6534",
    overview:
      "Beverly Hills restaurant returning on Canon Drive. Health and web records point to a spring opening.",
    cardLine1: "Health and web records point to a Canon Drive opening",
    cardLine2: "Best outreach now: delivery, staffing, POS, and vendor reset",
    salesAngle:
      "Relocation timing is ideal for outreach around updated POS lanes, hiring, delivery setup, and vendor reset.",
    sources: ["Health Record", "Web Presence", "Instagram", "Phone"],
    evidencePills: ["brand confirmed", "health signal", "phone resolved"],
    evidenceHighlights: [
      {
        label: "Official opening window",
        snippet:
          "Brand communication identifies the Canon Drive location as opening in spring 2027.",
      },
      {
        label: "Relocation signal",
        snippet:
          "Prior Beverly Hills presence is marked as transitioning, not a cold new concept.",
      },
      {
        label: "Contact context",
        snippet:
          "Public main line is available while ownership/operator enrichment can continue.",
      },
    ],
    coordinates: { latitude: 34.0679, longitude: -118.3989 },
  },
  {
    id: "lighthouse-huntington",
    restaurantName: "The Lighthouse Huntington",
    shortName: "Lighthouse Huntington",
    address: "21010 Pacific Coast Hwy",
    city: "Huntington Beach",
    neighborhood: "Huntington Beach",
    status: "opening_soon",
    openingWindow: "Mar-Apr 2027",
    openingShort: "Mar-Apr",
    signalStrength: "High confidence",
    contactName: "Josh Royal",
    contactRole: "Owner",
    contactDetail: "Owner identified",
    mapPhone: null,
    overview:
      "New Pacific City restaurant in launch mode. Web and social activity show owner context and early-spring timing.",
    cardLine1: "Web and social activity show launch prep at Pacific City",
    cardLine2: "Best outreach now: opening systems, suppliers, and launch support",
    salesAngle:
      "Owner-level context and active launch prep make this a strong prospect for opening-week systems and supplier outreach.",
    sources: ["Web Presence", "Social Media", "Owner Context", "Media Feed"],
    evidencePills: ["owner found", "social launch", "early spring"],
    evidenceHighlights: [
      {
        label: "Owner resolved",
        snippet:
          "Operator identity is attached to the record for direct account research.",
      },
      {
        label: "Pre-opening activity",
        snippet:
          "Web and social signals indicate launch marketing before doors open.",
      },
      {
        label: "Opening estimate",
        snippet:
          "Timeline narrows to early spring 2027 at Pacific City.",
      },
    ],
    coordinates: { latitude: 33.6555, longitude: -118.0024 },
  },
  {
    id: "jimmy-bs-san-clemente",
    restaurantName: "Jimmy B's",
    shortName: "Jimmy B's",
    address: "111 Avenida Del Mar",
    city: "San Clemente",
    neighborhood: "San Clemente",
    status: "opening_soon",
    openingWindow: "Feb 2027",
    openingShort: "Feb",
    signalStrength: "High confidence",
    contactName: "James Brennan",
    contactRole: "Owner",
    contactDetail: "Owner contact resolved",
    mapPhone: "(949) 555-0149",
    overview:
      "San Clemente restaurant in final build-out. Updates mention bar installation and a February opening target.",
    cardLine1: "Build-out updates point to a February opening",
    cardLine2: "Best outreach now: equipment, payroll, and opening inventory",
    salesAngle:
      "This is the kind of imminent lead reps can prioritize for last-mile equipment, payroll, and opening inventory.",
    sources: ["Health Record", "Web Presence", "Social Media", "Build-out"],
    evidencePills: ["final build-out", "health signal", "target date"],
    evidenceHighlights: [
      {
        label: "Final construction",
        snippet:
          "Build-out updates include bar installation and late-stage opening prep.",
      },
      {
        label: "Specific target date",
        snippet:
          "Record points to a February 2027 opening window rather than a vague future plan.",
      },
      {
        label: "Contact gap flagged",
        snippet:
          "Opening timing is strong while direct operator enrichment remains the next action.",
      },
    ],
    coordinates: { latitude: 33.4269, longitude: -117.612 },
  },
  {
    id: "schlap-muan-monrovia",
    restaurantName: "Schlap Muan",
    shortName: "Schlap Muan",
    address: "1108 S Fifth Ave",
    city: "Monrovia",
    neighborhood: "Monrovia",
    status: "opening_soon",
    openingWindow: "Feb 2027",
    openingShort: "Feb 9",
    signalStrength: "High confidence",
    contactName: "Sopheak Lim",
    contactRole: "Brand expansion",
    contactDetail: "Owner contact resolved",
    mapPhone: null,
    overview:
      "Chicken concept expanding to Monrovia. Health records and social posts point to a February opening.",
    cardLine1: "Health records and social posts point to a February opening",
    cardLine2: "Best outreach now: fast vendor setup before opening week",
    salesAngle:
      "A dated opening announcement and health signal make this a high-priority account for rapid vendor outreach.",
    sources: ["Health Record", "Instagram", "Closed Tenant", "Address Match"],
    evidencePills: ["Feb 9 launch", "health signal", "expansion"],
    evidenceHighlights: [
      {
        label: "Dated launch signal",
        snippet:
          "Official social activity announced the Monrovia opening date for early February.",
      },
      {
        label: "Expansion context",
        snippet:
          "Known operator expanding into a former restaurant space, not an anonymous shell filing.",
      },
      {
        label: "Timeline progress",
        snippet:
          "Health and address evidence move the lead from early research to immediate outreach.",
      },
    ],
    coordinates: { latitude: 34.1404, longitude: -118.0006 },
  },
];
