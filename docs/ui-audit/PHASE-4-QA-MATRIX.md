# PHASE 4 — QA MATRIX

Legend: Severity P0 (release-blocking crash/data-integrity) · P1 (must fix before release) · P2 (should fix) · P3 (polish/tech debt).
Fix groups were validated after each change: `tsc --noEmit` + `eslint` + `lint:ui` + scoped/full `jest`. Full suite at end: **612/612 (53 suites)**.

## A. Test infrastructure & regression

| # | Area / Check | Result | Severity | Evidence | Fix | Validation | Remaining risk |
|---|---|---|---|---|---|---|---|
| 1 | Broken suites (progressDashboard, progressFlow) | 2 suites failed at setup: `Cannot find module '@gorhom/bottom-sheet'` in obsolete `jest.mock` blocks | P1 (test infra) | Suite-setup resolver error, ~L97/~L98; mocked pkg removed in Phase 2 | Classification D: deleted the 2 obsolete mock blocks only; zero test/assertion changes | 126/126 progress tests pass; full suite 612/612 | None: assertions preserved verbatim |
| 2 | R-4 `useProgress` flake | Recurred once mid-session (1 failed test), green on rerun; `act(...)` warnings from TanStack Query notifications | P2 | `react-test-renderer` + query-core notifyManager stack in logs | **Not fixed** — real fix requires async/test-infra rework (act wrapping / query silence); out of hardening scope | Documented; never claimed fixed | Intermittent red possible in CI |
| 3 | Full-suite regression after every fix group | Green each time | — | 612/612 final (53 suites) | n/a | n/a | Act-warning noise persists (see #2) |

## B. Logging / debug audit

| # | Area | Result | Sev | Evidence | Fix | Validation | Remaining risk |
|---|---|---|---|---|---|---|---|
| 4 | Module-level log firing in production (`client.ts:98` baseURL) | Fired unconditionally on import | P1 | `console.log("[API] baseURL =", …)` | Gated `if (__DEV__)` | tsc 0, lint 0e | None |
| 5 | dev-login URL log (`auth.ts:28`) | Logged in prod paths of a dev-only endpoint | P2 | `[AUTH API] POST /auth/dev-login` | Gated `if (__DEV__)` | tsc 0 | Dev-login button itself already `__DEV__`-gated (verified L199) |
| 6 | Pure trace logs | 4 trace logs in treatment screens | P3 | Start/Add section (TreatmentScreen), Pause/Delete (MedicationDetailScreen) | Removed (zero diagnostic value) | tsc 0, jest green | None |
| 7 | Failure diagnostics (`console.log` in catch) | 4 sites logged errors as plain logs | P3 | 3 entry screens + `useReminders` notifications | Gated `if (__DEV__)` | tsc 0, jest green | Production error-reporting service still absent (product decision, unchanged) |
| 8 | Intentional diagnostics kept | `console.warn` for offline-sync error, content slot fallbacks, reminder validation, deep-link rejection, DEV-LOGIN failure | OK | 8 sites reviewed | Kept (semantic anomaly reporting) | — | None |

## C. Accessibility

| # | Area | Result | Sev | Evidence | Fix | Validation | Remaining risk |
|---|---|---|---|---|---|---|---|
| 9 | Icon-only pressables without labels | 21 unlabeled across 18 files (14 back/close buttons, TodayHeader ×3, week-nav ×2, avatar edit, icon-picker cells, wizard back) | P1 | Heuristic scan + manual verification of every hit | `accessibilityRole="button"` + Persian `accessibilityLabel` (بازگشت/بستن/پروفایل کاربر/پیام‌ها [+ unread count]/تقویم/هفته قبل/هفته بعد/ویرایش عکس پروفایل); picker cells got state `selected` | tsc 0; full jest green | Screen-reader behavior itself needs device verification (no device tooling) |
| 10 | Color-alone status (taken/missed, selected, online/offline) | Already compliant from Phase 3 (status pills = icon+label+color; *Text token pairs) | OK | Phase-3 report §a11y | none needed | lint:ui 0 | Device SR pass outstanding |
| 11 | Touch targets | No shrink found; SearchField clear hitSlop already ≥12; header buttons hitSlop 8–12 | OK | Manual review | none | — | — |

## D. Release configuration

| # | Area | Result | Sev | Evidence | Fix | Validation | Remaining risk |
|---|---|---|---|---|---|---|---|
| 12 | Android notification permission | `android.permissions` contained only CAMERA while notifications are a core feature (`requestPermissionsAsync`, local scheduling) | **P1** | app.json vs `expo-notifications` usage in 4 modules | Added `android.permission.POST_NOTIFICATIONS` | app.json valid JSON | Real manifest output needs a native build (cannot build here) |
| 13 | Production API URL | Prod fallback = `https://staging.salamat.example.com` (placeholder) with "replace when shipping" comment | **P1 — BLOCKER (R-5, product decision)** | `src/config/env.ts` | **Not changed** (endpoints are out of allowed scope) | Documented | App cannot talk to real backend until ops sets `EXPO_PUBLIC_API_BASE_URL`/prod URL |
| 14 | Store identifiers | `android.package = com.anonymous.patienntapp`; iOS `bundleIdentifier` absent | **P1 — BLOCKER (R-6, product decision)** | app.json | Not changed (inventing IDs is a product decision) | Documented | Store submission impossible until set |
| 15 | Dev-only UI shipping | dev-login button + RegisterScreen dev path verified `__DEV__`-gated | OK | LoginScreen L199 | none | — | RegisterScreen visible flow is reachable in dev only; confirm intent before store build |
| 16 | Secrets scan | No hardcoded keys/secrets/tokens found | OK | Regex sweep of src | — | — | — |

## E. Dependency audit

| # | Area | Result | Sev | Evidence | Fix | Validation | Remaining risk |
|---|---|---|---|---|---|---|---|
| 17 | **uuid without crypto polyfill** | `uuid` used in 9 production modules but `react-native-get-random-values` was never imported → `v4()` throws on Hermes (no `crypto.getRandomValues`); package was already in deps — the import was simply missing | **P1** (latent device crash) | 9 import sites (offline queue, content/treatment hooks, useReminders); codebase elsewhere hand-checks `globalThis.crypto` | Added side-effect `import "react-native-get-random-values";` as first line of `index.js` | tsc 0; full jest 612/612 | Device behavior not verifiable here; polyfill no-ops where crypto exists |
| 18 | Dead dependencies | 16 direct deps + `tailwindcss` devDep with zero references (all import forms incl. dynamic `import()`, require, configs): moti, nativewind, clsx, tailwind-merge, react-hook-form, @hookform/resolvers, react-error-boundary, react-native-chart-kit, expo-qrcode-scanner, expo-symbols, expo-print, expo-sharing, expo-web-browser, expo-router (+dead `app.json` plugin), react-native-mmkv, tailwindcss | P2 | Full-tree sweep + `npm ls` cross-check | Uninstalled (57 → 41 direct deps); `expo-router` plugin removed from app.json | tsc 0; lint 0e; lint:ui 0; full jest 612/612 | **`expo-haptics` was initially removed and restored** after `tsc` caught a dynamic `await import("expo-haptics")` in PinScreen — dynamic-import sweep now part of method |
| 19 | Orphaned-but-kept native deps | `react-native-reanimated`, `react-native-worklets` now have zero app imports (former consumers moti/expo-router removed) | P3 (kept) | `npm ls` shows no remaining dependents | **Kept** — removing native modules without a native build/device check is unvalidatable here | Documented | Remove in a future cycle with a device build |
| 20 | Kept-by-ecosystem deps | react-dom, react-native-web, expo-system-ui, @react-navigation/elements are required transitively by expo/@react-navigation packages | OK | `npm ls` | kept | — | — |

## F. Navigation / overlays / RTL / typography / guardrails

| # | Area | Result | Sev | Evidence | Fix | Validation | Remaining risk |
|---|---|---|---|---|---|---|---|
| 21 | Route integrity | 81 `Routes.X.Y` references, 0 unresolved | OK | AST-ish scan vs `routes.ts` | — | — | — |
| 22 | Overlay architecture | Only canonical Sheet/Dialog/Toast; raw `<Modal` grep hit was a generic type name (`ModalKind`), not JSX | OK | grep + manual check | — | lint:ui 0 | — |
| 23 | RTL / Persian | No `forceRTL`/`allowRTL`/`doLeftAndRightSwap` anywhere (only docs/tests affirming absence); ChevronLeft row-enter preserved | OK | grep | — | — | — |
| 24 | Typography | No raw `fontSize` outside picker-internal exception E7; tokens verified in Phase 3 | OK | lint:ui | — | — | — |
| 25 | Persian-digit consistency | TodayHeader unread badge used Latin `'99+'` amid Persian digits | P3 | TodayHeader L50 | `` `${toPersianDigits(99)}+` `` | tsc 0 | — |
| 26 | Guardrails | 0 violations / 358 files (file count grew by 1: this doc set) | OK | `npm run lint:ui` | — | — | — |

## G. State / UX coherence (journeys A–T regression)

| # | Area | Result | Sev | Evidence | Fix | Validation | Remaining risk |
|---|---|---|---|---|---|---|---|
| 27 | Journey coverage by tests | Launch/auth/Today/Treatment/actions/Progress/reminder create+edit+selections/calendar/time/dose/person/Account/Support/tabs/back/sheet/dialog/toast all exercised by the 53-suite, 612-test suite | OK | Full jest run | — | 612/612 | Device-only flows (camera scan, notifications delivery) untestable here |
| 28 | Empty/Loading/Error coherence | EmptyState ×11 files, LoadingState ×9, ErrorState/ErrorBanner ×21, Toast ×20 (transient), Alert ×14 (confirmations) — semantics match §10/§11 contract | OK | grep census + Phase-3 verification | — | — | — |
| 29 | Responsive text | 49 `numberOfLines` guards on user-content rows (names/titles) | OK | grep census | — | — | Small/large device visual pass needs device |
| 30 | Timers/listeners | All AppState listeners removed on cleanup; all FlatLists have keyExtractor; wizard "setInterval" hits were domain actions, not timers; single unguarded `setTimeout` = RegisterScreen nav-after-1.5 s → lands on intended screen even if fired late | P3 (benign, documented) | grep sweeps | not fixed (no user-visible defect) | — | — |
| 31 | Error handling | No stack traces surfaced to users; what/retry/what-now patterns in place (Phase 3, re-verified in SupportScreen) | OK | Phase-3 report + spot checks | — | — | — |
| 32 | Memory/listeners | No leaks found beyond #30 | OK | grep sweeps | — | — | — |

## H. Known remaining warnings / tech debt (documented, not inflated)

| # | Item | Sev | Note |
|---|---|---|---|
| 33 | 101 lint warnings (was 106 at entry) | P3 | 34 no-unused-vars (mostly test files), 21 import/first, 14 no-require-imports (all in test files), 12 array-type, 16 react-hooks/exhaustive-deps (behavioral risk — deliberately untouched), 2 import/no-duplicates, 1 stale eslint-disable (`client.ts:97`) |
| 34 | Act() warnings in progress/today suites | P2 | Same root as R-4; not fixed |
| 35 | Reanimated/worklets orphans | P3 | See #19 |

## Severity tally (this phase)

- **P0: 0** (none found)
- **P1 found: 5** — fixed: #1 broken suites (infra), #4 prod log, #9 missing a11y labels, #12 POST_NOTIFICATIONS, #17 uuid polyfill · open (product decisions): #13 R-5, #14 R-6
- **P2 found/fixed: 5, open: 2** (#2 R-4 flake, #34 act warnings)
- **P3: documented above** (35 items matrix-wide)

## Cannot be validated in this environment (explicit)

No device/emulator, no screenshot tooling, no native build: runtime visuals, screen-reader output, real notification delivery, QR-camera flow, haptics, and the native-manifest effect of #12/#18 remain **unverified on hardware**. All code-level validations listed per row.
