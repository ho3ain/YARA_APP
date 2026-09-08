# PHASE 4 — BASELINE (Final QA / Hardening / Polish / Release Readiness)

Date: 2026-09-08 · Branch: `main` @ `d5f3fe7` · App: `patiennt-app` v1.211.12 · Expo 54 / RN 0.81.5 / React 19 / TS strict

## 1. Entry gate
- Phase-3 report `PHASE-3-VISUAL-REDESIGN-REPORT.md` verdict: **READY_FOR_PHASE_4**.
- Working tree: ~178 dirty files (Phases 1–3 uncommitted on `main`). No history rewrite performed.

## 2. Environment restoration note
`node_modules` is not persisted between sessions. A fresh `npm ci` (1215 pkgs) was executed **before** any metric below. With a stale/warm `node_modules` from earlier phases, two suites passed against a *removed* dependency (`@gorhom/bottom-sheet`) — green counts across environment restores are not trustworthy.

## 3. Entry metrics (after `npm ci`)
| Check | Result |
|---|---|
| `tsc --noEmit` | 0 errors |
| `eslint` (expo) | 0 errors / 106 warnings |
| `lint:ui` guardrails | 0 violations / 357 files |
| `jest` (full) | 553 passed / 53 suites — **2 suites broke at setup**: `Cannot find module '@gorhom/bottom-sheet'` in obsolete `jest.mock` blocks (progressDashboardScreen.test.tsx ~L97, progressFlowScreens.test.tsx ~L98). 59 tests were hidden by the stale environment. 612 total tests exist. |

## 4. Immediate classification of the 2 broken suites
The failures were in **suite setup (resolver level)**, not assertions: both files contain `jest.mock("@gorhom/bottom-sheet", …)` shims left over from the Phase-2 overlay migration. The package was removed in Phase 2; the mocks only stayed "working" because a stale `node_modules` still contained the package. Classification: **D — obsolete test infrastructure**. Action: delete the mock blocks only; tests and their open/close assertions untouched. (Executed in this phase; see QA matrix.)

## 5. Known constraints carried into Phase 4
- **R-1** (font dependency): typography tokens are defined; device font coverage not verifiable without a device.
- **R-2** (treatment mock data): Treatment screen still consumes local mock data; truthfulness preserved (no fabricated dynamic data added).
- **R-3** (reminder contract): create/edit/selections verified as implemented; server-side contract paths classified, not fabricated.
- **R-4** (`useProgress` flake): pre-existing intermittent flake with `act(...)` warnings; must not be claimed fixed unless actually fixed (it was not).
- Exceptions **E1–E18** from Phases 1–3 carry forward unchanged.
- Lint warning baseline 106 (incl. pre-existing `97:1 unused eslint-disable`, MedicationConditionScreen unused imports).

## 6. Phase-4 scope guards (restated)
Not a redesign. Fixes only for: bugs, a11y, responsiveness, consistency, performance, regressions, release blockers. Visual changes only when clearly polish/quality defects. Canonical architecture (one theme/typography/icon/overlay system; no bypassing UI kit) must remain intact. No secrets/endpoints touched. Severity per §41 with no inflation; honest reporting per §43.
