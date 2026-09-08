# PHASE 2 — CONSOLIDATION REPORT (UI System Unification)

**Status: READY_FOR_PHASE_3**
Date: 2026-09-08 · Scope: `salamat_patientApp` (Expo 54 / RN 0.81.5 / TS strict)
Companion docs: `PHASE-2-DESIGN-SYSTEM.md` · `PHASE-2-MIGRATION-MATRIX.md` · `PHASE-2-EXCEPTIONS.md`
Plan: `PHASE-2-CANONICALIZATION-PLAN.md` (executed batch-by-batch; validation after each)

---

## 1. What was canonicalized (one implementation per responsibility)
1. **Icons** → `AppIcon` (lucide registry + `IconName` type, `style` passthrough). Feature Ionicons: 66→**0**.
2. **Screen shell** → `Screen` (edges / statusBar / KAV / scroll / contentPadding / refreshControl / `footer` slot). Raw SafeAreaView in features: 23→**0**.
3. **App-bar** → `Header` with `leading`/`trailing` slots (TreatmentScreen migrated).
4. **Bottom overlays** → `Sheet` (radius.2xl top, backdrop token, explicit dismissal). 6 feature sheets re-hosted; raw `<Modal` sheets: **0**.
5. **Centered overlays** → `Dialog` (radius.lg, max 420). 9 re-hosted (8 inventoried + SettingsControls select found in components layer).
6. **Person selection** → `PersonPicker` (+ progress adapter). gorhom eliminated; **`@gorhom/bottom-sheet` removed from package.json**.
7. **Buttons** → `Button` (variant/size/loading/fullWidth). 7 hand-rolled CTA clusters (4 wizard footers + 3 entry saves) migrated.
8. **Loading vocabulary** → `Spinner` (inline) / `LoadingState` (section) / Button-loading. Raw ActivityIndicator outside the three primitives: 18→**0**.
9. **Jalali dates** → `shared/calendar/jalaliDate.ts` only (+ public `toJalaali`/`toGregorian`). Old converter deleted after **100 % parity over every day of 1900–2100**; 14,279 committed fixtures pin it (`jalaliParity.test.ts`).
10. **Chart colors** → `theme.colors.dataViz` (same hexes, theme-owned; `progressPalette` = thin consumer).
11. **Category/avatar palette** → `constants/colors.category`; avatar hexes migrated.
12. **Overlay scrim** → `theme.colors.overlay.backdrop` (light 0.4 / dark 0.55).
13. **Press feedback** → `theme.motion.pressed.opacity` (0.7) — 6 ad-hoc opacities unified; **0 raw pressed opacities remain**.
14. **Tokens**: in-scale spacing/radius/fontSize raw literals → 0 (scripted exact-value mapping, 61 files + 24 static style sheets converted to theme factories); `action.primaryFaint` added; dead `shadowUsage`/`motion.easing` deleted.
15. **Feedback** → themed `toastConfig` (success/error/info) wired in `AppProviders`; `EmptyState` (ghost-Button CTA); `ErrorState`/`ErrorBanner` unchanged-canonical.

## 2. Removed implementations (verified zero-consumer before each delete)
`TreatmentHeader` · `TreatmentEmptyState` · account `PersonPickerSheet` · `PersonSwitcher` ·
`AccountHomeScreen` (dead cluster) · `utils/jalaali.ts` · `@gorhom/bottom-sheet` dependency ·
`shadowUsage` · `motion.easing` · dead `treatment.types.iconName` field · all per-feature
sheet/dialog SafeArea/StatusBar/backdrop internals · `ReminderScreenLayout` internals (rebuilt on Screen).

## 3. Remaining fragmentation & why (full register = PHASE-2-EXCEPTIONS.md)
18 documented exception classes (E1–E18), the material ones:
- **E1** Ionicons confined to navigation shell + font bootstrap (library infra).
- **E4** static RTL chevrons (app never calls `forceRTL`; bijective glyph mapping preserved).
- **E5** native stack headers (React Navigation infra; raw `fontSize:17` inside nav options).
- **E7** off-scale literals kept (~120 spacing / ~28 radius / 5 fontSize) — re-pointing them is a
  visual change, which Phase 2 forbids. **In-scale values are enforced to 0 by `lint:ui`.**
- **E11** search-field composed pattern kept (icon+clear; Input migration would drop behavior).
- **E16** R-1 fonts still open (no assets added; architecture font-ready; required assets listed).
- **E17** R-2 (treatment mock data) and R-3 (draft→form) untouched — no fake data invented.

## 4. Consumers migrated
- Icons: 32 files (+5 dynamic sites: `channelIcon`, `getIconForType`, `CareRecipientAvatar` type→`IconName`, avatar list, chevrons).
- Screen: 23 inventoried files + ForYouScreen insets removal + ProgressCustomize/ProgressExportPdf hosts.
- Overlays: 15 surfaces re-hosted (6 Sheet + 9 Dialog family).
- Buttons: 7 CTA clusters. Loading: 18 Spinner + 3 LoadingState swaps.
- Jalali: 3 consumers. Tokens: 61 files (two exact-value passes) + 24 factory conversions.
- **Total diff: 158 files changed, 1,864 insertions(+), 3,296 deletions(−)** — net −1,432 lines while adding 4 components, 3 test suites and the guardrails.

## 5. Guardrails (active)
- **ESLint** (flat config): `no-restricted-imports` — features/app/lib/screens cannot import
  `@expo/vector-icons`, `@gorhom/bottom-sheet`, `react-native-safe-area-context`;
  app-foundation/navigation exemptions scoped.
- **`npm run lint:ui`** → `scripts/ui-audit-guardrails.js`: 9 rules (ionicons-import, gorhom-import,
  safearea-import, safeareaview-usage, activity-indicator, hex, font-size, spacing, radius,
  pressed-opacity), path allowlists + inline `ui-audit:allow(<rule>)` markers.
- **Current state: 0 violations over 357 scanned files.** Every allowlist entry maps to
  PHASE-2-EXCEPTIONS.md.

## 6. Tests
- **New:** `components/ui/primitives.test.tsx` (AppText weight, Card variants, Spinner, Sheet, Dialog) ·
  `components/ui/PersonPicker.test.tsx` (loading/error/empty/selected) ·
  `theme/themeCompleteness.test.ts` (light≡dark shape, Phase-2 namespaces) ·
  `shared/calendar/jalaliParity.test.ts` (14,279 fixtures × 3 directions).
- **Updated (documented):** 2 progress tests (person-row a11y label → canonical «انتخاب X»);
  1 time-picker test (backdrop label → canonical «بستن»). Behavior identical; labels unified.
- No failing test was deleted or silenced.

## 7. Verification status (final run)
| Check | Result |
|---|---|
| `tsc --noEmit` | **0 errors** (no new `any`/casts introduced) |
| `expo lint` | **0 errors / 107 warnings** (baseline 111w — net −4; all remaining pre-existing) |
| `npm run lint:ui` | **0 violations / 357 files** |
| `jest` (full) | **612/612 passed, 53 suites** (R-4 `useProgress` flake passed both full runs; pre-existing, untouched) |
| Ionicons in features | 0 |
| SafeAreaView in features | 0 |
| Raw `<Modal` in features | 0 |
| gorhom references (code) | 0 (doc-comment mention only) |
| Raw ActivityIndicator outside primitives | 0 |
| In-scale raw fontSize/spacing/radius | 0 |

## 8. Acceptance criteria — checklist
- [x] Verify audit counts against live repo before migrating (done at phase start, re-measured).
- [x] Canonicalization plan before mass migration (`PHASE-2-CANONICALIZATION-PLAN.md`).
- [x] No wrapper-over-fragmentation: competing implementations **deleted**, not wrapped (§2).
- [x] Every exception explicit + documented (E1–E18); nothing silently kept.
- [x] No visual redesign: token **values** unchanged; only documented consolidation deltas (E13,
  pressed-opacity 0.7 unification, overlay scrim/card unification — all direct unification results).
- [x] No blind regex mass replacement: dynamic/icon-semantic sites migrated by hand and reviewed
  (RTL chevrons reviewed per site).
- [x] Behavior/business logic preserved; no mock data created; R-2/R-3 untouched.
- [x] Accessibility standardized in canonical components (labels/roles/selected states).
- [x] RTL correctness: leading/trailing semantics in canonical components; chevron convention documented.
- [x] No new UI/animation library (gorhom dependency **removed**; net dependency count −1).
- [x] Guardrails practical with allowlists; enforced, not hostile.
- [x] Final git-diff review performed (0 added console.log; 12 new files all deliverables/tests/
  canonical components; deletions = removed implementations).
- [x] Validation after every batch + full suite at close.

## 9. Priorities carried forward (P0/P1)
- **P0 (before Phase 3 starts):** none blocking.
- **P1:** E7 off-scale literals (≈150 sites) are the Phase-3 layout backlog; E11 `SearchField`
  extraction; E16 font assets (Vazirmatn/Inter) with the brand-identity work; E10 hero/action-bar
  composites may graduate to named canonical components if a second consumer appears.

## 10. Files created
`docs/ui-audit/PHASE-2-CANONICALIZATION-PLAN.md` · `docs/ui-audit/PHASE-2-DESIGN-SYSTEM.md` ·
`docs/ui-audit/PHASE-2-MIGRATION-MATRIX.md` · `docs/ui-audit/PHASE-2-EXCEPTIONS.md` ·
`docs/ui-audit/PHASE-2-CONSOLIDATION-REPORT.md` · `scripts/ui-audit-guardrails.js` ·
`src/components/ui/{Spinner,Sheet,Dialog,PersonPicker}.tsx` · `src/components/feedback/toastConfig.tsx` ·
`src/components/ui/{primitives,PersonPicker}.test.tsx` · `src/theme/themeCompleteness.test.ts` ·
`src/shared/calendar/jalaliParity.test.ts` · `src/shared/calendar/__fixtures__/jalali-parity-1900-2100.json`.

(Complete per-file change list: `git diff --stat` on the working tree — 158 files.)

## 11. Verdict
All acceptance criteria defined for Phase 2 are satisfied and verified against the live tree.
Phase 3 (visual redesign) has **not** been started and remains explicitly out of scope until
requested.

**READY_FOR_PHASE_3**
