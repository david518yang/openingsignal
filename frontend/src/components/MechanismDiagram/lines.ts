export const VIEW_BOX = "0 0 790 690";

export const RESOLVER_NODE = {
  x: 259,
  y: 182,
  width: 272,
  height: 84,
};

export const AI_AGENTS_CARD = {
  x: 547,
  y: 192,
  width: 172,
  height: 64,
};

export const LEAD_CARD = {
  x: 151,
  y: 304,
  width: 488,
  height: 316,
};

export type SourceNodeSpec = {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  iconStack?: string[];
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
    title: "Permits & Planning",
    subtitle: "City Planning, Building Permits",
    icon: "city-seal",
    iconStack: ["city-seal", "san-diego-pds"],
    tone: "source",
    x: 6,
    y: 16,
    width: 142,
    height: 78,
  },
  {
    id: "health-records",
    title: "Health Records",
    subtitle: "Pre-Op and Routine Inspections",
    icon: "public-health",
    iconStack: ["san-bernardino-dph", "public-health"],
    tone: "source",
    x: 165,
    y: 16,
    width: 142,
    height: 78,
  },
  {
    id: "licenses-documents",
    title: "Licenses & ABC",
    subtitle: "Business and Alcohol Licenses",
    icon: "abc-badge",
    iconStack: ["abc-badge", "california-sos"],
    tone: "source",
    x: 324,
    y: 16,
    width: 142,
    height: 78,
  },
  {
    id: "web-research",
    title: "Web Research",
    subtitle: "Yelp, Google, Maps",
    icon: "yelp-official",
    iconStack: ["yelp-official", "google-official", "google-maps"],
    tone: "source",
    x: 477,
    y: 16,
    width: 154,
    height: 78,
  },
  {
    id: "social-media",
    title: "Social Media",
    subtitle: "TikTok, Facebook, Instagram",
    icon: "instagram-official",
    iconStack: ["tiktok-official", "facebook-official", "instagram-official"],
    tone: "source",
    x: 636,
    y: 16,
    width: 154,
    height: 78,
  },
];

export const SOURCE_LINES: LineSpec[] = [
  {
    id: "permits-plans",
    path: "M 77 94 C 120 124 250 130 322 142 C 356 148 382 154 395 160",
  },
  {
    id: "health-records",
    path: "M 236 94 C 266 122 330 128 365 142 C 384 148 392 154 395 160",
  },
  {
    id: "licenses-documents",
    path: "M 395 94 C 395 116 395 138 395 160",
  },
  {
    id: "web-research",
    path: "M 554 94 C 524 122 460 128 425 142 C 406 148 398 154 395 160",
  },
  {
    id: "social-media",
    path: "M 713 94 C 670 124 540 130 468 142 C 434 148 408 154 395 160",
  },
];

export const SHARED_LINES: LineSpec[] = [
  {
    id: "resolver-drop",
    path: "M 395 126 C 395 146 395 166 395 182",
  },
  {
    id: "ai-agents",
    path: "M 531 224 C 537 224 541 224 547 224",
  },
  {
    id: "lead",
    path: "M 395 266 C 395 282 395 290 395 304",
  },
];
