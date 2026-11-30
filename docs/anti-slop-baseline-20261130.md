# Anti-slop Oxlint baseline (2026-11-30)

First run of `oxlint@1.96.0` with the vendored `dmmulroy/anti-slop` plugin
(`frontend/tools/oxlint/anti-slop`, upstream `63dbb09f`) on `origin/main` at
`d9c4df9c`, before any fixes. Every anti-slop rule was at `error`.

Command, from `frontend/`:

```sh
npx oxlint -c .oxlintrc.json --format json
```

"tests" means `*.test.*`, `*.guard.*`, and `test/**`. "scripts/other" means
files outside `src/` (mostly `scripts/`).

| Rule | Severity | Total | src | tests | scripts/other | Files |
|---|---|---:|---:|---:|---:|---:|
| `anti-slop(require-readable-spacing)` | error | 8787 | 6575 | 1322 | 890 | 521 |
| `anti-slop(no-runtime-typeof)` | error | 872 | 812 | 3 | 57 | 168 |
| `anti-slop(require-safety-comment-for-type-assertion)` | error | 819 | 550 | 257 | 12 | 174 |
| `anti-slop(no-unknown-parameters)` | error | 471 | 428 | 42 | 1 | 125 |
| `anti-slop(no-unsafe-dictionary-type)` | error | 467 | 391 | 71 | 5 | 125 |
| `anti-slop(no-known-value-widening)` | error | 179 | 167 | 12 | 0 | 78 |
| `anti-slop(no-conditional-empty-object-spread)` | error | 108 | 91 | 3 | 14 | 37 |
| `anti-slop(no-chained-type-assertions)` | error | 62 | 19 | 39 | 4 | 30 |
| `anti-slop(no-array-filter-map)` | error | 47 | 42 | 2 | 3 | 29 |
| `eslint(no-unused-vars)` | warning | 36 | 28 | 0 | 8 | 18 |
| `anti-slop(no-unknown-returns)` | error | 33 | 16 | 17 | 0 | 20 |
| `anti-slop(no-shape-in-symbol-names)` | error | 18 | 11 | 5 | 2 | 6 |
| `eslint(no-useless-escape)` | warning | 7 | 7 | 0 | 0 | 4 |
| `anti-slop(no-object-parameters)` | error | 4 | 3 | 1 | 0 | 4 |
| `unicorn(no-useless-fallback-in-spread)` | warning | 4 | 3 | 0 | 1 | 4 |
| `unicorn(no-thenable)` | warning | 3 | 0 | 2 | 1 | 3 |
| `unicorn(prefer-string-starts-ends-with)` | warning | 3 | 3 | 0 | 0 | 2 |
| `eslint(no-unsafe-optional-chaining)` | warning | 3 | 0 | 3 | 0 | 2 |
| `unicorn(no-new-array)` | warning | 2 | 1 | 0 | 1 | 2 |
| `unicorn(no-useless-spread)` | warning | 2 | 2 | 0 | 0 | 2 |
| `oxc(no-accumulating-spread)` | error | 1 | 1 | 0 | 0 | 1 |
| **All** | | **11928** | | | | |

Semantic anti-slop violations (everything except `require-readable-spacing`):
3,081. The `eslint`, `unicorn`, and `oxc` rows other than
`oxc/no-accumulating-spread` are Oxlint's default correctness rules at `warn`.
