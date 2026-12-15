import assert from "node:assert/strict";
import { test } from "node:test";
import { stripeReturnOrigin } from "@/lib/stripe-return-origin";

const PREVIEW = "https://openingsignal-git-x-davids-projects.vercel.app";

test("a Vercel preview returns to its own host", () => {
  assert.equal(
    stripeReturnOrigin({
      appUrl: "https://www.openingsignal.com",
      vercelEnv: "preview",
      requestOrigin: PREVIEW,
    }),
    PREVIEW,
  );
});

test("production returns to the public app URL", () => {
  assert.equal(
    stripeReturnOrigin({
      appUrl: " https://www.openingsignal.com ",
      vercelEnv: "production",
      requestOrigin: "https://openingsignal.vercel.app",
    }),
    "https://www.openingsignal.com",
  );
});

test("no app URL falls back to the request origin", () => {
  assert.equal(
    stripeReturnOrigin({ appUrl: undefined, vercelEnv: undefined, requestOrigin: PREVIEW }),
    PREVIEW,
  );
});
