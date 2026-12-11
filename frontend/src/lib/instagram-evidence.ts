import { z } from "zod";
import { savedEvidenceRecords } from "./saved-evidence";
import { normalizeInstagramHandle } from "./social-links";

/** Compatibility reader for saved Instagram evidence. Never infers ownership or
 * analysis completion from a handle, a provider count, or a source label. */
type RecordValue = Record<string, unknown>;

export type InstagramImage = { url: string; alt: string; saved: boolean };

export type InstagramPost = {
  url: string;
  postedAt: string | null;
  summary: string | null;
  caption: string | null;
  images: InstagramImage[];
  /** The account that posted it, when the saved post names one. */
  author?: string;
  /** True when the venue posted it; false when another account did. */
  ownPost?: boolean;
};

export type InstagramEvidence = {
  handle: string | null;
  profileUrl: string | null;
  relationship: "operator" | "community" | "unspecified";
  profile: {
    bio: string | null;
    followers: number | null;
    postsCount: number | null;
  };
  analyses: {
    text: string;
    date: string | null;
    dateLabel: "Analyzed" | "Normalized";
  }[];
  details: string[];
  posts: InstagramPost[];
  capabilities: {
    profile: boolean;
    analysis: boolean;
    posts: boolean;
    savedImages: boolean;
  };
};

const record = (value: unknown): RecordValue =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as RecordValue)
    : {};

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;

const number = (value: unknown): number | null =>
  (typeof value === "number" || typeof value === "string") &&
  String(value).trim() &&
  Number.isFinite(Number(value)) &&
  Number(value) >= 0
    ? Number(value)
    : null;

export function instagramHandle(value: unknown): string | null {
  const handle = text(value)?.replace(/^@/, "").toLowerCase();

  return handle &&
    normalizeInstagramHandle(handle) &&
    /^[a-z0-9._]{1,30}$/.test(handle) &&
    !/^\d{12,}$/.test(handle) &&
    !new Set([
      "unknown",
      "unverified",
      "none",
      "null",
      "undefined",
      "n/a",
      "p",
      "reel",
      "reels",
      "explore",
      "accounts",
    ]).has(handle)
    ? handle
    : null;
}

/** Saved retail photos load from our own origin (see retail-photo-proxy.ts). */
function isRetailPhotoPath(value: unknown): value is string {
  return typeof value === "string" && /^\/api\/retail-photos\/[0-9a-f-]{36}$/i.test(value);
}

function safeUrl(value: unknown): string | null {
  try {
    const url = new URL(text(value) || "");

    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function instagramUrl(value: unknown): URL | null {
  const safe = safeUrl(value);

  if (!safe) return null;
  const url = new URL(safe);

  return /^(www\.|m\.)?instagram\.com$/.test(url.hostname) ? url : null;
}

export function instagramPostUrl(value: unknown): string | null {
  const match = instagramUrl(value)?.pathname.match(
    /^\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)\/?$/,
  );

  return match ? `https://www.instagram.com/p/${match[1]}/` : null;
}

function profileHandle(value: unknown): string | null {
  const path = instagramUrl(value)?.pathname.match(/^\/([^/]+)\/?$/);

  return path ? instagramHandle(path[1]) : null;
}

function isOtherLocation(value: unknown, city: string | null): boolean {
  if (!city) return false;
  const p = record(value);

  const body = [p.caption, p.summary, p.title]
    .flatMap((value) => text(value) || [])
    .join(" ");

  // Retain the existing grand-opening chain guard when adapting legacy shapes.
  const mentioned = body.match(
    /\b(?:in|at|to)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?),?\s+(?:CA|California)\b/,
  )?.[1];

  return Boolean(
    mentioned &&
    mentioned.toLowerCase() !== city.toLowerCase() &&
    !body.toLowerCase().includes(city.toLowerCase()),
  );
}

/** The backend's normalized post block (`raw_data.ig_post`, version 1). */
const igPostSchema = z.object({
  url: z.string(),
  account: z
    .object({
      handle: z.string().nullish(),
      is_venue_account: z.boolean().nullish(),
    })
    .nullish(),
  taken_at: z.string().nullish(),
  caption: z.string().nullish(),
  media: z
    .array(
      z.object({
        archived_url: z.string().nullish(),
        original_url: z.string().nullish(),
      }),
    )
    .nullish(),
});

type IgPost = z.infer<typeof igPostSchema>;

function igPost(value: unknown): IgPost | null {
  const parsed = igPostSchema.safeParse(value);

  return parsed.success ? parsed.data : null;
}

const ARCHIVED_IMAGE = /\/storage\/v1\/object\/public\/|^https:\/\/media\.openingsignal\.com\//;

function date(value: unknown): string | null {
  const s = text(value);

  return s && /^\d{4}-\d{2}-\d{2}/.test(s) && Number.isFinite(Date.parse(s))
    ? s
    : null;
}

export function normalizeInstagramEvidence(
  raw: unknown,
  photos: unknown = [],
  context: { city?: string | null } = {},
): InstagramEvidence[] {
  const entries = savedEvidenceRecords(raw).flatMap((entry) => {
    if (entry.found === false || entry.status === "no_handle_found" ||
        record(entry.materiality_judgment).official_handle_valid === false || entry.resolver_verdict === false) return [entry];
    const normalized = record(entry.normalized);
    const cards = list(normalized.cards).map(record);

    // A normalized batch may contain several accounts. Read each independently
    // instead of choosing the first handle and silently losing the others.
    const ownHandle = [entry.handle, entry.instagram_handle, entry.source_handle, record(entry.account).handle, profileHandle(entry.profile_url), profileHandle(record(entry.account).profile_url)]
      .map(instagramHandle).find(Boolean);

    const byHandle = new Map<string, RecordValue[]>();

    for (const card of cards) {
      const handle = instagramHandle(record(card.source).handle) || ownHandle || "";
      const group = byHandle.get(handle) || [];
      group.push(card); byHandle.set(handle, group);
    }

    if (byHandle.size <= 1) return [entry];
    const split: RecordValue[] = [];

    if (ownHandle && !byHandle.has(ownHandle)) split.push({ ...entry, normalized: { ...normalized, cards: [] } });

    for (const [handle, group] of Array.from(byHandle)) {
      // Parent profile/analysis belongs only to its stated account.
      split.push({ ...(handle === ownHandle ? entry : {}), handle: handle || undefined,
        normalized: { ...normalized, cards: group } });
    }

    return split;
  });

  const normalizedEntries = entries.flatMap((entry) => {
    const r = record(entry),
      account = record(r.account),
      summary = record(r.summary),
      coverage = record(r.coverage);

    if (
      r.found === false ||
      r.status === "no_handle_found" ||
      record(r.materiality_judgment).official_handle_valid === false ||
      r.resolver_verdict === false
    )
      return [];
    const normalized = record(r.normalized);

    const otherLocation = isOtherLocation(
      summary.grand_opening_post,
      context.city || null,
    );

    const cards = list(normalized.cards)
      .map(record)
      .filter((c) =>
        ["ig_official", "ig_community", "ig_third_party"].includes(
          String(c.kind),
        ),
      );

    const handle =
      [
        r.handle,
        r.instagram_handle,
        r.source_handle,
        account.handle,
        profileHandle(r.profile_url),
        profileHandle(r.url),
        profileHandle(r.instagram_url),
        profileHandle(account.profile_url),
        ...cards.map((c) => record(c.source).handle),
      ]
        .map(instagramHandle)
        .find(Boolean) || null;

    if (handle === "whatsnewsfv") return [];

    const compatibleCards = cards.filter(
      (c) =>
        !instagramHandle(record(c.source).handle) ||
        !handle ||
        instagramHandle(record(c.source).handle) === handle,
    );

    const meta = record(compatibleCards[0]?.meta);

    const profile = {
      bio: text(account.bio) || text(account.biography) || text(meta.bio),
      followers: number(account.followers) ?? number(meta.followers),
      postsCount: number(account.posts_count) ?? number(meta.posts_count),
    };

    const analyses: InstagramEvidence["analyses"] = [];

    function addAnalysis(
      value: unknown,
      at: unknown,
      dateLabel: "Analyzed" | "Normalized" = "Analyzed",
    ) {
      const s = text(value);

      if (s === "No opening information available." || s === "This Instagram account has no visible content or bio.") return;

      if (s && !analyses.some((a) => a.text === s))
        analyses.push({ text: s, date: date(at), dateLabel });
    }

    // Keep the current saved observation and an older analysis distinct. A later
    // collected_at is ingestion time, never the analysis or publication date.
    if (!otherLocation)
      addAnalysis(summary.opening_summary || r.summary, r.analyzed_at);
    addAnalysis(summary.instagram_page_summary, r.analyzed_at);
    addAnalysis(r.note, r.analyzed_at);
    addAnalysis(
      record(r.analysis_summary).opening_summary || r.analysis_summary,
      r.analyzed_at,
    );

    if (!analyses.length)
      addAnalysis(record(coverage.details).other_notes, r.analyzed_at);
    const posts = new Map<string, InstagramPost>();

    function addPost(value: unknown): InstagramPost | null {
      if (isOtherLocation(value, context.city || null)) return null;

      const p = record(value),
        url = [p.post_url, p.source_url, p.url, p.permalink, p.instagram_url, record(p.source).post_url]
          .map(instagramPostUrl)
          .find(Boolean);

      if (!url) return null;
      let target = posts.get(url);

      if (!target) {
        target = {
          url,
          postedAt: null,
          summary: null,
          caption: null,
          images: [],
        };
        posts.set(url, target);
      }

      target.postedAt ||=
        date(p.posted_at) ||
        date(p.date_posted) ||
        date(p.source_event_date) ||
        date(p.timestamp);

      for (const observation of [text(p.summary) || text(p.opening_summary), text(p.caption) || text(p.text)]) {
        if (observation && (target.summary || target.caption) && observation !== target.summary && observation !== target.caption) addAnalysis(observation, null, "Normalized");
      }

      target.summary ||= text(p.summary) || text(p.opening_summary);
      target.caption ||= text(p.caption) || text(p.text);

      const images = [
        ...list(p.images),
        ...list(p.image_urls),
        ...list(p.stored_image_urls),
        ...list(p.storage_image_urls),
        ...list(p.supabase_image_urls),
        ...list(p.public_image_urls),
        ...list(p.image_public_urls),
        p.stored_image_url,
        p.storage_image_url,
        p.supabase_image_url,
        p.public_image_url,
        p.image_public_url,
        p.image_url,
        p.display_url,
        p.thumbnail_url,
        p.public_url,
        p.storage_url,
      ];

      for (const candidate of images) addImage(candidate, url);

      return target;
    }

    function addImage(value: unknown, fallbackPost?: string) {
      const img = record(value);

      const rawUrl =
        typeof value === "string"
          ? value
          : img.public_url || img.src || img.url || img.image_url;

      const url = isRetailPhotoPath(rawUrl) ? rawUrl : safeUrl(rawUrl);

      const postUrl =
        instagramPostUrl(img.post_url || img.source_url) || fallbackPost;

      if (!url || !postUrl) return;
      let post = posts.get(postUrl);

      if (!post) {
        post = {
          url: postUrl,
          postedAt: date(img.date),
          summary: null,
          caption: null,
          images: [],
        };
        posts.set(postUrl, post);
      }

      const saved = Boolean(
        img.saved === true ||
        img.photo_id ||
        img.storage_path ||
        ARCHIVED_IMAGE.test(url),
      );

      const priorImage = post.images.find((i) => i.url === url);

      if (priorImage) priorImage.saved ||= saved;
      else
        post.images.push({
          url,
          alt: text(img.alt) || text(img.caption) || "Instagram post image",
          saved,
        });
    }

    // The normalized post block is the post's own record: read it first so its
    // date, caption and archived media win over older shapes on the same row.
    const ig = igPost(r.ig_post);

    if (ig) {
      const post = addPost({
        post_url: ig.url,
        posted_at: ig.taken_at,
        caption: ig.caption,
        images: (ig.media || []).flatMap((m) => m.archived_url || m.original_url || []),
      });

      const author = instagramHandle(ig.account?.handle);

      if (post && author) post.author ||= author;

      const own = ig.account?.is_venue_account;

      if (post && own != null) post.ownPost ??= own;
    }

    addPost({ ...r, summary: text(r.summary) });

    for (const p of [
      ...list(r.posts),
      ...list(r.source_posts),
      ...list(coverage.source_posts),
      summary.grand_opening_post,
    ])
      addPost(p);

    for (const c of compatibleCards) {
      const post = addPost(c);

      if (!post && !instagramPostUrl(c.post_url)) {
        addAnalysis(
          c.caption,
          c.analyzed_at || c.normalized_at || normalized.computed_at,
          c.analyzed_at ? "Analyzed" : "Normalized",
        );
        addAnalysis(
          c.summary,
          c.analyzed_at || c.normalized_at || normalized.computed_at,
          c.analyzed_at ? "Analyzed" : "Normalized",
        );
      }

      for (const img of list(c.images)) addImage(img, post?.url);
    }

    for (const img of list(r.gallery)) addImage(img);

    // Only exact canonical post matches. Position in lead_photos is not provenance.
    for (const photo of list(photos)) {
      const p = record(photo),
        url = instagramPostUrl(p.source_url);

      if (url && posts.has(url)) addImage({ ...p, photo_id: p.id }, url);
    }

    const details = [
      ...list(summary.notable_details),
      ...compatibleCards.flatMap((c) => list(c.notable_details)),
    ].flatMap((value) => text(value) || []);

    const postList = Array.from(posts.values());

    for (const p of postList)
      p.images.sort((a, b) => Number(b.saved) - Number(a.saved));

    if (!handle && !postList.length) return [];

    return [
      {
        handle,
        profileUrl: handle ? `https://www.instagram.com/${handle}/` : null,
        relationship:
          r.source_type === "third_party_news"
            ? "community"
            : r.source_type === "operator_account" && handle
              ? "operator"
              : "unspecified",
        profile,
        analyses,
        details: Array.from(new Set(details)),
        posts: postList,
        capabilities: {
          profile: Object.values(profile).some((v) => v !== null),
          analysis:
            normalized.instagram_version === 1 &&
            typeof record(normalized.capabilities).analysis_available ===
              "boolean"
              ? (record(normalized.capabilities).analysis_available as boolean)
              : Boolean(
                  text(summary.opening_summary) ||
                  text(summary.instagram_page_summary) ||
                  text(r.analysis_summary) ||
                  compatibleCards.some(
                    (c) => text(c.caption) || text(c.summary),
                  ),
                ),
          posts: postList.some((p) => Boolean(p.caption || p.summary)),
          savedImages: postList.some((p) => p.images.some((i) => i.saved)),
        },
      } satisfies InstagramEvidence,
    ];
  });

  // Arrays are another legacy envelope. Collapse repeated accounts as well as
  // repeated posts inside an account, without joining different handles.
  const accounts = new Map<string, InstagramEvidence>();

  for (const item of normalizedEntries) {
    const key = item.handle || item.posts[0]?.url;
    const existing = accounts.get(key);

    if (!existing) {
      accounts.set(key, item);
      continue;
    }

    for (const analysis of item.analyses)
      if (!existing.analyses.some((a) => a.text === analysis.text))
        existing.analyses.push(analysis);
    existing.details = Array.from(
      new Set([...existing.details, ...item.details]),
    );
    existing.profile.bio ||= item.profile.bio;
    existing.profile.followers ??= item.profile.followers;
    existing.profile.postsCount ??= item.profile.postsCount;

    if (existing.relationship !== item.relationship)
      existing.relationship = "unspecified";

    for (const post of item.posts) {
      const prior = existing.posts.find((p) => p.url === post.url);

      if (!prior) {
        existing.posts.push(post);
        continue;
      }

      for (const value of [post.summary, post.caption]) {
        if (value && value !== prior.summary && value !== prior.caption && !existing.analyses.some((a) => a.text === value)) {
          existing.analyses.push({ text: value, date: null, dateLabel: "Normalized" });
        }
      }

      prior.summary ||= post.summary;
      prior.caption ||= post.caption;
      prior.postedAt ||= post.postedAt;
      prior.author ||= post.author;
      prior.ownPost ??= post.ownPost;

      for (const image of post.images) {
        const duplicate = prior.images.find((i) => i.url === image.url);

        if (duplicate) duplicate.saved ||= image.saved;
        else prior.images.push(image);
      }

      prior.images.sort((a, b) => Number(b.saved) - Number(a.saved));
    }

    for (const capability of [
      "profile",
      "analysis",
      "posts",
      "savedImages",
    ] as const)
      existing.capabilities[capability] ||= item.capabilities[capability];
  }

  // Newest post leads the card; undated posts keep their saved order at the end.
  for (const account of Array.from(accounts.values()))
    account.posts.sort((a, b) =>
      a.postedAt && b.postedAt
        ? Date.parse(b.postedAt) - Date.parse(a.postedAt)
        : Number(Boolean(b.postedAt)) - Number(Boolean(a.postedAt)),
    );

  return Array.from(accounts.values());
}
