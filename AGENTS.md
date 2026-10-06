# Agent guidance

## Checks before push and merge

- Run `scripts/verify` from the repo root before every push. It must exit 0.
- A PR needs three green checks before merge: `verify/vps`, `Vercel`, and `e2e/vps`.
- Never merge a PR with a red or missing check. Pending is not green.
- The VPS verifier posts the failure log tail as a PR comment. Fix the cause and push again.
- `scripts/e2e` is the read-only smoke the VPS runs against the Vercel preview (`E2E_BASE_URL`).
