/**
 * `npm test`: run every unit test file, most of them in one shared process.
 *
 * `node --test` starts one process per file, and each one loads tsx, React and the app again. That took
 * 74 s of CPU for 1,971 tests on 2026-12-24; this takes about 22 s. A file that changes process-wide state
 * (mocks, env, globals, timers) keeps its own process.
 *
 * If the shared process fails, its files run again one process each, and that result counts. So a test that
 * only fails because of another file never blocks a push.
 *
 * Usage: node scripts/run-unit-tests.mjs [file ...]   (named files run one process each)
 */
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const CHANGES_PROCESS_STATE =
  /\bmock\.|\bprocess\.(?:env|exit|chdir|on|argv|cwd *=)|\bglobalThis\b|\bglobal\.|\bwindow\.\w+ *=(?!=)|\bconsole\.\w+ *=(?!=)|\.prototype\.\w+ *=(?!=)|\bdefineProperty\(|\b(?:Date|Math)\.\w+ *=(?!=)|\buseFakeTimers\b|\bregister\(/;

export function needsOwnProcess(source) {
  return CHANGES_PROCESS_STATE.test(source);
}

export function findTestFiles(root = ROOT) {
  const list = (dir, pattern) =>
    readdirSync(path.join(root, dir), { recursive: true })
      .map((file) => path.join(dir, file))
      .filter((file) => pattern.test(file));

  return [...list("src", /\.test\.ts$/), ...list("test", /\.test\.(?:tsx|mjs)$/)].sort();
}

function run(files, { shared }) {
  if (files.length === 0) return true;

  const args = [
    ...(shared ? ["--experimental-test-isolation=none"] : []),
    "--experimental-test-module-mocks",
    "--import",
    "tsx",
    "--import",
    "./test/register.mjs",
    "--test",
    "--test-reporter=spec",
    ...files,
  ];

  console.log(`\n${files.length} test files, ${shared ? "one shared process" : "one process each"}`);

  const { status } = spawnSync(process.execPath, args, {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, TSX_TSCONFIG_PATH: "test/tsconfig.evidence.json" },
  });

  return status === 0;
}

function main(named) {
  if (named.length > 0) return run(named, { shared: false });

  const files = findTestFiles();
  const own = files.filter((file) => needsOwnProcess(readFileSync(path.join(ROOT, file), "utf8")));
  const shareable = files.filter((file) => !own.includes(file));

  const ownPassed = run(own, { shared: false });

  if (run(shareable, { shared: true })) return ownPassed;

  console.log("\nThe shared process failed. Running its files again, one process each; that result counts.");

  return run(shareable, { shared: false }) && ownPassed;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2)) ? 0 : 1;
}
