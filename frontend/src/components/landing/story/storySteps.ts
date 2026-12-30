import { LEAD_TIMES } from "../leadTimes";

export type StoryStep = {
  id: string;
  /** Days before opening. Drives the marker on the time track. */
  daysOut: number;
  timeLabel: string;
  title: string;
  body: string;
};

/** The owner call sits inside the point-of-sale window (6-10 weeks out). */
const CALL_DAYS_OUT = 52;

export const STORY_STEPS: StoryStep[] = [
  {
    id: "filing",
    daysOut: LEAD_TIMES.businessFiling,
    timeLabel: "6 months to opening",
    title: "Six months out, someone files an LLC.",
    body: "There is no sign, no website and no listing yet. The first trace of a new restaurant is paperwork. We read new filings every day, and the lead starts here.",
  },
  {
    id: "permit",
    daysOut: LEAD_TIMES.buildingPermit,
    timeLabel: "15 weeks to opening",
    title: "A build-out permit gives it an address.",
    body: "The permit names the same company, so we merge the two. Your rep sees one restaurant with two records, not two filings to puzzle over.",
  },
  {
    id: "plans",
    daysOut: LEAD_TIMES.planCheck,
    timeLabel: "11 weeks to opening",
    title: "Kitchen plans and a liquor license show what it will be.",
    body: "Our AI reads every record and writes a short brief: the concept, the size, the alcohol program and what else the owner has run.",
  },
  {
    id: "call",
    daysOut: CALL_DAYS_OUT,
    timeLabel: "7 weeks to opening",
    title: "This is when you call.",
    body: "The owner is on site and still choosing vendors. You have a name, a direct phone and a reason to call.",
  },
  {
    id: "sign",
    daysOut: LEAD_TIMES.instagram,
    timeLabel: "4 weeks to opening",
    title: "The sign goes up, and you hear about it.",
    body: "An Instagram account appears and the opening window tightens. Your weekly email shows which accounts moved and why.",
  },
  {
    id: "open",
    daysOut: 0,
    timeLabel: "Opening day",
    title: "Opening day. Now everyone else finds out.",
    body: "The map listing goes live and the first reviews land. Most lead lists start here, after the vendors are picked.",
  },
];
