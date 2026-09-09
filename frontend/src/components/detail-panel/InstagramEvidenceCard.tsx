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
function Thumbnail({
  images,
  inline = false,
}: {
  images: InstagramImage[];
  inline?: boolean;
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
      href={image.url}
      target="_blank"
      rel="noopener noreferrer"
      className={inline ? "shrink-0" : "float-right mb-2 ml-3"}
    >
      <img
        src={image.url}
        alt={image.alt}
        loading="lazy"
        onError={() => setFailed((v) => [...v, image.url])}
        className="h-20 w-20 rounded-lg object-cover"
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
      {featured && post.images.length > 0 && <Thumbnail images={post.images} />}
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
        <p className="whitespace-pre-line break-words text-[13px] leading-5 text-slate-700">
          {featured && body.length > 240 ? body.slice(0, 237) + "…" : body}
        </p>
      )}
      {!featured &&
        post.caption &&
        post.caption !== post.summary &&
        post.summary && (
          <p className="mt-2 whitespace-pre-line break-words text-xs leading-5 text-slate-500">
            {post.caption}
          </p>
        )}
      {!featured && post.images.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-2">
          {post.images.map((img) => (
            <Thumbnail key={img.url} images={[img]} inline />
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
  const { handle, profile, posts, analyses, details, capabilities } = evidence;
  const featured = posts[0];
  const summary = analyses[0]?.text;
  const imagePost = posts.find(
    (p) => p !== featured && p.images.some((i) => i.saved),
  );
  const featuredText = featured?.summary || featured?.caption;
  const state = capabilities.analysis
    ? "Analysis available"
    : capabilities.posts
      ? "Post evidence saved"
      : capabilities.profile
        ? "Profile collected"
        : featured
          ? "Post detected"
          : "Handle detected";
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
    <article className="min-w-0 text-slate-800" aria-label="Instagram evidence">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Instagram aria-hidden className="h-4 w-4 shrink-0 text-pink-700" />
          <div className="min-w-0">
            <p className="break-words text-[13px] font-semibold">
              {handle ? `@${handle}` : "Instagram post"}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">{state}</p>
          </div>
        </div>
        {evidence.profileUrl && (
          <Outbound url={evidence.profileUrl}>Profile</Outbound>
        )}
      </div>
      {summary && summary !== featuredText && (
        <p className="mt-3 whitespace-pre-line break-words text-[13px] leading-5">
          {summary.length > 240 ? summary.slice(0, 237) + "…" : summary}
        </p>
      )}
      {featured && (
        <div className="mt-3">
          <Post post={featured} featured />
        </div>
      )}
      {imagePost && (
        <div className="mt-3 flex items-center gap-3 rounded-lg bg-slate-50 p-2">
          <Thumbnail images={imagePost.images} inline />
          <div className="min-w-0">
            <p className="text-xs font-medium">Saved post images</p>
            <p className="my-1 text-[11px] text-slate-500">
              {formatDate(imagePost.postedAt) || "Post date not provided"}
            </p>
            <Outbound url={imagePost.url}>View source post</Outbound>
          </div>
        </div>
      )}
      {!summary && !featured && (
        <p className="mt-2 text-xs leading-5 text-slate-500">
          {capabilities.profile
            ? "Profile information saved; no post analysis saved yet."
            : "Account link found; profile and posts have not been analyzed."}
        </p>
      )}
      {(posts.length > 1 || imageCount > 0) && (
        <p className="mt-2 text-[11px] text-slate-500">
          {[
            posts.length
              ? `${posts.length} saved post ${posts.length === 1 ? "reference" : "references"}`
              : null,
            imageCount
              ? `${imageCount} saved ${imageCount === 1 ? "image" : "images"}`
              : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      {hasDetails && (
        <details className="group mt-3 border-t border-slate-200 pt-2">
          <summary className="cursor-pointer text-[11px] font-medium text-pink-800">
            Profile, analysis &amp; post details
          </summary>
          <div className="mt-3 space-y-4">
            {(profile.followers !== null || profile.postsCount !== null) && (
              <dl className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3">
                {profile.followers !== null && (
                  <div>
                    <dt className="text-[11px] text-slate-500">Followers</dt>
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
                <p className="whitespace-pre-line break-words text-xs leading-5">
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
                <p className="whitespace-pre-line break-words text-xs leading-5">
                  {analysis.text}
                </p>
              </div>
            ))}
            {details.length > 0 && (
              <ul className="list-disc space-y-1 pl-4 text-xs leading-5">
                {details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
            )}
            {posts.map((post) => (
              <div key={post.url} className="border-t border-slate-100 pt-3">
                <Post post={post} />
              </div>
            ))}
          </div>
        </details>
      )}
    </article>
  );
}
