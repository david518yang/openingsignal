"use client";

import { useState } from "react";
import { ExternalLink, Instagram } from "lucide-react";
import type {
  InstagramEvidence,
  InstagramImage,
} from "@/lib/instagram-evidence";

const formatDate = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(value))
    : null;
function Thumbnail({
  images,
  postUrl,
}: {
  images: InstagramImage[];
  postUrl: string;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const image = images.find((i) => !failed.includes(i.url));
  if (!image)
    return (
      <span className="text-[11px] text-slate-400">Image unavailable</span>
    );
  // Evidence images can come from a saved object or an expiring provider URL.
  // Fall through candidates without leaving an empty/broken image frame.
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <a
      href={postUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="block overflow-hidden rounded-lg bg-stone-50"
    >
      <img
        src={image.url}
        alt={image.alt}
        loading="lazy"
        onError={() => setFailed((v) => [...v, image.url])}
        className="block max-h-[420px] w-full object-contain"
      />
    </a>
  );
}
export function InstagramEvidenceCard({
  evidence,
}: {
  evidence: InstagramEvidence;
}) {
  const { handle, profile, posts, analyses } = evidence;
  const featured = posts[0];
  const summary = analyses[0]?.text;
  const featuredText = featured?.summary || featured?.caption;
  const body = summary || featuredText || profile.bio;
  const imagePost = featured?.images.length
    ? featured
    : posts.find((p) => p.images.some((i) => i.saved));
  const sourceUrl = featured?.url || evidence.profileUrl;
  return (
    <article
      className="min-w-0 overflow-hidden rounded-xl border border-pink-100 bg-white text-slate-800"
      aria-label="Instagram evidence"
    >
      <header className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#cf287f] via-[#e54468] to-[#f58a35] px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Instagram
            aria-hidden
            className="h-6 w-6 shrink-0 text-white"
            strokeWidth={2}
          />
          <p className="min-w-0 break-words text-sm font-semibold tracking-tight text-white">
            {handle ? `@${handle}` : "Instagram"}
          </p>
        </div>
        {sourceUrl && (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={
              featured
                ? "Open Instagram post"
                : `Open ${handle ? "@" + handle : "Instagram"} profile`
            }
            className="shrink-0 rounded-full bg-black/15 p-2 text-white transition-colors hover:bg-black/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <ExternalLink aria-hidden className="h-3.5 w-3.5" />
          </a>
        )}
      </header>
      {(body || imagePost) && (
        <div className="px-4 pb-4 pt-1">
          {body && (
            <p className="mt-3 whitespace-pre-line break-words text-[13px] leading-[1.65] text-slate-700">
              {body}
            </p>
          )}
          {imagePost && (
            <figure className="mt-3">
              <Thumbnail images={imagePost.images} postUrl={imagePost.url} />
              {imagePost.postedAt && (
                <figcaption className="mt-2 text-[11px] text-slate-500">
                  <time dateTime={imagePost.postedAt}>
                    {formatDate(imagePost.postedAt)}
                  </time>
                </figcaption>
              )}
            </figure>
          )}
          {!imagePost && featured?.postedAt && (
            <time
              className="mt-2 block text-[11px] text-slate-500"
              dateTime={featured.postedAt}
            >
              {formatDate(featured.postedAt)}
            </time>
          )}
        </div>
      )}
    </article>
  );
}
