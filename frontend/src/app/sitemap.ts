import type { MetadataRoute } from "next";
import { coverageStatePaths } from "@/app/coverage/coverage-states";
import { absoluteUrl, PUBLIC_STATIC_PATHS } from "@/lib/site-metadata";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date();

  return [...PUBLIC_STATIC_PATHS, ...coverageStatePaths()].map((path) => ({
    url: absoluteUrl(path),
    lastModified,
  }));
}
