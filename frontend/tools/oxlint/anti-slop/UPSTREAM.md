# Upstream provenance

- Source repository: https://github.com/dmmulroy/anti-slop
- Source commit: `63dbb09f73438e550a6991dc6d778f979ffbf183` (upstream `HEAD` on 2026-11-30, committed 2026-11-20)
- Source path: `skills/install-anti-slop/assets/anti-slop/`
- Installed with: `install-anti-slop` skill, `scripts/install.mjs`, on 2026-11-30
- Installed path: `frontend/tools/oxlint/anti-slop/` (generic plugin `index.ts`; `effect/` copied but not registered)
- Verification: `diff -r` of this directory against the source path at that commit showed no differences at install time.
- Nested provenance: `vendor/eslint-stylistic/UPSTREAM.md` and `LICENSE` are kept as shipped.

## Local deviations

- None inside this directory.
- `frontend/tools/oxlint/package.json` (outside the vendored copy) sets `"type": "module"` so Node loads the TypeScript plugin as ESM without a warning.
- The Effect plugin is not enabled: `effect` is not a direct dependency of `frontend/package.json`.
