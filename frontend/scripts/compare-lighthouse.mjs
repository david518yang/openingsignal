import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const AUDIT_METRICS = {
  fcpMs: "first-contentful-paint",
  lcpMs: "largest-contentful-paint",
  tbtMs: "total-blocking-time",
  cls: "cumulative-layout-shift",
  speedIndexMs: "speed-index",
  totalBytes: "total-byte-weight",
  mainThreadWorkMs: "mainthread-work-breakdown",
};

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireRecord(value, label) {
  if (!isRecord(value)) {
    throw new TypeError(`${label} must be an object`);
  }

  return value;
}

function requireFiniteNumber(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number`);
  }

  return value;
}

function requireScore(value, label) {
  const score = requireFiniteNumber(value, label);

  if (score < 0 || score > 1) {
    throw new RangeError(`${label} must be between 0 and 1`);
  }

  return score;
}

function requireNonNegative(value, label) {
  const metric = requireFiniteNumber(value, label);

  if (metric < 0) {
    throw new RangeError(`${label} must be non-negative`);
  }

  return metric;
}

function round(value) {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

function readAuditMetric(audits, auditId, reportPath) {
  const audit = requireRecord(
    audits[auditId],
    `${reportPath}.audits.${auditId}`,
  );

  return requireNonNegative(
    audit.numericValue,
    `${reportPath}.audits.${auditId}.numericValue`,
  );
}

function parseLighthouseMetrics(value, reportPath) {
  const report = requireRecord(value, reportPath);
  const categories = requireRecord(report.categories, `${reportPath}.categories`);

  const performance = requireRecord(
    categories.performance,
    `${reportPath}.categories.performance`,
  );

  const accessibility = requireRecord(
    categories.accessibility,
    `${reportPath}.categories.accessibility`,
  );

  const audits = requireRecord(report.audits, `${reportPath}.audits`);

  return {
    performance: round(
      requireScore(
        performance.score,
        `${reportPath}.categories.performance.score`,
      ) * 100,
    ),
    accessibility: round(
      requireScore(
        accessibility.score,
        `${reportPath}.categories.accessibility.score`,
      ) * 100,
    ),
    fcpMs: round(readAuditMetric(audits, AUDIT_METRICS.fcpMs, reportPath)),
    lcpMs: round(readAuditMetric(audits, AUDIT_METRICS.lcpMs, reportPath)),
    tbtMs: round(readAuditMetric(audits, AUDIT_METRICS.tbtMs, reportPath)),
    cls: round(readAuditMetric(audits, AUDIT_METRICS.cls, reportPath)),
    speedIndexMs: round(
      readAuditMetric(audits, AUDIT_METRICS.speedIndexMs, reportPath),
    ),
    totalBytes: round(
      readAuditMetric(audits, AUDIT_METRICS.totalBytes, reportPath),
    ),
    mainThreadWorkMs: round(
      readAuditMetric(audits, AUDIT_METRICS.mainThreadWorkMs, reportPath),
    ),
  };
}

async function loadLighthouseRun(reportPath) {
  const absolutePath = resolve(reportPath);
  let source;

  try {
    source = await readFile(absolutePath, "utf8");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Unable to read ${absolutePath}: ${message}`);
  }

  let value;

  try {
    value = JSON.parse(source);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new SyntaxError(`Invalid JSON in ${absolutePath}: ${message}`);
  }

  return {
    path: absolutePath,
    metrics: parseLighthouseMetrics(value, absolutePath),
  };
}

function median(values) {
  const sorted = [...values].sort((left, right) => left - right);
  const midpoint = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 0
    ? round((sorted[midpoint - 1] + sorted[midpoint]) / 2)
    : sorted[midpoint];
}

function medianMetrics(runs) {
  const values = runs.map((run) => run.metrics);

  return {
    performance: median(values.map((metrics) => metrics.performance)),
    accessibility: median(values.map((metrics) => metrics.accessibility)),
    fcpMs: median(values.map((metrics) => metrics.fcpMs)),
    lcpMs: median(values.map((metrics) => metrics.lcpMs)),
    tbtMs: median(values.map((metrics) => metrics.tbtMs)),
    cls: median(values.map((metrics) => metrics.cls)),
    speedIndexMs: median(values.map((metrics) => metrics.speedIndexMs)),
    totalBytes: median(values.map((metrics) => metrics.totalBytes)),
    mainThreadWorkMs: median(
      values.map((metrics) => metrics.mainThreadWorkMs),
    ),
  };
}

function deltaMetrics(candidate, baseline) {
  return {
    performance: round(candidate.performance - baseline.performance),
    accessibility: round(candidate.accessibility - baseline.accessibility),
    fcpMs: round(candidate.fcpMs - baseline.fcpMs),
    lcpMs: round(candidate.lcpMs - baseline.lcpMs),
    tbtMs: round(candidate.tbtMs - baseline.tbtMs),
    cls: round(candidate.cls - baseline.cls),
    speedIndexMs: round(candidate.speedIndexMs - baseline.speedIndexMs),
    totalBytes: round(candidate.totalBytes - baseline.totalBytes),
    mainThreadWorkMs: round(
      candidate.mainThreadWorkMs - baseline.mainThreadWorkMs,
    ),
  };
}

function parseReportPaths(value, optionName) {
  const paths = value.split(",").map((reportPath) => reportPath.trim());

  if (paths.length === 0 || paths.some((reportPath) => reportPath.length === 0)) {
    throw new Error(`${optionName} requires comma-separated JSON report paths`);
  }

  return paths;
}

function parseArguments(argv) {
  const options = new Map();

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    const separatorIndex = argument.indexOf("=");

    const optionName =
      separatorIndex === -1 ? argument : argument.slice(0, separatorIndex);

    if (optionName !== "--baseline" && optionName !== "--candidate") {
      throw new Error(`Unknown option: ${optionName}`);
    }

    if (options.has(optionName)) {
      throw new Error(`Duplicate option: ${optionName}`);
    }

    const inlineValue =
      separatorIndex === -1 ? undefined : argument.slice(separatorIndex + 1);

    const value = inlineValue ?? argv[index + 1];

    if (!value || value.startsWith("--")) {
      throw new Error(`${optionName} requires a value`);
    }

    if (inlineValue === undefined) {
      index += 1;
    }

    options.set(optionName, value);
  }

  const baseline = options.get("--baseline");
  const candidate = options.get("--candidate");

  if (!baseline || !candidate) {
    throw new Error(
      "Usage: npm run compare:lighthouse -- --baseline report1.json,report2.json --candidate report1.json,report2.json",
    );
  }

  return {
    baseline: parseReportPaths(baseline, "--baseline"),
    candidate: parseReportPaths(candidate, "--candidate"),
  };
}

try {
  const reportPaths = parseArguments(process.argv.slice(2));
  const baselineRuns = [];
  const candidateRuns = [];

  for (const reportPath of reportPaths.baseline) {
    baselineRuns.push(await loadLighthouseRun(reportPath));
  }

  for (const reportPath of reportPaths.candidate) {
    candidateRuns.push(await loadLighthouseRun(reportPath));
  }

  const baselineMedian = medianMetrics(baselineRuns);
  const candidateMedian = medianMetrics(candidateRuns);

  process.stdout.write(
    `${JSON.stringify(
      {
        baseline: {
          runs: baselineRuns,
          median: baselineMedian,
        },
        candidate: {
          runs: candidateRuns,
          median: candidateMedian,
        },
        delta: {
          median: deltaMetrics(candidateMedian, baselineMedian),
        },
      },
      null,
      2,
    )}\n`,
  );
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}
