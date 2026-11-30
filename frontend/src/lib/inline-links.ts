/**
 * Parsing for the one piece of markdown a lead brief is allowed to carry.
 *
 * The card renders `[anchor](https://…)` as a link and everything else as
 * plain text. That is a deliberately tight allowlist — it keeps the surface
 * area small and avoids pulling in a markdown dependency.
 *
 * It also had a hole. A brief that pasted a URL without the markdown wrapper
 * rendered it as a literal string in the middle of a sentence, so the reader
 * saw a URL they could not click. The One Nine Bar And Lounge shipped
 * "Web research surfaced https://www.oneninebar.com but …" to customers that
 * way, and twelve other display-eligible leads carried the same shape.
 *
 * The backend now rescues bare URLs before they are stored
 * (`scripts/lib/analysis_quality.autolink_bare_urls`). This is the second
 * line: briefs are written by several paths and edited by hand, so the card
 * links a bare URL rather than trusting that one never arrives. The visible
 * text of a rescued URL is left exactly as written — only the href is added —
 * so the card never hides anything the writer put there.
 */

/** A markdown inline link: `[anchor](https://…)`. */
export const INLINE_LINK_RE = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;

/** A URL with no markdown wrapper. */
const BARE_URL_SOURCE = "https?:\\/\\/[^\\s)\\]]+";

/**
 * Both shapes in one pass, so a brief mixing cited and uncited URLs keeps them
 * in document order. Group 1/2 are the markdown anchor and href; group 3 is a
 * bare URL.
 */
const LINK_OR_BARE_URL_RE = new RegExp(
  `${INLINE_LINK_RE.source}|(${BARE_URL_SOURCE})`,
  "g"
);

export type InlinePart = string | { anchor: string; href: string };

/**
 * Trailing sentence punctuation belongs to the prose, not the link target:
 * "…at https://example.com/menu, updated weekly" must not link the comma.
 */
export function splitTrailingPunctuation(url: string): [string, string] {
  const match = /[.,;:!?]+$/.exec(url);

  if (!match) return [url, ""];

  return [url.slice(0, match.index), match[0]];
}

/** True when a string is a usable link target and not a bare scheme. */
function isLinkable(href: string): boolean {
  return /^https?:\/\/.+/.test(href);
}

/**
 * Split brief text into renderable parts. Strings render as text; objects
 * render as anchors. Adjacent plain strings are not merged — the caller keys
 * them by index, and merging would gain nothing.
 */
export function parseInlineLinks(text: string): InlinePart[] {
  if (!text) return [];
  const parts: InlinePart[] = [];
  let cursor = 0;
  // Fresh instance: the shared literal is /g and exec() is stateful.
  const regex = new RegExp(LINK_OR_BARE_URL_RE.source, LINK_OR_BARE_URL_RE.flags);
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const start = match.index ?? 0;

    if (start > cursor) parts.push(text.slice(cursor, start));

    if (match[1] !== undefined && match[2] !== undefined) {
      parts.push({ anchor: match[1], href: match[2] });
    } else {
      const [href, trailing] = splitTrailingPunctuation(match[3]);
      // A scheme with no host left after trimming is not a link. Prod carries
      // at least one brief with the broken shape "[source](https://)".
      parts.push(isLinkable(href) ? { anchor: href, href } : href);

      if (trailing) parts.push(trailing);
    }

    cursor = start + match[0].length;
  }

  if (cursor < text.length) parts.push(text.slice(cursor));

  return parts;
}
