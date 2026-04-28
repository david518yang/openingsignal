export const VIEW_BOX = "0 0 680 690";

export const RESOLVER_NODE = {
  x: 204,
  y: 182,
  width: 272,
  height: 84,
};

export const AI_AGENTS_CARD = {
  x: 492,
  y: 184,
  width: 172,
  height: 80,
};

export const LEAD_CARD = {
  x: 96,
  y: 304,
  width: 488,
  height: 316,
};

export type SourceNodeSpec = {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  tone: "source" | "result";
  x: number;
  y: number;
  width: number;
  height: number;
};

export type LineSpec = {
  id: string;
  path: string;
};

export const SOURCE_NODES: SourceNodeSpec[] = [
  {
    id: "permits-plans",
    title: "Permits & Plans",
    subtitle: "city documents",
    icon: "city-seal",
    tone: "source",
    x: 10,
    y: 26,
    width: 122,
    height: 62,
  },
  {
    id: "health-records",
    title: "Health Records",
    subtitle: "inspection data",
    icon: "public-health",
    tone: "source",
    x: 141,
    y: 26,
    width: 122,
    height: 62,
  },
  {
    id: "licenses-documents",
    title: "Licenses & ABC",
    subtitle: "business filings",
    icon: "abc-badge",
    tone: "source",
    x: 272,
    y: 26,
    width: 122,
    height: 62,
  },
  {
    id: "online-listings",
    title: "Yelp & Google",
    subtitle: "online listings",
    icon: "yelp-official",
    tone: "source",
    x: 403,
    y: 26,
    width: 122,
    height: 62,
  },
  {
    id: "social-media",
    title: "Social & Media",
    subtitle: "instagram/news",
    icon: "instagram-official",
    tone: "source",
    x: 534,
    y: 26,
    width: 122,
    height: 62,
  },
];

export const SOURCE_LINES: LineSpec[] = [
  {
    id: "permits-plans",
    path: "M 71 88 C 104 126 206 140 340 140",
  },
  {
    id: "health-records",
    path: "M 202 88 C 226 118 282 140 340 140",
  },
  {
    id: "licenses-documents",
    path: "M 333 88 C 338 108 340 126 340 140",
  },
  {
    id: "online-listings",
    path: "M 464 88 C 440 118 398 140 340 140",
  },
  {
    id: "social-media",
    path: "M 595 88 C 562 126 474 140 340 140",
  },
];

export const SHARED_LINES: LineSpec[] = [
  {
    id: "resolver-drop",
    path: "M 340 132 C 340 148 340 166 340 182",
  },
  {
    id: "ai-agents",
    path: "M 476 224 C 482 224 486 224 492 224",
  },
  {
    id: "lead",
    path: "M 340 266 C 340 282 340 290 340 304",
  },
];
