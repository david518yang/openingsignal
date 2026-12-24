import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { findTestFiles, needsOwnProcess } from "../scripts/run-unit-tests.mjs";

test("a file that changes process-wide state gets its own process", () => {
  for (const line of [
    'mock.module("next/headers", {})',
    't.mock.method(console, "error")',
    'process.env.STRIPE_KEY = "x"',
    "globalThis.fetch = fake",
    "console.error = () => {}",
    'Object.defineProperty(navigator, "language", {})',
    "Date.now = () => 0",
  ]) {
    assert.equal(needsOwnProcess(line), true, line);
  }
});

test("a plain test file can share a process", () => {
  assert.equal(needsOwnProcess('assert.equal(formatDay("2026-12-24"), "Dec 24")'), false);
  assert.equal(needsOwnProcess("if (Date.now() === start) return"), false);
});

test("every test file is found, on any folder depth", () => {
  const files = findTestFiles();

  assert.ok(files.includes(path.join("test", "run-unit-tests.test.mjs")));
  assert.ok(files.some((file) => file.startsWith(path.join("src", "lib") + path.sep)));
  assert.ok(files.every((file) => existsSync(file)));
  assert.equal(new Set(files).size, files.length);
});
