# YARA UI Foundation — Phase 1 Stabilization Report

> **Phase 1 of the UI transformation — STABILIZATION ONLY. No visual redesign was performed.**
> Source of truth: `docs/ui-audit/current-state.md` (the Phase 0/1 forensic audit of this repository), independently re-verified against the live tree before any change.
> Branch `main` @ `d5f3fe7` · Report date: 2026-09-07
> Report location follows the repository's established documentation convention (`docs/ui-audit/`, where the audit lives).

---

## 1. Executive Summary

Phase 1 made the existing YARA UI foundation ** truthful and green** without changing the product's visual direction:

- **TypeScript went from 205 pre-existing errors → 0** (`tsc --noEmit` exits clean).
- **All 588 tests pass (49/49 suites)**; the single baseline failure was verified to be a pre-existing flaky test (passes on pristine HEAD in isolation; passes consistently after changes).
- **Lint unchanged vs. baseline**: 0 errors / 111 warnings — no new warnings introduced.
- The **DS APIs are now real**: `AppText` implements the `weight` prop every consumer assumed (83 broken call sites now work); `theme.borders` is wired into `AppTheme` (the token existed but was never mounted); every `theme.colors.primary`-style invalid path (~25 sites) now references the existing semantic API.
- **Two real runtime breakages were repaired**: the Treatment settings gear never rendered (wrong prop), and online activity logging crashed with a `ReferenceError` (missing import) after the log request succeeded.
- **A real interaction bug was repaired**: the reminder-pattern selection cards were not tappable at all (`onPress` was passed to a component that doesn't accept it).
- **Provably-dead UI code was removed** (18 files, ~600 lines): a dead feature cluster, orphan components with `throw` placeholders, empty zero-byte "DS slot" files, and a hook calling a non-existent API endpoint.
- **Fragmentation was NOT consolidated** (two icon systems, two shells, two sheet systems, etc.) — it is inventoried in §6 as the Phase 2 input.

**Status: `READY_FOR_PHASE_2`** (see §10). Remaining release-risk items are data/product decisions documented in §5, not UI-foundation defects.

---

## 2. Baseline Before Changes

Commands used are the repository's own scripts/tooling (`package.json`, `tsconfig.json`, `eslint.config.js`, `jest.config.js`). Nothing was invented.

| Check | Command | Result (before any change) |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | **FAIL — exit 2, 205 errors** |
| Lint | `npx expo lint` | PASS — **0 errors, 111 warnings** (all pre-existing `no-unused-vars` / `import/*` style warnings) |
| Tests | `CI=1 npx jest --silent` | **48/49 suites, 587/588 tests pass.** 1 failure: `useProgress.test.tsx › view configuration › writes the fresh snapshot into the cache and re-reads dashboard + cards` (data-layer hook test, no UI involvement) |

**Baseline error taxonomy (205 TS errors):**

| Category | Count | Phase 1 disposition |
|---|---|---|
| `AppText` receives non-existent `weight` prop | 83 | Fixed by implementing the prop (§3.1) |
| Invalid theme paths (`theme.colors.primary`, `.action.primaryDisabled`, `theme.borderRadius`, `theme.borders`) | ~30 | Fixed at call sites / theme compat fix (§3.2, §3.4) |
| Invalid `AppText` variants (`titleSm`/`titleMd`) and colors (`danger`, `brand`) | ~20 | Migrated to existing tokens (§3.5) |
| Navigation type literals not matching registered routes | 6 | Fixed to `Routes.*` constants (§3.12) |
| Broken imports of non-existent exports (`formatReminderTime`, `MEDICATION_UNIT_OPTIONS`, `ReminderPattern`, `AppTheme` from `useAppTheme`, `TreatmentSection`, `authApi.login`, `reminderApi`) | ~12 | Fixed / dead code removed (§3.7–§3.15) |
| Contract drift between feature types and screens (`MedicationDetails` fields, `TreatmentItem` mapping, `isCustom` param, `CalendarDateValue`, `NumberPickerField` props, `compact`, `onIncrease`…) | ~30 | Fixed where truthful; dead files removed (§3) |
| Utility strictness (`jalaali.ts` `jump` possibly-undefined) | 5 | Fixed (§3.16) |
| Misc prop types (`FloatingActionButton` a11y state, `Spacer` sizes 6/10, `spacing[14]`) | ~19 | Fixed, appearance preserved (§3.17) |

**Pre-existing flaky test note:** the `useProgress` failure reproduces **only sometimes in full-suite runs**. On pristine HEAD (`git stash`) the file passes in isolation; after Phase 1 it passes in isolation (×3) **and** in the full suite (×2 consecutive runs). It is a pre-existing data-layer flake, unrelated to UI foundation work (no progress module was touched).

---

## 3. Issues Fixed

### 3.1 `AppText` `weight` prop was a no-op (83 call sites) — **P0, DS API truthfulness**
- **Problem:** 83 call sites across ~35 files passed `weight="bold"|"medium"|"semibold"` to `AppText`, which never implemented the prop → intended emphasis silently dropped (and 83 TS errors).
- **Root cause:** the shared component's API lagged its adopted usage; typography tokens define `fontWeights` but no component consumed them.
- **Files changed:** `src/components/ui/AppText.tsx`; `src/features/treatment/components/TreatmentSectionCard.tsx` (`semiBold` → `semibold`, the only misspelled value).
- **Solution:** added `weight?: AppTextWeight` where `AppTextWeight = keyof typeof fontWeights` (derived from the existing `constants/typography` tokens — no new weight scale). Applied between the variant style and caller style so variants keep their default weight and callers can still override. Values map to the token numerals `"400"/"500"/"600"/"700"`.
- **Risk:** LOW. Text that was *written* to be bold/medium now renders bold/medium — this is the pre-existing declared intent of the call sites, not a redesign. No variant defaults changed.
- **Validation:** `tsc` clean; all 98 `weight=` usages now type-check; jest suite green (screen tests assert text/behavior, unaffected).

### 3.2 Invalid theme path `theme.colors.primary` (~25 sites, 15 files) — **P0**
- **Problem:** `AppTheme` has no `colors.primary` (semantic paths are `colors.action.*` / `colors.raw.primary[N]`). All usages passed `undefined` to loaders/icons/spinners → e.g. every loading spinner on Today/Support/Messages/Calendar rendered with no theme color.
- **Root cause:** consumers assumed a shorter alias of `colors.action.primary`.
- **Files changed:** `TodayScreen`, `CalendarPerformanceScreen`, `MessagesScreen`, `ReminderOccurrenceDetailScreen`, `ReminderTimelineItem`, `SupportScreen`, `TreatmentScreen`, `TreatmentSectionCard`, `MedicationConditionScreen`, `SelectActivityScreen`, `SelectMeasurementScreen`, `SelectMedicationScreen`, `SelectSymptomScreen`, `SymptomEntryScreen`, `CreateCustomMedicationCard` (all under `src/features/`).
- **Solution:** mechanical migration to the existing token `theme.colors.action.primary` (the exact value consumers intended — `primary[500]` light / `primary[400]` dark). **No theme API was invented.**
- **Risk:** LOW — replaces `undefined` with the token the surrounding code already uses elsewhere.
- **Validation:** repo-wide validator script finds 0 invalid `theme.colors.*` paths; tsc clean.

### 3.3 TreatmentHeader settings gear never rendered — **P0, broken control**
- **Problem:** `<IconButton name="Settings" …>` — `IconButton`'s prop is `icon`; `name` is unknown → the button rendered an **empty, invisible** press target; users of the Treatment tab had no visible path into settings.
- **Root cause:** prop-name mismatch introduced when the header was written against a different icon-button API.
- **Files changed:** `src/features/treatment/components/TreatmentHeader.tsx`.
- **Solution:** `name="Settings"` → `icon="Settings"`. IconButton itself untouched (no visual redesign).
- **Risk:** NONE behaviorally — restores the intended affordance.
- **Validation:** repo sweep: 0 remaining `name=` on `<IconButton>` (the other 3 usages in `ProgressScreenHeader` were already correct). tsc green (this class of error is now compiler-caught).

### 3.4 `theme.borders` existed as a token but was never mounted on `AppTheme` — **compat fix (documented per contract)**
- **Problem:** `CalendarPickerModal` reads `theme.borders?.thin ?? 1`; `AppTheme` had no `borders` member even though `constants/borders.ts` (`thin/medium/thick`) is exported by the constants barrel — the token layer and the theme layer were silently disconnected.
- **Solution (smallest coherent change):** added `borders: Borders` to `AppTheme` (`src/theme/types.ts`) and wired the mode-independent constant into both `lightTheme` and `darkTheme`. No values changed; the consumer's `?? 1` fallback still stands.
- **Risk:** LOW — additive, mode-independent (widths don't vary by theme).
- **Validation:** tsc green; theme tests pass.

### 3.5 Invalid `AppText` variants and color names — **P1**
- **Problem:** consumers referenced variants/colors that don't exist: `titleMd` (13×), `titleSm` (3× incl. one in a removed dead file), `color="danger"` (1×), `color="brand"` (1×). At runtime unknown variants render unstyled (plain 16/regular) — i.e. these "titles" were silently plain text today.
- **Solution:** migrated to the **existing** ramp — `titleMd` → `headingMd` (20/32 semibold), `titleSm` → `headingSm` (18/28 semibold); `danger` → `error`; `brand` → explicit `style={{ color: theme.colors.action.primary }}` (the intended action-blue token, avoiding a misleading semantic name). **No new tokens were invented.**
- **Files changed (16):** `FAQAccordion`, `ReminderSection`, `ReminderPatternScreen`, `ReminderDosePickerModal`, `ActivityEntryScreen`, `CalendarPerformanceScreen`, `MeasurementEntryScreen`, `MessagesScreen`, `ReminderOccurrenceDetailScreen`, `SymptomEntryScreen`, `ActivityRecipientScreen`, `MeasurementConfigurationScreen`, `MeasurementRecipientScreen`, `MedicationConditionScreen`, `MedicationRecipientScreen`, `SelectMedicationUnitScreen`, `SymptomRecipientScreen`, `ReminderErrorSummary`, `TreatmentSectionCard`.
- **Risk:** LOW-MEDIUM (visual): these headings move from "accidentally plain 16px" to the heading style the authors asked for by name. This is correcting a silent failure, not restyling. Per-file list retained above for design review.
- **Validation:** `variant="title*"` grep = 0; tsc green.

### 3.6 Invalid semantic color `theme.colors.action.primaryDisabled` (2×) — **P1**
- **Problem:** `AppTheme.action` exposes `disabled`, not `primaryDisabled` → disabled CTA backgrounds on the measurement/activity entry screens resolved to `undefined`.
- **Files changed:** `MeasurementEntryScreen.tsx`, `ActivityEntryScreen.tsx`.
- **Solution:** → `theme.colors.action.disabled`.
- **Risk:** LOW (undefined → correct token).

### 3.7 Online activity logging crashed after the request succeeded — **P0, runtime**
- **Problem:** `useLogActivity` (live — used by the activity entry flow) called `reminderApi.completeOccurrence(...)` with **no import of `reminderApi`** → `ReferenceError` on the happy path (log reaches the server, then the mutation throws, the optimistic completion rolls back, the user sees failure for a dose that was actually logged).
- **File changed:** `src/features/treatment/hooks/useActivities.ts`.
- **Solution:** added the missing import (merged with the existing `ReminderOccurrence` import from the same module to avoid a lint duplicate).
- **Risk:** NONE — restores the obviously intended call.
- **Validation:** tsc green; no `import/no-duplicates` regression.

### 3.8 Reminder-pattern cards were not tappable — **P0, broken interaction**
- **Problem:** `ReminderPatternScreen` passes `onPress` to `ReminderPatternCard`, whose props are `{title, description?, children?}` → presses silently did nothing; the shared reminder flow (measurement/activity/symptom) could not proceed past pattern selection.
- **Files changed:** `src/features/reminder/forms/ui/cards/ReminderPatternCard.tsx`.
- **Solution:** added optional `onPress`; when provided the card becomes a single `Pressable` target (`accessibilityRole="button"`, pressed opacity 0.85, visuals unchanged). Static usage (no `onPress`) is unchanged.
- **Risk:** LOW.
- **Validation:** the screen's five cards now type-check; tsc/jest green.

### 3.9 `ReminderPatternScreen` imported a non-existent type — **P1**
- **Problem:** `import { ReminderPattern } from "../types/reminderDraft.types"` — the export is `ReminderPatternType`.
- **Solution:** renamed the import and the `handleSelect` parameter. The store's `setPattern(pattern: ReminderPatternType)` signature confirms the fix matches the actual contract.
- **Validation:** tsc green.

### 3.10 `PatternFormRenderer` accepted only a structured pattern the draft never produces — **contract honesty fix (behavior preserved)**
- **Problem:** the renderer expects `pattern: ReminderPattern` (structured `{type, time, times…}`) and switches on `pattern.type`. The reminder draft store persists a plain pattern *name* (`ReminderPatternType` string), so at runtime `pattern.type` is `undefined` → the Details screen renders nothing (pre-existing broken flow). The screen also omitted the (required) `onChange`, which TS never flagged because the pattern-type error masked the element check.
- **Solution (minimal, truthful):** the renderer now accepts `ReminderPattern | string | undefined`; a bare name or nothing renders `null` — **exactly today's runtime behavior** — while `onChange` became optional with the same rationale. The draft→form mapping remains **explicitly unwired** and is documented as a release-risk/feature item (§5), not silently cast.
- **Files changed:** `src/features/reminder/forms/PatternFormRenderer.tsx` (+ explanatory comments), `src/features/reminder/screens/ReminderDetailsScreen.tsx` (no change needed after contract widening).
- **Risk:** NONE at runtime; the contract now tells the truth.
- **Validation:** tsc green.

### 3.11 RegisterScreen auto-login called a non-existent endpoint — **P1, broken path**
- **Problem:** after successful `registerPatient`, the screen called `authApi.login({email, password})` — `authApi` has no `login` (the backend flow is OTP-based) → the call **always threw** and was swallowed by the catch, which showed a notice and navigated to Login after 1.5 s.
- **Solution:** removed the doomed call (and now-unused `authApi`/`useAuthStore` imports). User-visible outcome identical: notice «ثبت‌نام انجام شد. لطفاً با حساب جدید وارد شوید.» → Login screen. The dead `useLogin` hook (barrel-exported, zero consumers, same non-existent API) was deleted with its barrel line.
- **Files changed:** `RegisterScreen.tsx`, `hooks/useLogin.ts` (deleted), `hooks/index.ts`.
- **Risk:** LOW — removes a guaranteed network failure; UX unchanged.
- **Validation:** `grep authApi.login` → 0 live references; tsc/lint/jest green.

### 3.12 Navigation type literals didn't match registered routes — **P1**
- **Problem:** `MeasurementRecipientScreen` / `MedicationConditionScreen` / `SelectMedicationUnitScreen` declared their navigation/route props with bare literals (`"MedicationRecipient"`, `"MedicationCondition"`, `"SelectMedicationUnit"`) that aren't keys of `TreatmentStackParamList` (keys are the full `Routes.Treatment.*` constants) → params resolved to `unknown`/errors.
- **Solution:** use `typeof Routes.Treatment.<Route>` — the same pattern the reminder screens already use. No runtime change (navigation always used the constants).
- **Validation:** tsc green; the `SelectMedicationUnitScreen` param reads (`medicationName/medicationId/medicationType/isCustom`) now type-check against the registered param list.

### 3.13 `TreatmentScreen` medication mapping violated `TreatmentItem` — **P1, live data path**
- **Problem:** the real-data mapping produced objects with display-only extras (`icon`, `iconColor`, `iconBackgroundColor`, `status` — none exist on `TreatmentItem`) while **missing** required `sectionId`, `type`, `createdAt`.
- **Solution:** mapping now emits the contract fields (`sectionId: "medication"`, `type: "medication"`, `createdAt: pm.created_at` — the field exists on `PatientMedicationResponse`). The unused extras were dropped (no consumer reads them: `TreatmentSectionCard`/`TreatmentItemCard` render only title/subtitle/value/unit/timeLabel).
- **Risk:** LOW — one `useMemo` dep updated (`theme` no longer referenced inside).
- **Validation:** tsc green.

### 3.14 `SelectMedicationScreen` omitted the required `isCustom` navigation param — **P1**
- **Solution:** catalog selection → `isCustom: false`; custom-name flow → `isCustom: true` (matches the screen's own «undefined implies custom» intent and the recipient screen's payload logic).
- **Validation:** tsc green.

### 3.15 Stale API types the UI actually reads — **P1 (wire unchanged)**
- `ReminderOccurrence.action_reason?: string | null` — read by the occurrence detail sheet (`occurrence?.note || occurrence?.action_reason`); added as optional, documented.
- `CreateSymptomLogDto.patient_id?: string` — the symptom entry screen sends this field today; the DTO now documents it. **The request payload is byte-identical** (the field was always sent; the type just denied it).
- `MedicationDetails` (reminder draft) — added optional `genericName`, `perReminderQuantity`, `currentStock`, `lowStockThreshold`, which the review screen individually guards on. No writer populates them yet (documented in the type comment) — rows simply don't render, exactly as today.
- **Files:** `src/lib/api/endpoints/reminder.ts`, `src/lib/api/endpoints/symptom.ts`, `src/features/reminder/types/reminderDraft.types.ts`.

### 3.16 `jalaali.ts` strictness — **P2**
- `jump` is provably assigned before first read (the year guard guarantees a loop iteration) but TS couldn't see it. Initialized `jump = 0` with a comment. Zero behavior change; the Jalali math feeding the week calendar and pickers is untouched.

### 3.17 Small prop/type honesty fixes — **P2**
- `FloatingActionButton`: `accessibilityState={{ disabled: !!disabled }}` (`null` not assignable).
- `ReminderDosePickerModal`: removed the unsupported `compact` prop (ignored at runtime — zero visual change; the compact variant is noted as an unimplemented intent in §5).
- `TreatmentSectionCard`: import `TreatmentSectionViewModel` (renamed type — old name not exported); `Spacer size 10→12` and `6→8` (forced onto the scale, ±2 px).
- `MedicationDetailScreen`: `theme.spacing[14] ?? 14` → literal `14` with a comment (the lookup always fell through to the same literal — visual output identical); `Spacer 10→12` (+2 px).
- `MedicationConditionScreen` / `SymptomRecipientScreen` / `ActivityRecipientScreen`: `AppTheme` imported as a **type** from `@/src/theme/types` (it was a phantom value-import from `useAppTheme`).

### 3.18 Dead / broken UI code removed (all provably unused before deletion) — **P1 hygiene**
| Removed | Evidence of deadness |
|---|---|
| `src/features/reminder/extentions/medication/**` (7 files: orphan screen, unit selector w/ broken import, search field, stock fields, 2 hooks, stale types) | Zero importers outside the folder (grep over all `.ts/.tsx` incl. tests) |
| `src/features/reminder/components/ReminderScheduleSection.tsx` | Zero importers; passed props that don't exist on its children (`onIncrease/onDecrease/min/max`) |
| `src/features/reminder/components/ReminderDoseTimeSection.tsx` | Zero importers; imported a non-existent `formatReminderTime` export |
| `src/features/treatment/components/TreatmentSectionList.tsx` | Zero importers; rendered with `throw new Error("Function not implemented.")` handlers |
| `src/features/auth/hooks/useLogin.ts` (+ barrel line) | Zero consumers; called non-existent `authApi.login` |
| `src/components/common/` (Avatar, Divider, ListItem, SectionTitle, empty index) | **All four components are 0-byte files**; the barrel is empty; zero importers anywhere |
| `src/components/feedback/Skeletion.tsx` (sic) | 0-byte file, never exported, never imported (a comment referencing it was updated) |
| `src/components/layout/SafeAreaLayout.tsx` | 0-byte file, never exported, never imported |

- **Risk:** LOW — every removal is provably unreachable; `git status` preserves the deletions for review; nothing was "modernized away".
- **Validation:** post-deletion grep for all removed names = 0 references; full test suite green.

**Total: 64 files changed (46 modified, 18 deleted), +202 / −606 lines.**

---

## 4. Issues Investigated but Not Changed

| Item | Investigation result | Why not changed |
|---|---|---|
| **Treatment mock data** (`treatmentMockData` feeding 3 of 4 Treatment sections) | Confirmed rendered in the production tab (audit CI-05). Real hooks exist (`useActivityTemplates`, `useMeasurements`…), but `Treatment.ItemDetail` routes **every** item to `MedicationDetailScreen` regardless of section, and measurement/activity/symptom flows have their own dedicated pipelines | Migrating = new product/data wiring + a detail-screen routing decision → **not a low-risk stabilization change**. Documented as release-risk R-2 (§5) |
| `I18nManager.isRTL ? "rtl" : "rtl"` no-op ternary (`MedicationDetailScreen:~424`) | Cosmetic dead branch; both branches identical by (apparent) intent | Zero runtime effect; touching it is churn, not stabilization. Left as-is |
| Alpha-suffix hex tints (`action.primary + "15"`, `"#2F6BFF20"`), fallback hexes (`|| '#F59E0B'` etc.), `borderColor: 'white'` badge ring | Real token-bypass debt (audit CI-10/CI-19) | Any change alters rendered colors = visual redesign territory. **Phase 2** |
| `Screen` vs raw `SafeAreaView`, Ionicons vs `AppIcon`, gorhom vs RN-Modal sheets, two Jalali utils, two `PersonPickerSheet`s, duplicate palettes | Confirmed exactly as inventoried in the audit | **Phase 2 consolidation** per scope boundary (inventory in §6) |
| `Button` sm minHeight 40 < 44 a11y token; 5 different pressed opacities | Confirmed | Visual/UX decisions → Phase 2 |
| `PrimaryTextButton`, `FloatingActionButton` (0 consumers), `useKeyboard` (0 consumers), orphan `AccountHomeScreen` + `PersonSwitcher` cluster, `DevScreen`, `ReminderSelectableCard` (0 consumers) | Confirmed unused | Unused ≠ provably *broken*; deleting healthy DS surface or a possible near-term feature (person switching) is a product call → Phase 2. (FAB's type error was still fixed in place, §3.17) |
| Toast: no custom `toastConfig`, `type:"info"` rendering unknown | Runtime behavior not determinable statically | Device verification needed; themed toasts = Phase 2 work |
| Fonts: `Vazirmatn`/`Inter` declared, never loaded | See §5 R-1 | No font assets exist in the repo; per instructions no fonts were downloaded or substituted |
| Stale `README.md` (claims Expo Router file-based routing) | Confirmed stale | Docs rewrite out of Phase 1 code scope; noted for the docs pass |

---

## 5. Remaining Broken / Release-Risk Issues

### P1 (should be resolved before release; **not** safe to "fix" in a stabilization pass)

| ID | Issue | Evidence | Why it blocks |
|---|---|---|---|
| **R-1** | **Typography identity uncontrolled.** Tokens declare `Vazirmatn`/`Inter`; `loadFonts()` (`src/app/bootstrap/fonts.ts`) is a stub returning `true` (it IS called during bootstrap alongside `Font.loadAsync(Ionicons.font)`); **no font files exist anywhere in the repo** (`assets/` contains only `icon.png`). Every `fontFamily` assignment resolves to the platform fallback | `constants/typography.ts:1-5`, `bootstrap/fonts.ts`, `assets/` | The rendered typeface is whatever the OS falls back to → brand typography is not what the tokens claim. **Required later action:** obtain licensed Vazirmatn (and Inter) font files, wire them in `loadFonts()` via `expo-font`, and verify fallbacks. No fonts were downloaded or substituted in Phase 1 (explicitly forbidden) |
| **R-2** | **Treatment tab renders mock data for measurement/activity/mood sections** in the production path; `Treatment.ItemDetail` routes all sections to `MedicationDetailScreen` | `TreatmentScreen.tsx` + `constants/treatmentMockData.tsx`; `TreatmentStackNavigator` ItemDetail mapping | Users can see fabricated plan items; detail navigation for non-medication sections is semantically wrong. Needs the real plan read-model + a detail-routing decision (feature/backend work) |
| **R-3** | **Shared reminder flow: draft pattern never mapped to form state.** `ReminderDetailsScreen` renders nothing for the draft's string pattern (pre-existing; now *typed* honestly); the flow is: Pattern (now tappable) → Details (empty form area) → Review (summary renders from draft, submission paths exist) | `PatternFormRenderer.tsx` comment; `reminderDraftStore` | The non-medication reminder flow cannot be completed by users. Needs a draft→structured-pattern mapping decision (feature work, now unblocked and visible) |

### P2 (tracked, not release-blocking)

| ID | Issue |
|---|---|
| R-4 | Pre-existing **flaky test** `useProgress.test.tsx › view configuration` (failed once in baseline full-suite; passes on pristine HEAD isolated and consistently post-change). Data-layer, ordering-sensitive — worth a dedicated fix |
| R-5 | Dose picker `compact` intent never implemented (prop removed in §3.17); visual parity between wizard pickers is a Phase 2 item |
| R-6 | 111 pre-existing lint warnings (`no-unused-vars`, `import/*`) — unchanged; a hygiene pass can auto-fix ~26 |
| R-7 | `README.md` routing claims are stale; no DS documentation exists (audit Documentation 2/10) |

---

## 6. Phase 2 Fragmentation Inventory

**Input to Phase 2 — do not consolidate in Phase 1 (none of these were touched except where provably broken).** Usage counts are repo-wide grep counts (non-test) measured during this pass.

| Responsibility | Current Implementations | Canonical Candidate | Usage Count | Risk | Phase 2 Action |
|---|---|---|---:|---|---|
| Icons | `AppIcon` (lucide wrapper) vs raw `Ionicons` (`@expo/vector-icons`) | `AppIcon` | AppIcon ~84 · Ionicons 66 in 33 files | Med (two vocabularies; screen-level culture) | Define icon registry; migrate Ionicons files; decide tab-bar exception |
| Screen shell / safe area | `Screen` wrapper vs raw `SafeAreaView` (23 files: all Today/Support/Treatment) | `Screen` | Screen 33 files · raw 23 files | High (inconsistent keyboard/inset behavior) | Migrate raw shells; fold Today/Support/Treatment headers onto `Screen` |
| Headers | shared `Header` (31 files) vs bespoke `TodayHeader` / `TreatmentHeader` / inline Support / `ProgressScreenHeader` / `SelectMedicationHeader` / `ProgressFlowHeader` | `Header` (extended) | 6 idioms | Med | One header primitive with named slots; keep feature content as children |
| Bottom sheets | `@gorhom/bottom-sheet` (2 person pickers) vs hand-rolled RN `Modal` bottom sheets (6+) vs centered modal pickers (6+) | one decision needed | 13+ overlays | High (gesture/dismiss/shadow inconsistency) | Pick canonical sheet; implement compact/drag contract; consume `shadows.lg` + z-index tokens |
| Modals | RN `Modal` centered (`CalendarPickerModal`, `WheelPickerModal`, `ReminderDosePickerModal`, `ReminderTimePickerModal`, `SettingsSelectRow`, `ProgressCustomize`) | same as above | 6 | Med | Fold into the sheet/overlay decision |
| Date/Jalali utilities | `src/utils/jalaali.ts` vs `src/shared/calendar/jalaliDate.ts`; `PersianWeekCalendar` (strip) vs `CalendarPickerModal/MonthGrid` (grid) vs `CalendarPerformanceScreen` | `shared/calendar` | 2 libs, 3 calendar UIs | Med (drift risk in date math) | Single Jalali module + one calendar family |
| Person picker | account `PersonPickerSheet` (+orphan `PersonSwitcher`) vs progress `PersonPickerSheet` vs `FlowPersonPicker` vs `PersonSelectorBar` vs treatment `CareRecipientSelector` | progress variant (has loading/error/empty) | 5 UIs / 3 features | Med | One person-picker with pluggable data source |
| Cards / surfaces | `Card` vs hand-rolled surfaces (`TreatmentSectionCard`, `ReminderTimelineItem`, section cards) vs `ReminderPatternCard`/`ReminderSelectableCard` | `Card` | Card ~45 · bespoke ~6 | Med | Two sanctioned idioms max (shadowed / flat-tint) mapped onto `Card` |
| Typography | `AppText` ramp vs 34 raw `fontSize` values vs 3 raw-authoring idioms (inline / StyleSheet / makeStyles) | `AppText` + tokens | 34 raw sizes | Med | Sweep raw sizes onto the ramp; pick one style-authoring convention |
| Buttons | `Button` (canonical) vs raw `Pressable` CTAs in screens (Today empty-state CTA, Support action buttons, Treatment add-button) | `Button` | Button ~89 · raw CTA ~6 clusters | Low-Med | Migrate screen-local CTAs; keep press-feedback contract |
| Inputs | `Input` (canonical) vs bespoke OTP/code fields (`CodeInput`, Login OTP step, `SearchField`s) | `Input` | Input ~32 · bespoke ~4 | Med | Add the missing variants (code/otp/search) to `Input` |
| Feedback / toasts | `react-native-toast-message` default config vs `ErrorBanner` vs `Alert.alert` vs inline retry | Themed Toast config + `ErrorBanner` | 4 mechanisms | Med | Decide severity→mechanism mapping; theme the toaster |
| Empty states | shared `EmptyState` (11) vs inline empties (Today ×3 date-aware, TreatmentSectionCard, TreatmentEmptyState component, Select* screens) | `EmptyState` | ~7 idioms | Med | Extend `EmptyState` (date-aware/CTA variants); migrate inline ones |
| Loading states | `LoadingState` (7) vs inline `ActivityIndicator` + `theme.colors.action.primary` (~10) vs skeletons ×3 (Profile/Content/Progress) | `LoadingState` + one skeleton primitive | 3 idioms | Low | Spinner wrapper + shared `Skeleton` primitive (shimmer decision) |
| Status indicators | `Chip` (3 uses) vs `ConnectionTypeBadge` vs inline status `AppText`s (timeline rows) vs progress tone badges | `Chip`/`Badge` consolidation | 4 idioms | Med | One badge/chip vocabulary incl. health statuses (`taken/upcoming/missed/pending`) |
| Spacing | token scale (numeric + named dual vocabulary) vs ~297 raw values | tokens | 297 raw | High | Sweep raw values; decide numeric-vs-named vocabulary; enforce via lint rule |
| Colors | token palette + semantic theme vs `progressPalette.ts` (own dark map, non-token hues) vs hardcoded avatar palettes/fallback hexes/alpha-suffix tints | semantic theme | 3 systems | High | Absorb chart palette into tokens; avatar palette token; ban raw hex via lint |
| Radius | token scale vs 83 raw values | tokens | 83 raw | Med | Sweep; keep `pill/full` alias decision explicit |
| Shadows / elevation | `shadows` + `shadowUsage` map (barely consumed) vs flat-tint+hairline idiom vs undocumented modal shadows | tokens + documented idiom split | `shadowUsage` 0 consumers | Low | Wire `shadowUsage` or retire it; document the two surface idioms |
| Chart colors | `progressPalette` (light+dark, dataViz/series/tone) | fold into theme tokens | 1 parallel system | Med | Token-owned data-viz ramp |
| Navigation-related UI | `MAIN_TABS` config (good) vs per-feature bespoke headers/back buttons (see Headers) | config-driven | — | Low | Covered by Headers row |
| Motion | `motion` tokens (barely consumed; CSS-string easing) vs 5 pressed opacities vs LayoutAnimation vs gorhom springs | Reanimated-backed motion primitives | 5 opacities | Med | Real motion tokens + one press-feedback spec (Phase 2/3) |

---

## 7. Out-of-Scope Findings (explicitly deferred)

- **Visual redesign of any kind** — colors, typography ramp values, spacing scale, radii, shadows, illustrations (none exist), motion personality: untouched.
- **Consolidation of §6 items** — none performed.
- **Feature work**: real measurement/activity/symptom plan read-models (R-2), draft→form mapping (R-3), person-switching on the Profile hub, appointment anything (does not exist in the app).
- **Backend/data work**: symptom-log `patient_id` vs `profile_id` semantics (the wire was preserved byte-identical; backend contract confirmation needed), `MedicationDetails` stock facts (writers never populate them yet).
- **Docs/product**: README rewrite, DS documentation site, Figma source of truth.
- **Deprecated-runtime cleanup**: unused dependencies left installed (moti, nativewind+tailwind*, chart-kit, expo-router, react-hook-form+zod, expo-symbols, community datetimepicker) — removal is safe hygiene but touches the dependency manifest; deferred to keep this diff reviewable.

---

## 8. Validation Results

All commands run from the repository root. "After" = final state of this pass (re-run after the last edit).

| Check | Command | Before | After |
|---|---|---|---|
| TypeScript | `npx tsc --noEmit` | ❌ exit 2 — **205 errors** | ✅ **exit 0 — 0 errors** |
| Lint | `npx expo lint` | 0 errors / **111 warnings** | ✅ 0 errors / **111 warnings** (identical set; per-file diff = ∅) |
| Tests | `CI=1 npx jest --silent` | 48/49 suites · 587/588 tests (1 flaky failure) | ✅ **49/49 suites · 588/588 tests** (two consecutive full-suite runs green) |
| Flaky-test re-check | `npx jest src/features/progress/hooks/useProgress.test.tsx` ×3 after, ×1 on pristine HEAD (stash) | baseline: failed once in full suite | passes in isolation on both HEAD and after changes → pre-existing flake, documented (R-4) |
| Invalid theme paths | repo-wide path validator script (§3.2) | ~30 invalid | ✅ **0** |
| Invalid `weight=` usages | grep | 83 broken (83 TS errors) | ✅ 98 total, all type-check |
| Wrong `IconButton` props | grep | 1 | ✅ 0 |
| References to removed modules | grep | — | ✅ 0 |
| Unsafe-cast discipline | review | — | ✅ no `any`/`@ts-ignore`/`as` casts were introduced (two pre-existing `as any` payload casts in ReviewScreen left untouched — out of scope) |

---

## 9. Files Changed

**64 files: 46 modified, 18 deleted, +202/−606.** (Also `docs/ui-audit/PHASE-1-STABILIZATION-REPORT.md` created — this file.)

**Design system core (7):**
- `src/components/ui/AppText.tsx` — `weight` prop implemented from existing tokens
- `src/components/ui/FloatingActionButton.tsx` — a11y-state type fix
- `src/theme/types.ts` / `src/theme/light.ts` / `src/theme/dark.ts` — `borders` token wired into `AppTheme`
- `src/components/ui/index.tsx` — *(no change)* `Divider` export verified real (not the removed empty common/Divider)

**Today (9):** `TodayScreen`, `CalendarPerformanceScreen`, `MessagesScreen`, `ReminderOccurrenceDetailScreen`, `MeasurementEntryScreen`, `ActivityEntryScreen`, `SymptomEntryScreen`, `ReminderTimelineItem`, `TodayHeader`*(only via shared fixes — no direct edit needed)* — invalid color paths, title variants, weight (via AppText)

**Treatment (17):** `TreatmentScreen`, `TreatmentHeader` (icon prop), `TreatmentSectionCard` (type import, spacers, brand color, weight casing), `CreateCustomMedicationCard`, `MedicationDetailScreen` (literal spacing preservation, Spacer), `MedicationConditionScreen`, `MedicationRecipientScreen`*(title variant)*, `MeasurementRecipientScreen`, `MeasurementConfigurationScreen`, `SelectMedicationScreen` (isCustom + colors), `SelectMedicationUnitScreen`, `SelectActivityScreen`, `SelectMeasurementScreen`, `SelectSymptomScreen`, `SymptomRecipientScreen`, `ActivityRecipientScreen` (AppTheme import) — plus deleted `TreatmentSectionList.tsx`

**Reminder (9 + 7 deleted):** `ReminderPatternScreen` (type import), `ReminderPatternCard` (onPress), `PatternFormRenderer` (honest contract), `ReminderErrorSummary` (danger→error), `ReminderSection` (heading variant), `ReminderDosePickerModal` (compact removed), `ReminderReviewScreen` (dead asNeeded branches, radius path), `reminderDraft.types.ts` (MedicationDetails fields) — plus deleted `ReminderScheduleSection.tsx`, `ReminderDoseTimeSection.tsx`, and `extentions/medication/**` (7 files)

**Auth (3 + 1 deleted):** `RegisterScreen` (dead auto-login removed), `hooks/index.ts`, deleted `hooks/useLogin.ts`

**Support/Content (3):** `SupportScreen` (color paths), `FAQAccordion` (heading variant), `ContentCardSkeleton` (stale comment updated)

**Progress:** *(none — untouched)*

**API/util layer (4):** `lib/api/endpoints/reminder.ts` (action_reason), `lib/api/endpoints/symptom.ts` (patient_id), `utils/jalaali.ts` (jump init), `features/treatment/hooks/useActivities.ts` (missing `reminderApi` import — crash fix)

**Deleted (18):** `components/common/{Avatar,Divider,ListItem,SectionTitle,index}` (5), `components/feedback/Skeletion.tsx`, `components/layout/SafeAreaLayout.tsx`, `features/auth/hooks/useLogin.ts`, `features/reminder/components/{ReminderScheduleSection,ReminderDoseTimeSection}.tsx`, `features/treatment/components/TreatmentSectionList.tsx`, `features/reminder/extentions/medication/**` (7)

---

## 10. Final Phase 1 Status

## ✅ READY_FOR_PHASE_2

**Rationale:** every known broken UI implementation was either repaired (where safe) or explicitly converted into a documented, typed, behavior-preserving contract with a named owner decision (R-1..R-3). The DS APIs are now real (weight/borders/semantic colors), the compiler enforces the theme/variant/prop contracts going forward (0 TS errors), the full test suite is green, and lint is byte-for-byte at baseline. The remaining fragmentation is fully inventoried (§6) and none of it was prematurely consolidated. No visual direction changed: every fix either restores *declared intent* (invisible controls now visible, emphasis now applied, undefined colors now tokened) or is provably appearance-identical, with the two ±2 px spacer rounding cases listed in §3.17.

**Phase 2 can safely begin with the §6 inventory as its backlog, and R-1 (font assets) as its first design-identity decision.**
