import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * `retail_photos_prod.public_url` is usually a link to another site's image
 * (press, store website, Instagram CDN). The CSP `img-src` list blocks those
 * hosts, so the browser loads them from `/api/retail-photos/<photo id>`.
 * Photos on our own media host load directly, as food photos do.
 */
const MEDIA_HOST = "media.openingsignal.com";
const UUID_RE = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// No SVG: it can carry script.
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]);
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 3;

/** An https URL on a public-looking hostname, or null. Upgrades http. */
function publicImageUrl(value: string | null | undefined, base?: URL): URL | null {
  if (!value) return null;

  try {
    const url = new URL(value, base);

    if (url.protocol === "http:") url.protocol = "https:";

    const host = url.hostname.toLowerCase();
    const isIpLiteral = host.startsWith("[") || /^[\d.]+$/.test(host);
    const isInternalName = !host.includes(".") || /\.(?:local|localhost|internal|lan|arpa)\.?$/.test(host);

    if (url.protocol !== "https:" || url.port || url.username || url.password || isIpLiteral || isInternalName) {
      return null;
    }

    return url;
  } catch {
    return null;
  }
}

/** The URL the browser should load for a retail photo row. */
export function retailPhotoDisplayUrl(photo: { id?: string; public_url?: string | null }): string | null {
  const url = publicImageUrl(photo.public_url);

  if (!url || !photo.id) return null;

  return url.hostname === MEDIA_HOST ? url.href : `/api/retail-photos/${photo.id}`;
}

async function fetchImage(start: URL, fetcher: typeof fetch): Promise<Response | null> {
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  let url = start;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const response = await fetcher(url, {
      redirect: "manual",
      signal,
      cache: "no-store",
      headers: { accept: "image/avif,image/webp,image/png,image/jpeg,*/*;q=0.5", "user-agent": "Mozilla/5.0" },
    });

    if (response.status < 300 || response.status >= 400) return response;

    await response.body?.cancel();
    const next = publicImageUrl(response.headers.get("location"), url);

    if (!next) return null;
    url = next;
  }

  return null;
}

/** Stops the copy when the upstream sends more than the cap. */
function capBytes(body: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  let total = 0;

  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        total += chunk.byteLength;

        if (total > MAX_IMAGE_BYTES) controller.error(new Error("Image too large"));
        else controller.enqueue(chunk);
      },
    })
  );
}

function noPhoto(status: number): Response {
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Serves one stored retail photo. The caller names a photo id, never a URL,
 * so this cannot fetch anything the pipeline did not write and accept.
 */
export async function serveRetailPhoto(
  id: string,
  options: { getSupabase: () => SupabaseClient; fetcher?: typeof fetch }
): Promise<Response> {
  if (!UUID_RE.test(id)) return noPhoto(404);

  const { data, error } = await options
    .getSupabase()
    .from("retail_photos_prod")
    .select("public_url")
    .eq("id", id)
    .neq("is_useful", false)
    .maybeSingle<{ public_url: string | null }>();

  if (error) return noPhoto(502);

  const url = publicImageUrl(data?.public_url);

  if (!url) return noPhoto(404);

  try {
    const upstream = await fetchImage(url, options.fetcher ?? fetch);
    const type = upstream?.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
    const tooLarge = Number(upstream?.headers.get("content-length") ?? 0) > MAX_IMAGE_BYTES;

    if (!upstream?.ok || !upstream.body || !IMAGE_TYPES.has(type) || tooLarge) {
      await upstream?.body?.cancel();

      return noPhoto(502);
    }

    return new Response(capBytes(upstream.body), {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=86400, s-maxage=604800",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return noPhoto(502);
  }
}
