import { notFound } from "next/navigation";

/**
 * Dev-only. The fixtures hold real leads, so they must never reach a
 * production build: a client chunk is public even when its page answers 404.
 * The import sits inside the NODE_ENV branch, which the production build
 * removes together with everything it imports. Do not move it to the top.
 */
export default async function DetailPanelPreviewPage() {
  if (process.env.NODE_ENV !== "production") {
    const { default: DetailPanelPreview } = await import("./DetailPanelPreview");

    return <DetailPanelPreview />;
  }

  notFound();
}
