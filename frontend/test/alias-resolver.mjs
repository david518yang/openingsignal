/**
 * Module resolve hook that teaches `node --test` the same `@/*` -> `src/*`
 * alias that tsconfig and Next already use, so unit tests can import app
 * modules with the repo's idiomatic specifier instead of relative paths.
 */

import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const SRC_DIR = path.resolve(import.meta.dirname, "..", "src");
const CANDIDATE_SUFFIXES = ["", ".ts", ".tsx", ".mjs", ".js", "/index.ts", "/index.tsx"];

export async function resolve(specifier, context, nextResolve) {
  if (!specifier.startsWith("@/")) {
    return nextResolve(specifier, context);
  }

  const base = path.join(SRC_DIR, specifier.slice(2));

  for (const suffix of CANDIDATE_SUFFIXES) {
    const candidate = `${base}${suffix}`;

    if (existsSync(candidate)) {
      return nextResolve(pathToFileURL(candidate).href, context);
    }
  }

  throw new Error(`Cannot resolve aliased specifier "${specifier}" under ${SRC_DIR}`);
}
