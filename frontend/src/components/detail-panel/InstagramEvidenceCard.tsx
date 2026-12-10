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

const CAPTION_CLAMP_CHARS = 280;

/** A post caption: the first lines, with a toggle for the rest. */
function Caption({ text, quoted }: { text: string; quoted: boolean }) {
  const [open, setOpen] = useState(false);
  const long = text.length > CAPTION_CLAMP_CHARS || text.split("\n").length > 4;

  return (
    <div className={quoted ? "mt-3 border-l-2 border-pink-100 pl-3" : "mt-3"}>
      <p
        className={`whitespace-pre-line break-words text-[13px] leading-[1.65] text-slate-700${long && !open ? " line-clamp-4" : ""}`}
      >
        {text}
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="mt-1 text-xs font-medium text-pink-700 hover:underline"
        >
          {open ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}

/** Who posted it and when. The header icon and the image link the post. */
function PostMeta({
  post,
  cardHandle,
  mention,
}: {
  post: InstagramPost;
  cardHandle: string | null;
  mention: boolean;
}) {
  const otherAuthor = post.author && post.author !== cardHandle ? post.author : null;

  if (!otherAuthor && !post.postedAt && !(post.ownPost && !mention)) return null;

  return (
    <p className="mt-2 text-[11px] text-slate-500">
      {otherAuthor ? (
        <>
          Mentioned by{" "}
          <a
            href={`https://www.instagram.com/${otherAuthor}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            @{otherAuthor}
          </a>
          {post.postedAt && " · "}
        </>
      ) : (
        post.ownPost && !mention && `Venue's own post${post.postedAt ? " · " : ""}`
      )}
      {post.postedAt && (
        <>
          Posted <time dateTime={post.postedAt}>{formatDate(post.postedAt)}</time>
        </>
      )}
    </p>
  );
}

export function InstagramEvidenceCard({
  evidence,
  mention = false,
  unverified = false,
}: {
  evidence: InstagramEvidence;
  /** Another account posted about the lead; it is not the lead's own. */
  mention?: boolean;
  /**
   * Neither the lead's own handle nor an account the verifier attached with a
   * street/zip/official-link match: shown, but never as the lead's account.
   */
  unverified?: boolean;
}) {
  const { handle, profile, posts, analyses } = evidence;
  const featured = posts[0];
  const summary = analyses[0]?.text;
  const featuredText = featured?.summary || featured?.caption;
  const body = summary || featuredText || profile.bio;

  const caption = featured?.caption || null;
  const bodyIsCaption = Boolean(caption && body === caption);

  // The featured caption shows on the card itself, so the details skip it.
  const additionalText = Array.from(new Set([
    ...analyses.map((item) => item.text), ...evidence.details,
    featured?.summary, profile.bio,
  ].filter((text): text is string => Boolean(text) && text !== body && text !== caption)));

  const imagePost = featured?.images.length
    ? featured
    : null;

  // The handle links the account; the icon opens the featured post.
  const profileUrl = handle ? evidence.profileUrl : null;
  // Another account posted about the lead. Say so, so it is not read as the
  // restaurant's own account.
  const mentionedBy = (mention || evidence.relationship === "community") && handle;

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
            {mentionedBy && <span className="font-normal text-white/90">Mentioned by </span>}
            {profileUrl ? (
              <a
                href={profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open @${handle} on Instagram`}
                className="hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                @{handle}
              </a>
            ) : handle ? `@${handle}` : "Instagram"}
          </p>
        </div>
        {unverified && !mentionedBy && (
          <span
            className="shrink-0 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-amber-800"
          >
            Unverified
          </span>
        )}
        {featured && (
          <a
            href={featured.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open Instagram post"
            className="shrink-0 rounded-full bg-black/15 p-2 text-white transition-colors hover:bg-black/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <ExternalLink aria-hidden className="h-3.5 w-3.5" />
          </a>
        )}
      </header>
      {(body || featured) && (
        <div className="px-4 pb-4 pt-1">
          {body && !bodyIsCaption && (
            <p className="mt-3 whitespace-pre-line break-words text-[13px] leading-[1.65] text-slate-700">
              {body}
            </p>
          )}
          {caption && <Caption text={caption} quoted={!bodyIsCaption && Boolean(body)} />}
          {imagePost && (
            <figure className="mt-3">
              <Thumbnail images={imagePost.images} postUrl={imagePost.url} />
            </figure>
          )}
          {featured && <PostMeta post={featured} cardHandle={handle} mention={Boolean(mentionedBy)} />}
        </div>
      )}
      {(posts.length > 1 || additionalText.length > 0) && (
        <details className="border-t border-pink-100 px-4 py-3">
          <summary className="cursor-pointer text-xs font-medium text-slate-600">More posts & details</summary>
          <div className="mt-3 space-y-3 text-xs leading-relaxed text-slate-700">
            {additionalText.map((text, index) => <p key={index}>{text}</p>)}
            {posts.slice(1).map((post) => (
              <div key={post.url} className="space-y-2 border-t border-slate-100 pt-3">
                <a href={post.url} target="_blank" rel="noopener noreferrer" className="font-medium text-pink-700 hover:underline">
                  {post.postedAt ? `Posted ${formatDate(post.postedAt)}` : "Instagram post"}
                </a>
                {post.summary && <p>{post.summary}</p>}
                {post.caption && post.caption !== post.summary && <p>{post.caption}</p>}
                {post.images.length > 0 && <Thumbnail images={post.images} postUrl={post.url} />}
              </div>
            ))}
          </div>
        </details>
      )}
    </article>
  );
}
