"use client";

import { useState } from "react";
import { ExternalLink, Instagram } from "lucide-react";
import type {
  InstagramEvidence,
  InstagramImage,
  InstagramPost,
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
const count = (value: number) =>
  new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
function Outbound({
  url,
  children,
}: {
  url: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-pink-800 underline-offset-4 hover:underline"
    >
      {children}
      <ExternalLink aria-hidden className="h-3 w-3" />
    </a>
  );
}
function Thumbnail({ images }: { images: InstagramImage[] }) {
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
      href={image.url}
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
function Post({
  post,
  featured = false,
}: {
  post: InstagramPost;
  featured?: boolean;
}) {
  const body = post.summary || post.caption;
  return (
    <div className="flow-root min-w-0">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <Outbound url={post.url}>
          {featured ? "View post" : "Instagram post"}
        </Outbound>
        {post.postedAt && (
          <time className="text-[11px] text-slate-500" dateTime={post.postedAt}>
            {formatDate(post.postedAt)}
          </time>
        )}
      </div>
      {body && (
        <p className="whitespace-pre-line break-words text-[13px] leading-[1.65] text-slate-700">
          {featured && body.length > 240 ? body.slice(0, 237) + "…" : body}
        </p>
      )}
      {!featured &&
        post.caption &&
        post.caption !== post.summary &&
        post.summary && (
          <p className="mt-2 whitespace-pre-line break-words text-[13px] leading-[1.65] text-slate-500">
            {post.caption}
          </p>
        )}
      {post.images.length > 0 && (
        <div
          className={
            featured || post.images.length === 1
              ? "mt-3"
              : "mt-3 grid grid-cols-2 gap-2"
          }
        >
          {(featured ? [post.images[0]] : post.images).map((img) => (
            <Thumbnail key={img.url} images={featured ? post.images : [img]} />
          ))}
        </div>
      )}
    </div>
  );
}
export function InstagramEvidenceCard({
  evidence,
}: {
  evidence: InstagramEvidence;
}) {
  const { handle, profile, posts, analyses, details } = evidence;
  const featured = posts[0];
  const summary = analyses[0]?.text;
  const imagePost = featured?.images.length
    ? undefined
    : posts.find((p) => p !== featured && p.images.some((i) => i.saved));
  const featuredText = featured?.summary || featured?.caption;
  const imageCount = posts.reduce(
    (n, p) => n + p.images.filter((i) => i.saved).length,
    0,
  );
  const hasDetails = Boolean(
    profile.bio ||
    profile.followers !== null ||
    profile.postsCount !== null ||
    analyses.length > 1 ||
    details.length ||
    posts.length > 1 ||
    featured?.images.length ||
    (featuredText?.length || 0) > 240 ||
    (summary?.length || 0) > 240 ||
    (featured?.caption && featured?.summary),
  );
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
        {evidence.profileUrl && (
          <a
            href={evidence.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${handle ? "@" + handle : "Instagram"} profile`}
            className="shrink-0 rounded-full bg-black/15 p-2 text-white transition-colors hover:bg-black/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <ExternalLink aria-hidden className="h-3.5 w-3.5" />
          </a>
        )}
      </header>
      {(summary || featured || hasDetails) && (
        <div className="px-4 pb-4 pt-1">
          {summary && summary !== featuredText && (
            <p className="mt-3 whitespace-pre-line break-words text-[13px] leading-[1.65]">
              {summary.length > 240 ? summary.slice(0, 237) + "…" : summary}
            </p>
          )}
          {featured && (
            <div className="mt-3">
              <Post post={featured} featured />
            </div>
          )}
          {imagePost && (
            <figure className="mt-4">
              <Thumbnail images={imagePost.images} />
              <figcaption className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[11px] text-slate-500">
                  {formatDate(imagePost.postedAt) || "Instagram photo"}
                </span>
                <Outbound url={imagePost.url}>View photo post</Outbound>
              </figcaption>
            </figure>
          )}
          {!summary && !featured && profile.bio && (
            <p className="mt-3 whitespace-pre-line break-words text-[13px] leading-[1.65]">
              {profile.bio.length > 160
                ? profile.bio.slice(0, 157) + "…"
                : profile.bio}
            </p>
          )}
          {(posts.length > 1 || imageCount > 0) && (
            <p className="mt-2 text-[11px] text-slate-500">
              {[
                posts.length
                  ? `${posts.length} ${posts.length === 1 ? "post" : "posts"}`
                  : null,
                imageCount
                  ? `${imageCount} ${imageCount === 1 ? "photo" : "photos"}`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          {hasDetails && (
            <details className="group mt-3 border-t border-slate-200 pt-2">
              <summary className="cursor-pointer text-[11px] font-medium text-pink-800">
                More about this account
              </summary>
              <div className="mt-3 space-y-4">
                {(profile.followers !== null ||
                  profile.postsCount !== null) && (
                  <dl className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3">
                    {profile.followers !== null && (
                      <div>
                        <dt className="text-[11px] text-slate-500">
                          Followers
                        </dt>
                        <dd className="mt-0.5 text-sm font-semibold">
                          {count(profile.followers)}
                        </dd>
                      </div>
                    )}
                    {profile.postsCount !== null && (
                      <div>
                        <dt className="text-[11px] text-slate-500">
                          Account posts
                        </dt>
                        <dd className="mt-0.5 text-sm font-semibold">
                          {count(profile.postsCount)}
                        </dd>
                      </div>
                    )}
                  </dl>
                )}
                {profile.bio && (
                  <div>
                    <p className="mb-1 text-[11px] font-medium text-slate-500">
                      Profile bio
                    </p>
                    <p className="whitespace-pre-line break-words text-[13px] leading-[1.65]">
                      {profile.bio}
                    </p>
                  </div>
                )}
                {analyses.map((analysis, i) => (
                  <div key={analysis.text}>
                    <p className="mb-1 text-[11px] font-medium text-slate-500">
                      {analysis.date
                        ? `Saved analysis · ${analysis.dateLabel.toLowerCase()} ${formatDate(analysis.date)}`
                        : i === 0
                          ? "Saved summary · date not provided"
                          : "Additional saved analysis · date not provided"}
                    </p>
                    <p className="whitespace-pre-line break-words text-[13px] leading-[1.65]">
                      {analysis.text}
                    </p>
                  </div>
                ))}
                {details.length > 0 && (
                  <ul className="list-disc space-y-1 pl-4 text-[13px] leading-[1.65]">
                    {details.map((detail) => (
                      <li key={detail}>{detail}</li>
                    ))}
                  </ul>
                )}
                {posts.map((post) => (
                  <div
                    key={post.url}
                    className="border-t border-slate-100 pt-3"
                  >
                    <Post post={post} />
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      )}
    </article>
  );
}
