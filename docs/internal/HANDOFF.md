# HANDOFF - the shared desk (updated 2026-12-01, branch main)

Read `CLAUDE.md` and this file first. Update this file at the end of every task (short; delete what is done).
The user is not a developer: answer in Hebrew, give exact PowerShell steps.

## State

- 2026-12-12 COMMITTED locally (not pushed, not released; 4 Opus review passes done, release waits for the owner's OK after one more pass). Goes into 2.1.3: (1) mux track title is "TTT Sub". (2) "Next episode" setting (Ask me / Automatic / Off) + question in the main card + X and 5-minute auto-clear + new empty card; see DECISIONS 2026-12-12, `src/jobs/nextOffer.ts`, `src/web/ui/script/status.ts`. Check: 831 tests pass. 4th-pass fixes: card does not clear while busy; Cancel honoured while probing; MKV retry without source subtitles; an existing .srt is never replaced; "not now" remembered; unaired episode not offered; settings change closes the question; settings file never rewritten when unreadable; stale .ttt-sub-* files removed. Left: no log/notice when the MKV retry drops source subtitle tracks; double translation of a prefetched episode if Stremio's real request differs (wording softened); renderCard has no unit test. Review fixes done 2026-12-12 (cleared card never hides an error; cancelled next episode is not a failure; settings follow the server; MKV keeps the video's own subtitle tracks; MP4 converts all audio to AAC if any track is not phone-safe, tested on a real MKV with ASS + FLAC). Open: cost wording (owner thinks about it), endpoint `/api/resume` unused by the UI (ask before deleting; `/api/sync-stop` was deleted), picture subtitles (PGS) not tested. The installed build was seen in the browser only (empty card, settings); the offer card has not been seen with a real episode. README screenshot not refreshed yet.
- 2026-11-19 UNCOMMITTED, NOT released (user wants more updates first, e.g. the translation prompt, then one release 2.1.3): mux.ts now writes the video to a temp sibling and renames it over the target only on success (a failed save no longer deletes an existing file; tests added). HANDOFF/PLAN/DECISIONS moved to `docs/internal/` and the CI Node 24 fix are PUSHED (`1074cc0`, CI green). Still local: the mux fix (`src/video/mux.ts`, `tests/mux.test.ts`) and two translation fixes with tests (`src/subtitles/cast.ts`: no cast names from titles in sound notes or common words; `src/translation/glossary.ts`: drop names sharing one Hebrew spelling; check had 796 tests passing). A/B on 2 episodes: the owner saw errors in both versions. Proposed, NOT approved: a name list before translation, then an automatic name check, then a broken-line retry.
- 2026-12-01: the owner wants to start free code signing. SignPath Foundation terms (signpath.org/terms) read: MIT + public repo fit; still needed: "Code signing policy" + privacy text in README, release build in GitHub Actions, MFA, manual approval per release; publisher shows as "SignPath Foundation"; acceptance is discretionary and asks for verifiable reputation (repo has 2 stars). The apply form was not read.

- ONE folder `D:\TTT Sub`, branch `main`. v2.1.2 is the last PUBLISHED release (2026-11-19). Prompt version is v9. The older notes below are history. When the user asks for a release, publish it without asking again.
- Security check 2026-11-12: 0 open Dependabot alerts, 0 secret-scanning alerts, `npm audit --omit=dev` = 0 vulnerabilities (dev-only leftovers: `tmp` via stremio-addon-sdk, needs a breaking upgrade: leave them). No tracked `.env`/settings/data/logs; the only key-like strings in history are fake test keys. Secret scanning + push protection and Dependabot security updates are on; `main` has no force-push or deletion.
- GitHub releases: keep at most about the last 10 (delete older ones, never the latest); commits and pushes in any number are fine.
- Never push without the user's OK (a release request counts as OK). Commit by file names, no attribution lines.
- Helper (sub) sessions may be archived once their task is done and verified; the main chat is never archived. Use /clear after updating this file.

## Leftovers and open checks (2026-12-01)

- SubDL moved fully to API v2 (UNCOMMITTED, goes into 2.1.3; `src/sources/subdl/provider.ts`, `tests/subdl.test.ts`, docs; check: 802 tests). Run live with the owner's key: good and wrong key, search by IMDb, TMDB and title, listed-file and zip downloads parsed; the key was in no address and never sent to the download host. Fixed on the way: v2 ignores `season_number`/`episode_number` (use `season`/`episode`) and `hi=1` keeps only hearing-impaired results. Not run inside the installed app. Known limits: `.ass`-only results are skipped (common for anime, e.g. Overlord S1E3 gave nothing); a title search needs SubDL's title to contain the guessed title.
- `release-old`, `release-old2`, `release-old3`: the owner deletes them (do not touch). Old local installers in `release/` were deleted; only 2.1.2 is kept.
- Keep the worktree/branch `claude/research-prompt-d1d545` (unmerged: `docs/research/prompt-accuracy.md` + `scripts/prompt-eval/`). It is based on 2.0.1: compare before merging. Its result: do not change the prompt now; run this eval before any future prompt change.
- Code gap found: one Latin letter glued to a Hebrew word (a broken name ending in "z") is caught by no check in `src/subtitles/validate.ts` (15 and 8 such lines in the two A/B runs of one episode, none in the other). A repair-hint check is proposed, NOT approved.
- Name consistency inside one episode (checked in code 2026-12-01, owner says it matters): was not enforced (fixed, see below). Prompt rule 3 asks for identical spelling, but each chunk (default 80 lines) is a separate request and gets no spellings from the other chunks. The series glossary is learned only after an episode ends (needs 3+ lines and 80% agreement), so it helps later episodes only.
  - Experiment 2026-12-01 (scratch scripts, not in repo): one extra AI call before translating makes a "Name = Hebrew spelling" list, passed through the existing glossary option (prompt text unchanged). 4 English episodes (Office, Parks, Death Note, Spy x Family), 2 runs each way: mean name consistency 0.707 -> 0.770, names at 0.8+ 49/94 -> 65/94, stray-letter lines 2 -> 0, no failed runs. Better for 12 names, worse for 2 (of 47).
  - BUILT 2026-12-01 (owner: "כן, תבנה"), UNCOMMITTED, goes into 2.1.3: `src/translation/nameList.ts` + hook `withNameList` in `pipeline.ts`. Only when the file has 2+ parts and the target language has a checked alphabet; names from earlier episodes win; any failure just skips the list. Live check through the real pipeline (2 runs each): mean consistency Office 0.857->0.934, Parks 0.794->0.905, Death Note 0.513->0.554, Spy x Family 0.664->0.677 (old values = before; no failed runs, 0 stray-letter lines). Names stay transliterated in a spot check (Ryuk). 809 tests pass. Not checked: gender wording of the translation with the list (only a spot check).
- Gemini free tier (read in AI Studio, project STREMIO, 2026-12-01): gemini-3.5-flash-lite 15 requests/min, 250K tokens/min, 500 requests/day (resets 10:00 Israel time). Test scripts exceeded both (peak 24/min, 505/day), which caused the 429 failures. Judge for gender/number accuracy was stopped; one-time scheduled task `ttt-gender-check` reruns it 2026-12-02 10:30 and reports. Free-tier content may be used by Google to improve its products: one sentence added to README Privacy (owner OK, SignPath conditions ask to name third-party services, so it helps).
- README Privacy text does not mention SubDL, Jimaku, the title lookups (Kitsu, Cinemeta) or the GitHub update/news downloads. Change proposed, NOT approved. Its "keys are never put in URLs" line is true for SubDL since the v2 move.
- Still open from older notes: split the page script so one failing part cannot kill the others (not built); check that "Check for updates" in an older installed version offers the new one.

## 2026-11-19: v2.1.2 committed + published (user asked; check 792 tests, 0 alerts, installed OK). Old notes below.

## 2026-11-18 (v2.1.2, built locally)

- Added (not rebuilt into an installer, not committed): "הראה לי מה חדש" tour in the news bell (`src/web/ui/script/news.ts`, `src/web/newsTargets.ts`, `show` key in `whatsNew.ts`); 2.1.2 notes trimmed to 4 cards. Fixed a page-script crash on `d-src` (needs 2+ keyed sources) that killed the bell. Checked in a browser on a dev server (port 7100).- Added: local self-test row "תוסף TTT Sub" (`POST /api/test/selftest`), neutral Stremio wait state, per-problem banner lines with X. Tests green; checked in a browser. NOT yet rebuilt into an installer, not committed.

- NEXT TASK (user asked 2026-11-18): continue the translation-quality research (second-episode gender/cast problems). Open proposals, nothing in the repo yet and nothing may enter code before it passes a Gemini test: `buildCast` fix in `src/subtitles/cast.ts`; bad glossary entries in `data/glossary.json` (`Ainz`, `Ooal`, `Effulgent`/`Beryl`). Needs the user's OK per item.

## 2026-11-13 (PUBLISHED as v2.1.1)

- Installed name is now "TTT Sub" (`TTT Sub.exe`, shortcut, installer `TTT-Sub-Setup-<version>.exe`); data folder pinned to the old `%APPDATA%\stremio-ai-subtitle-translator`. Version in Settings > About is written by the server; "Check for updates" reacts at once; if `window.desktop` is missing it says so; `preload-error` is logged.
- Tester report (laptop): window max/close dead, no version, update button silent = all need `window.desktop` (preload). Works on the desktop PC; cause on the laptop unknown (FortiClient is visible in his screenshot). Ask him to send the log if it repeats (look for "preload failed").
- Tester hit a request quota: that is his own Gemini key's limit (free keys have a low daily/per-minute cap), not the app.

## v2.1.0 (PUBLISHED 2026-11-12; version 2.1.0 in package.json; v2.0.2 was never published, its changes ship inside 2.1.0)

- Shipped in 2.1.0: floating notice + tray dot/tooltip (`trayDot.ts`), "try another subtitle" button (`src/jobs/tryAnother.ts`, `POST /api/try-another`; works only for results still in memory), names glossary, 90-day cleanup, English before Japanese, no pointless "better subtitle" notice after a 0.0 s fit (`isNoShift`).
- From the Stremio research (9 Nov 2026): Stremio sends two requests per video (name only, then with the file hash 3-22 s later) and plays only the first. The hash request now joins the first job (`JobManager.ensure`), `SUB_WAIT_MS` is 8 s (Stremio's own server gives up on /sub after exactly 10 s), and a request with another file name for the same episode stops the older jobs' in-video wait and sound check (`supersedeOthers`). 741 tests.
- NOT done: ending the older job's download itself when the source is switched; answering with a quick filler instead of a held answer (item 3, partly covered by the 8 s wait); the "two unreachable-server checks = left the video" rule.
- Last round (9 Nov): retries for the in-video subtitle now 40 s (was 2 min); stage label no longer flips local/search/local; removed the Continue-translation button and the floating better-subtitle card (the app resumes by itself); quota tag/pill/key-section UI polish.
- Still to check: press "Check for updates" in an older installed version and confirm it offers 2.1.0.

## Not now / later

- Fix 3 (real abort on Continue + raise `STALL_AFTER_MS`, 12 s): user did not understand it; explain simply before asking again. Fix 5 (compact output format, Gemini thinking tokens): not now.
- Whole-episode skipped-lines rule (~5% of all lines) instead of 25% per 80-line chunk: only if real failures show up.
- Chunk rejected with an unusual 4xx: only if seen in a real log.
- Code signing (SignPath): at the END of the project (needs a GitHub Actions build, README policy section, more stars/users).
- Anthropic/OpenAI providers were never tried live.
- Sound-check "no data" on anime; subtitle appears ~1 s early even with exact timing (not investigated); constant lead/lag setting; per-file remembered offset.
- No notice for users of the old name "AI Subtitle Translator" (decided: not needed).
- Do NOT build: subtitle signature, remember-per-episode, cue-only check.

## v2.1.2 IN PROGRESS (working tree, NOT committed, NOT built, NOT released)

- Done in code: installer icon with download-arrow badge (build/installer-icon.ico, chosen option A, set as nsis.installerIcon), downgrade guard (build/installer.nsh), version 2.1.2 + RELEASE_NOTES 2.1.2; npm run check passes (782).
- Blocked: npm run dist fails with spawn UNKNOWN. Diagnosed 2026-11-17 from the Code Integrity event log (events 3077/3033): Smart App Control (state=1) blocks node.exe from running the freshly built unsigned `release\TTT-Sub-Setup-2.1.2.exe` (the NSIS step that makes the uninstaller). Tested: the same failure happens WITHOUT `build/installer.nsh`, so our code and the downgrade guard are not the cause; no code change fixes it. The same block hit earlier builds on 11-09 and 11-13; some builds pass (2.1.0, 2.1.1), so it is the file's reputation, not a setting. Options: retry (2 or 3 more tries at most), build on a machine without Smart App Control, code signing (planned for the end), or turn Smart App Control off (IRREVERSIBLE without reinstalling Windows; only with the user's explicit OK).
- To do after it builds: silent-install 2.1.2, then run release-keep/TTT-Sub-Setup-2.1.1.exe (older, has the guard) and confirm it refuses; then release 2.1.2 (GH_TOKEN from gh auth token; watch for double drafts); delete release-keep.

## Next update (older notes)

- Installer icon with a download-arrow badge (mockup in Chrome + OK first) and an NSIS downgrade guard (must not block auto-update). Ask the tester to install TTT-Sub-Setup-2.1.1.exe by hand and send the log if the window buttons still fail (look for "preload failed"); native titleBarOverlay is the fallback (needs UI OK).
- Release gotcha: `npm run publish` needs GH_TOKEN (use `gh auth token`, never print it) and can create TWO draft releases; fix by keeping one, uploading all 3 files, publishing. If you rebuild after publishing, re-upload exe+blockmap+latest.yml together (checksums).

## Next update AFTER 2.1.2 is closed: page-script structure (consultation only, do NOT start before 2.1.2 ships)

- Problem: the page script (`src/web/ui/script/index.ts`) is ONE inline script made of 6 parts run in order (core, wizard, drawer, status, library, news). One throw in the middle stops everything after it. Tester (2026-11-17, after reinstall): Settings opens, but the bell and "My subtitles" do nothing and an open episode shows no activity = fits an early throw in the script. Cause not found by reading the code; needs his log (`%APPDATA%\stremio-ai-subtitle-translator\logs\app-<date>.log`, look for "preload failed") or the F12 Console at `http://127.0.0.1:7000` in Chrome. If it works in Chrome but not in the app, the cause is Electron-specific.
- Plan (keep ONE script, the CSP allows only the nonce inline script): small protected core (`$`, `post`, `T`, `toast`) outside isolation; each part (wizard, drawer, status, library, news) an init function run by `runModule(name, fn)` that catches the error, logs which module failed (new renderer-error log line in `src/electron/main.ts`, e.g. `console-message` / `render-process-gone`) and shows a small notice; the rest keeps working. Do not wrap every line, do not hide errors silently.
- Trap: a `const` inside `try` is not visible outside it. Today drawer calls `refreshStatus` (defined in status) and status uses `subdlOn`/`paintRow` (core), so each module must publish what others need before wrapping. Add a test where one module throws on purpose and the others still wire up.
- Order: commit the finished 2.1.2 items alone first; then this as one small task; then build and release.

## User tasks

- Done 2026-11-17: `D:\TTT-design-mockups` deleted.
- None. (User dropped the Gemini key and OpenSubtitles account tasks 2026-11-19: everything works.)

## Knowledge worth keeping

- Gemini translation: temperature 0.3 (0.6-1.0 made the model drop duplicate lines and shift later lines); prompt v7; local repair step for drifted/broken lines; rescue ladder for skipped lines (`rescueSkipped` in `pipeline.ts`: strongest model in groups of 8, then single lines, then original text, max 25% of a chunk).
- Embedded track first (exact timing, no download); the OpenSubtitles download waits for that check (`lateEmbedded` gate in `openSubtitlesSource`); Skip and Cancel end the wait.
- Windows Smart App Control can block unsigned installers (laptop always; on the desktop once, 2026-11-12: a rebuild with `npm run dist` then install worked): the user installs by double-click. After every `npm run dist`, silent-install and start the app on the desktop.
- Dev server: `node tsx src/index.ts` from `%APPDATA%\stremio-ai-subtitle-translator`, port 7000 (no hot reload). `fit.test` / `videoFit.test` can time out when the PC is busy.
- Refactor of `manager.ts` / `html.ts` is mostly done (UI split into `src/web/ui/*`); M3 (sync/upgrade) and M4 (runJob) were left on purpose: high risk, optional.

## 2026-11-12 (done, merged to main and released)

- Library screen work and settings drawer polish all shipped in 2.1.0: fixed service colours (AI gold, OpenSubtitles sky, SubDL green from 2.1.2, Jimaku pink), a "links" row with Gemini/Claude/OpenAI under the key input, drawer widened to 470 px.
- The temporary ASS overlap experiment was removed (the add-on returns one subtitle again). Stremio said "Unsupported file" to a dragged local .ass; overlapping cues as ASS `\an8` stays an unverified idea.
- Why the main panel shows a job when Stremio only opens an episode: Stremio asks the add-on for subtitles on every episode open and `jobs.ensure` starts translating in the background. By design. A setting "translate only after choosing the TTT subtitle" was offered, not decided.
- Prettier/ESLint now ignore `.claude/worktrees/` (helper worktrees inside the repo broke `npm run check`).

- 2026-12-04 gender/number check (auto judge gemini-3.5-flash-lite, 1 run per arm, 0 failed batches): lines with error WITHOUT name list 1.35% (22/1635) vs WITH 1.47% (24/1635). Per series without/with: Parks 1.6/1.8, Office 1.8/0.5, Spy x Family 1.4/2.3, Death Note 0.5/1.0.
- Conclusion: no measurable gain from the name list on gender/number; differences are within noise of a single approximate run.
