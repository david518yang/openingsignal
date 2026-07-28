/**
 * Entry point for `node --import ./test/register.mjs --test`.
 * Registers the `@/*` path alias resolver used by the unit tests.
 */

import { register } from "node:module";

register("./alias-resolver.mjs", import.meta.url);
