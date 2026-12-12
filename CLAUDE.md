# CLAUDE.md - permanent rules for this repo

- Read the repo (and `docs/internal/PLAN.md`) before editing. Never rewrite from scratch; continue existing work.
- Make the smallest safe change. Do not touch unrelated files.
- Never expose or commit secrets. Secrets live only in `.env` (gitignored). Never print them,
  log them, put them in URLs, caches, HTML or error responses.
- Run `npm run check` (format, lint, type-check, tests) after changes. Fix root causes; never
  weaken, skip or delete a test to make it pass.
- Update `README.md` / `TROUBLESHOOTING.md` when behavior changes.
- The user is not a developer: give exact manual steps (what, where, command, success looks
  like, what to send back) and PowerShell-first commands.
- Never claim something works without running the relevant check.
- Files contain Hebrew and symbols (UTF-8). Edit them with the editor tool or Node with an
  explicit `utf8` encoding, never by reading and rewriting them with PowerShell `Get-Content` /
  `Set-Content` (it garbles the text; `tests/encoding.test.ts` catches this).

- Skills in `.claude/skills/`: follow `model-routing` (Sonnet by default, Opus only for big plans,
  save tokens) and `repo-git-workflow` (safe pull/commit/push) on every task.

## Working rules

- One small task at a time. Do not add features that were not asked for; ask first.
- Finish a task, then end the conversation: update docs/internal/HANDOFF.md and suggest a fresh session.
- If the user says "ממשיכים עבודה" and `docs/internal/RESUME.md` exists: read it once, follow it, update HANDOFF.md, then delete it and this line.
- For any UI change, first describe the screen and the user's click path in plain words
  and wait for the user's OK before coding.
- Keep state in the branch and docs/internal/HANDOFF.md, not in the chat.
- Before any change, check it against `docs/internal/DECISIONS.md`. If it contradicts a decision, stop and ask
  the user. Every new decision gets a line there.
- Any change to what the product does must update `docs/SPEC.md` in the same change.

## Conventions

- TypeScript strict, ESM, Zod for external input, Vitest. No new dependencies without need.
- Deterministic code owns parsing, timestamps, IDs, cache and validation; the AI only translates text.
- All failures are `AppError` with a code from `src/errors.ts`.
- Logs use stage tags (`CONFIG`, `STREMIO`, `SOURCE`, `DOWNLOAD`, `PARSER`, `CACHE`, `CHUNK`,
  `API`, `VALIDATION`, `ASSEMBLY`, `DELIVERY`) and never contain dialogue by default.
- Every release: if the app's screens visibly change, update `README.md` and its screenshot in the
  same change; write GitHub release notes as a few plain, human bullets (not AI-sounding, not long).
