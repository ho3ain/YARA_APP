# Treatment Implementation Report — Target-State Execution (Prompt 4)

**Date:** 2026-09-08 · Basis: `7b8652a` + `docs/ui-ux/TARGET-STATE-SPECIFICATION.md` v1.0.0 (§6.5) + `FEATURE-BY-FEATURE-UX-AUDIT.md`
**Verification at close:** `tsc --noEmit` **0** · `eslint` **0 errors / 101 warnings (baseline unchanged)** · `lint:ui` **0 violations / 358 files** · jest **612/612 (53/53 suites)** — full suite; treatment+reminder scoped suites 140/140.

---

## 1. Executive Summary

Treatment moved from "partly fictional dashboard with dead controls" to a truthful, honest-state feature: mock data is gone (deleted, not relabeled), the fabricated item-detail story is replaced by real backend fields, every remaining visible control works, plan creation now communicates success and classified failures in human Persian, and the raw-error leak is closed. Net code delta: **−85 lines** (264+/349−) — truth removed more than it added.

## 2. Current State Verified (pre-change, re-verified against source)

- `TreatmentScreen.tsx` rendered `treatmentMockData` for measurement/activities/mood (only medication was real) — UX-003 present.
- `treatmentMockData` contained 1 fake medication + 1 fake measurement record («قند خون ۱۱۲») — fabricated health values.
- `handlePressStart` was an **empty function** wired to every section's `onPressStart` prop — and the prop itself was never invoked by `TreatmentSectionCard` (dead in both directions).
- `MedicationDetailScreen` ignored `itemId` entirely and rendered a **hardcoded story for every item**: «استامینوفن», «موجودی ۲۹ عدد», «هر روز ساعت ۸:۰۰», «یادآوری‌ها فعال» — plus pause/delete `TextButton`s whose handlers were empty (UX-001). `actionText` chips looked tappable but were static text (UX-032).
- `MedicationWizardReviewScreen` submit succeeded **silently** (reset+navigate, UX-010) and on server failure surfaced **raw `err.message`** (UX-012); the network-branch message was already good (and test-locked).
- Shared `ReminderReviewScreen` (measurement/activity/symptom plans created from Treatment flows): silent success, generic `Alert` failure, blocked-submit explained only by `console.warn` (UX-011/034), unused `ActivityIndicator` import (UX-035).
- **Backend contract verification (drives PD-01/PD-02):** `medicationApi` has NO pause/delete endpoints; `measurementApi/activityApi/symptomApi` have `createPlan` + catalog/log endpoints but **NO plan read endpoints**. Only medication has a read model (`listPatientMedications`, incl. truthful `is_active`, condition fields, `created_at`).

## 3. Target State Implemented (→ from Target-State Spec §6.5)

Truth-first Treatment home (real data or honest empties, distinct error state, truthful counts), truthful medication detail (real fields only), no dead affordances, explicit success/failure/pending on creation, classified human error copy with zero raw leakage, no invented backend behavior.

## 4. Product Decisions

**PD-01 (pause/delete semantics) — RESOLVED: Option B (remove misleading affordances).**
Evidence: no pause/delete endpoints exist in `medicationApi` (full surface inspected: catalog/conditions/my/create/plan/preview/inventory only). Inventing endpoints or UI-only mutations is forbidden. The «توقف یادآوری‌ها»/«حذف …» buttons and the internal `TextButton` were **removed**. The prompt's own rule governs: "A visible control that does nothing is a product defect." When the backend ships these capabilities, the actions return with real semantics + confirmations (recorded in Target-State PD-01 as still-open product decision for that future work).

**PD-02 (measurement/activity/mood read models) — RESOLVED: honest empty states.**
Evidence: no plan read endpoints exist for those domains. The mock file was **deleted** (sole consumer was `TreatmentScreen`; verified). Each section now renders its real empty state: the section's own approved copy (`emptyTitle`/`emptyDescription` — «هنوز اندازه‌گیری ثبت نشده است» …) plus an explicit future note for the three sections without read models: «نمایش فهرست این بخش به‌زودی اضافه می‌شود.» — truthful future-state language sanctioned by the target-state spec. Counts are real by construction (they count rendered items; medication counts = real API rows).

## 5. Findings Addressed

| ID | Was it present? | Action |
|---|---|---|
| UX-001 (dead pause/delete) | Yes — empty handlers | **Fixed (PD-01-B):** buttons + `TextButton` + empty handlers removed; no dead controls remain |
| UX-003 (mock-as-real) | Yes — 3 sections + mock medication row | **Fixed (PD-02):** `treatmentMockData.tsx` deleted; honest empty + future note |
| UX-010 (silent med-plan success) | Yes | **Fixed:** success Toast «برنامه دارویی ثبت شد / به فهرست درمان شما اضافه شد.» before reset+navigate (truthful: creation succeeded) |
| UX-011 (shared review silent/generic/raw spinner) | Yes | **Fixed:** success Toast «برنامه ثبت شد»; `Alert` replaced with inline `ErrorBanner` + classified copy; draft preserved on failure |
| UX-012 (raw `err.message`) | Yes | **Fixed:** `planSubmitError()` classifier (SalamatError codes → human Persian; network branch keeps the test-locked wording); zero raw exposure |
| UX-030 (wizard order) | Yes | **Not changed — PRODUCT DECISION pending (PD-flow):** order fixed in both paths; review-before-commit preserved. Documented, not silently absorbed |
| UX-031 (expansion resets) | Yes | **Deferred (explicitly LOW per spec §6.5 TS-TREATMENT-STATE-001):** trivial-cheap bar not met; component-local state kept |
| UX-032 (fake `actionText` affordance) | Yes | **Fixed:** `actionText` field removed from `TreatmentDetailBox` entirely |
| UX-034 (blocked submit unexplained, shared review) | Yes | **Fixed:** visible «برای ثبت، مراحل قبلی را کامل کنید.» + banner |
| UX-035 (raw `ActivityIndicator`) | Yes (unused import) | **Fixed:** removed |

**New finding fixed during verification (not in audit):** the Treatment home settings `IconButton` had no accessibility label → added `accessibilityRole="button"` + `accessibilityLabel="تنظیمات درمان"`.

**Discovery recorded (detail-screen fabrication):** beyond the audit's "static render" note, the detail screen rendered *specific fabricated clinical values* (drug name, stock 29, schedule times, active reminders) for every item of every section. This is now impossible by construction: the screen renders only backend-returned fields.

## 6. Files Changed (7)

| File | Change |
|---|---|
| `src/features/treatment/screens/TreatmentScreen.tsx` | mock removed; `isError/refetch` wired; screen-level `ErrorState`; dead `handlePressStart` + `onPressStart` wiring removed; future-note per section; settings gear labeled |
| `src/features/treatment/components/TreatmentSectionCard.tsx` | dead `onPressStart` prop removed; empty state upgraded to section-approved copy + optional honest note |
| `src/features/treatment/constants/treatmentMockData.tsx` | **deleted** (fabricated health data) |
| `src/features/treatment/screens/MedicationDetailScreen.tsx` | rewritten truthful: real fetch by `itemId`, loading/error/not-found states, real boxes (identity/status/condition/Jalali registration date), fake boxes + pause/delete + `TextButton` + `actionText` removed; `direction: "rtl"` no-op ternary fixed |
| `src/features/reminder/screens/medication/MedicationWizardReviewScreen.tsx` | success Toast; classified failure copy via shared helper |
| `src/features/reminder/screens/ReminderReviewScreen.tsx` | success Toast; `ErrorBanner` + classified failure (Alert removed); validation blocked-state visible; unused `ActivityIndicator` import removed |
| `src/features/treatment/utils/planSubmitErrors.ts` | **new** — shared human-error classifier (network/SalamatError codes/generic) |

## 7. Components Changed
`TreatmentSectionCard` (API: removed dead prop, added optional `emptyNote`), `TreatmentDetailBox` (local to detail screen; `actionText` removed). No canonical DS component was modified.

## 8. Data / API Changes
**None.** No endpoints added/removed/changed; no models altered. All rendering now derives from existing `GET /medication/my` response fields only.

## 9–11. UX / Interaction / State-Feedback Changes
- Treatment home: distinct loading (spinner) / error (ErrorState+retry) / per-section honest empty; counts truthful.
- Detail: loading / error+retry / not-found-empty / populated — all distinct; no fabricated fields; Jalali registration date via the canonical `formatJalaliDayFa`.
- Creation (both pipelines): SUBMIT → pending (existing button states) → success Toast + landing on updated Treatment home / failure → inline classified banner + intact draft + retry.
- Feedback follows the global constitution: important success & failure communicated, no Alert-as-error, no toast spam (one toast per completed plan).

## 12. Accessibility Changes
Settings gear labeled (role+Persian label); `ErrorBanner` text adjacent to the action; status via text («فعال/غیرفعال»), not color-alone. Existing labels/roles untouched. Screen-reader *rendering* — DEVICE VALIDATION REQUIRED.

## 13. RTL / Persian Changes
All new copy natural Persian; «فعال/غیرفعال», «تاریخ ثبت» Jalali-pinned to the parity-tested engine; detail `direction` ternary `isRTL ? "rtl" : "rtl"` simplified to plain `"rtl"` (behavior-identical hygiene). Chevron conventions untouched.

## 14. Responsive Changes
Layouts unchanged structurally; empty-states use short copy lines that wrap; no fixed heights added. Small-device rendering — DEVICE VALIDATION REQUIRED.

## 15. Design System Changes
Only canonical primitives used (`ErrorState`, `EmptyState`, `Spinner`, `Card`, `AppText`, `AppIcon`, `ErrorBanner`, Toast via canonical `toastConfig`). Zero new tokens/hex/radii; zero duplicate components; `planSubmitErrors` is a util, not a UI fork. No new exceptions registered.

## 16. Tests Added / Updated
**None modified, none weakened.** The wizard failure test asserts the network-branch copy — preserved verbatim by design of the classifier. (No test asserted the mock data, the dead buttons, or the raw error message, so nothing needed updating.)

## 17. Verification Results
`npx tsc --noEmit` → **0 errors** · `npx expo lint` → **0 errors / 101 warnings (byte-identical baseline)** · `npm run lint:ui` → **0 violations / 358 files** · scoped jest (reminder+treatment) → **140/140** · **full suite → 612/612, 53/53 suites** (one mid-session run showed 2 progress failures — the documented R-4-class environmental flake in files untouched by this task; both passed in isolation and on full-suite rerun; not claimed fixed).

## 18. Device Verification
**UNVERIFIED — DEVICE REQUIRED:** rendered hierarchy of the new empty/error states, screen-reader output (new labels, toasts), small-phone fit of detail boxes, keyboard flow in the wizard, and real network failure shapes against the classifier.

## 19. Remaining Unknowns
Real server error payloads during plan creation (classifier's SalamatError branch is code-verified, not server-verified) · whether `is_active=false` medications still generate reminders (copy deliberately makes no delivery claims) · backend plan-read/pause/delete roadmap.

## 20. Remaining Product Decisions
- **PD-01 future half:** pause/delete semantics once backend endpoints exist (reintroduce with confirmation model).
- **PD-02 future half:** wire real read-models for measurement/activity/mood when plan-read endpoints ship; remove the «به‌زودی» notes then.
- **PD-flow (UX-030):** wizard step order — untouched, pending product decision.
- **PD-03/R-3 (out of this prompt's scope):** the shared flow's empty Details step lives in Reminders — **OUT OF SCOPE — FOLLOW-UP PROMPT** (Treatment's dependency is limited to the shared review screen, which this prompt fixed).

## 21. Risks / Regressions
- Users who previously created measurement/activity/symptom plans (possible via the shared flow) now see an honest empty list with a «به‌زودی» note instead of fabricated rows — a *truthfulness regression vs. completeness trade*, deliberate and spec-sanctioned.
- Removed delete/pause: until backend support, item management is read-only — the buttons no longer promise otherwise.
- The not-found state on detail covers items deleted server-side between list and detail; message guides back to the Treatment list.

## 22. Explicit Out-of-Scope Items
R-3 Details-step content (Reminders prompt) · Today's feedback/truth items (Today prompt) · wizard step-order changes (PD-flow) · Progress linkage · Settings hub · any backend work.

## 23. Before → After (headline)

**BEFORE:** 3 of 4 sections showed fabricated measurements/activities; every item detail showed a hardcoded fake story (specific drug/stock/schedule) with pause/delete buttons that did nothing; plan creation ended silently or with raw English error text.
**AFTER:** every visible value is real backend data or an explicitly honest empty/future state; every visible control works; creation success and failure are communicated calmly in Persian with the draft always preserved; zero raw technical exposure.

## 24. Definition-of-Done Checklist (§32 of the prompt)

- **TRUTH:** no mock-as-real ✅ · counts truthful ✅ · status truthful (is_active) ✅ · loading/empty/error distinct ✅ · detail routing type-correct (med-only reachable; others honest) ✅ · no implied capability ✅
- **ACTION INTEGRITY:** no dead controls ✅ · pause/delete explicitly resolved (removed, PD-01-B) ✅ · n/a confirmations (no destructive actions remain) ✅ · pending/success/failure clear ✅ · recovery = retry-in-place with intact draft ✅
- **CREATION:** wizard coherent ✅ · draft persistence intact ✅ · review-before-commit intact ✅ · structured controls untouched ✅ · submit feedback clear ✅ · success communicated ✅ · lands on updated context ✅ · failure keeps work ✅
- **FRICTION:** no new typing/decisions added; primary actions unchanged-obvious; safety friction (review) preserved ✅
- **FEEDBACK:** no silent important success/failure ✅ · no raw technical errors ✅ · proportional (single toast) ✅ · canonical primitives only ✅
- **ACCESSIBILITY:** labels/roles present (incl. new gear label) ✅ · targets unchanged ✅ · state not color-alone ✅ · dynamic text/layout-safe copy ✅ · DEVICE VALIDATION REQUIRED (SR rendering) ⏳
- **RTL/PERSIAN:** doctrine intact ✅ · Jalali via canonical engine ✅ · long-string-safe copy ✅
- **RESPONSIVE:** no fixed heights; wrapping copy ✅ · DEVICE VALIDATION REQUIRED ⏳
- **DESIGN SYSTEM:** canonical-only, zero hardcoded visual values introduced, zero duplicates, zero new exceptions ✅
- **VISUAL:** Phase-3 language preserved; hierarchy served by content honesty, not decoration ✅
- **QUALITY:** tsc 0 ✅ · eslint 0e ✅ · lint:ui 0 ✅ · full suite 612/612 ✅ · no test weakened/deleted ✅ · no architecture regression ✅

---

## 25. Redesign — «برنامه درمان» hub (2026-10-29)

**Scope:** visual/interaction redesign of the Treatment home screen only. Backend, APIs, routes, permissions, data models and every downstream flow are untouched (`GET /medication/my`, `/medication/my/plans`, `/medication/my/inventory/:patientMedicationId`, `/measurement/plans` unchanged).

### 25.1 What changed

| Area | Before | After |
|---|---|---|
| Header | full `Header` with hamburger + settings icon | `TreatmentHomeHeader` — one small centred title + `minHeight: spacing["6xl"]` band carrying three stacked SVG wave `Path`s at `opacity` 0.05 / 0.08 / 0.12 in `theme.colors.action.primary`. Separation is drawn, not boxed. |
| Sections | `TreatmentSectionCard` (icon + border + elevated card, 284 lines) | `TreatmentAccordionSection` — borderless, iconless, plain title row with a bottom-left chevron; open/closed is the only affordance. |
| Sections list | 4 visible with icons | همان چهار بخش: «داروها، اندازه‌گیری‌ها، فعالیت‌ها، علائم و حال‌وروحی» (mood copy updated in `treatmentSections.tsx`). |
| Empty section | one flat line of copy | `TreatmentEmptyInvite` — dashed box, «هنوز چیزی اضافه نکرده‌اید!» + the section icon, whole box presses into that section's add flow. |
| Filled medication | `MedicationRow` list | `MedicationSummaryCard` — three lines (name · schedule · remaining stock) with an `AlarmClock` affordance; stock ≤ `refill_threshold` renders in `warning`; no plan → «بدون برنامهٔ مصرف»; no stock → «موجودی نامشخص» (never a fabricated `۰`). |
| Add | per-section buttons | `TreatmentAddFab` — floating bottom-right `Plus`, `spacing["5xl"]`, `borderWidth: 1.5`, `theme.shadows.md`; opens the canonical `Sheet` with four rows «افزودن در <بخش>». |
| Deleted | `components/TreatmentSectionCard.tsx` | removed (its only consumer was this screen). |

### 25.2 Read models and the N+1 decision (revisited)

The earlier "do not use plans/inventory" note is superseded: the three-line card is only truthful if it can show schedule and stock, and both already exist as endpoints.

- `useMedicationPlans(patientId, { enabled })` → `medicationKeys.plans` — the plan list, used to derive a schedule label.
- `useMedicationInventories(patientId, ids, { enabled })` → per-id inventory keys, `retry: 0`, capped at `TREATMENT_INVENTORY_FANOUT_LIMIT = 12`.
- **Both are enabled only while `hasPatientContext && medicationSectionOpen`** — the medication section opens by default, so the first paint costs the same reads as before; the other three sections never trigger them.
- Inventory failures are silent by design (no error banner): a missing stock degrades to «موجودی نامشخص» rather than blocking the section.

### 25.3 Formatting helpers (new, pure, unit-tested)

`src/features/treatment/utils/medicationScheduleLabel.ts` — `formatClockFa`, `formatPlanFrequencyFa`, `formatMedicationPlanScheduleFa` (at most 2 times, then «و بیشتر»), `dosageUnitWordFa`, `formatRemainingCountFa`. All Persian digits via `toPersianDigits`/`padPersian`; day-part vocabulary comes from the canonical `dayPartLabelFa` (5–12 صبح، 12–17 بعدازظهر، 17–21 عصر، otherwise شب).

### 25.4 Verification at close (executed, not inferred)

- `npx tsc --noEmit` → **0 errors**
- `npx eslint` on the six new/rewritten files → **0 errors / 0 warnings**
- `npm run lint:ui` → **1 violation, pre-existing and unrelated**: `src/features/treatment/screens/medicationManagement/medicationManagementShared.tsx:199` (`gap: 12`). Left untouched on purpose — it belongs to a different screen and fixing it needs an exception note.
- `npx jest --silent` → **159/159 suites, 1403/1403 tests** (baseline before this work: 157 suites / 1375 tests; the two new suites are `medicationScheduleLabel.test.ts` 10 tests and `TreatmentScreen.test.tsx` 18 tests). No existing test was weakened or deleted.
- Not executed (cannot be, from here): real-device visual/RTL/ScreenReader pass.

### 25.5 Test contract locked by `TreatmentScreen.test.tsx`

No settings or hamburger control, exactly one centred title · exactly four sections, medication open first · section header toggles open/closed · dashed invite + requested copy when empty, and each invite routes to its own add flow · manual symptom entry stays a real action inside the mood section · three-line card content, plan/stock read only through the real hooks · «موجودی نامشخص» instead of a fake zero · «بدون برنامهٔ مصرف» when no plan came back · card → `ItemDetail`, alarm → `MedicationReminderSettings` (`{localId}` when a local record exists) · spinner while loading, real retry on failure · FAB always present, opens the chooser and starts the chosen flow.

---

## 26. Redesign pass 2 — gradient wave header, real motion, Today alignment (2026-10-29)

Second pass on the same surface, driven by stakeholder review. Scope again: Treatment home + Today home. Backend, routes, permissions, data models and the medication read models untouched.

### 26.1 What the review asked for, and what shipped

| # | Feedback | Change |
|---|---|---|
| 1 | The empty box was wrong: no sub-text at all, and the plus must be replaced by the section's own icon, bigger, with no ring around it | `TreatmentEmptyInvite` now renders **one line** («هنوز چیزی اضافه نکرده‌اید!») and the section glyph at `icons.lg` (24) as the leading element. `caption` prop deleted, all call sites updated, the explainer copy removed. |
| 2 | The accordions must open smoothly, not snap | `components/motion/Collapse` (measured height + fade, token-driven duration, reduce-motion → 0) wraps every section body; `components/motion/RotatingChevron` replaces the icon swap with a 0°→180° rotation (mirrored in RTL). |
| 3 | Floating button colour is weak; the word «افزودن» must sit next to the plus | `TreatmentAddFab` (white circle + teal outline) deleted; `components/ui/FloatingAddButton` is a filled brand capsule — `action.primary` with `text.inverse`, plus + label. Shared by Treatment and Today. |
| 4 | Sections are glued to the header and to each other | Body `paddingTop` = `lg` on top of the band's own `xxxl` bottom room; section spacing reduced to `md` between headers. More air above, less between. |
| 5 | Header copy must be a little larger and bolder | Title is `headingMd` (20) / `bold`, centred. |
| 6 | The header design itself is not acceptable — gradient + wave | New `components/ui/WaveHeader`: one SVG band = diagonal two-stop gradient + one shallow wave filled with the page colour. No border, no shadow, no second curve. |

### 26.2 Wave header — the decisions behind it

- **One wave, filled with the page colour.** A second decorative curve would advertise the seam; filling the wave with `background.primary` makes the gradient *become* the page.
- **Fixed, not scrolled.** The band stays put while the body scrolls under it, so the surface boundary never travels.
- **Seamless status bar.** `Screen` gained `topInsetColor` (the only file allowed to touch safe-area context), so the notch strip continues the band's start colour instead of the page colour.
- **Tokens, not literals.** `theme.colors.header.{primary,secondary}` = `{ from, to, foreground }`, defined in both themes (light/dark) so the guardrails' *no hex in features* rule still holds and dark mode keeps the same silhouette.
- **Colour choice, measured.** Light `primary` = brand-500 → brand-700. White on the lightest corner is 3.65:1 and ≈5:1 under the title; the band therefore carries **only** the 20/700 title and 24pt icons (WCAG large-text / non-text: 3:1). No small text sits on a gradient — that is what keeps the band soft instead of darkening it for an 11px caption. Light `secondary` (Today) = health-500 → health-600 with `health-50` foreground (6.5:1). Dark keeps both bands inside the foundation ramp (#174A46→#103733, #285149→#183D3D; foreground ≥ 8:1).
- **Locked by test.** `visual/contrast.test.ts` now gates every band stop at ≥ 3:1 for its foreground, in both appearances — a prettier paler band cannot ship.

### 26.3 Today home

| Area | Change |
|---|---|
| Header | Secondary band (`header.secondary`) with the same wave; reading right→left: calendar · flame + streak count (immediately adjacent) · envelope. `CircleUser` shortcut removed from the header (the account tab still owns it). Messages glyph is now `Mail`. |
| Streak truth rule | A value is drawn **only** when the server returned a real positive count. Zero, loading and unavailable render nothing at all — no `۰`, no «اطلاعات در دسترس نیست», no spinner. `aria-label` is emitted only for the drawn case. |
| Week strip | Arrow buttons deleted. `components/motion/SwipePager` pages week-by-week from the strip itself (resisted drag, commit on distance or velocity, vertical scroll wins). Screen readers keep previous/next through `accessibilityActions`. Day cells now `flex: 1` with `radius.lg`. |
| Divider | One `hairline` under the strip — today's frame ends there, the reminder list is its own surface. |
| Add action | The same `FloatingAddButton` + the same `TreatmentAddSheet`, routing into the existing Treatment creation screens via the tab. One creation system, two entry points. |

### 26.4 Shared components added

`components/ui/WaveHeader.tsx` · `components/ui/FloatingAddButton.tsx` · `components/motion/Collapse.tsx` · `components/motion/RotatingChevron.tsx` · `components/motion/SwipePager.tsx` (Reanimated stays inside `components/motion`, per the `raw-reanimated` guardrail) · `features/treatment/components/TreatmentAddSheet.tsx`. `SECTION_ICONS` / `SECTION_ADD_ROUTES` moved into `constants/treatmentSections.tsx` so both screens read one map.

### 26.5 Verification at close (executed)

- `npx tsc --noEmit` → **0 errors**
- `npx eslint` on every changed/new file → **0 errors, 0 warnings** (the 5 `react-hooks/set-state-in-effect` errors in `*RecipientScreen` are pre-existing at `9ad9521`, verified by stashing the work and re-running)
- `npm run lint:ui` → **1 violation, pre-existing** (`medicationManagementShared.tsx:199`, other screen)
- `npx jest --silent` → **160/160 suites, 1414/1414 tests** (baseline before this pass: 159/1403; +`PersianWeekCalendar.test.tsx` 5, +7 rewritten Today tests)
- New/updated test contracts: no arrows in the strip; week paging via accessibility actions; dashed invite is a single line; FAB is a labelled capsule; Today header keeps calendar + inbox, drops the profile shortcut; streak hidden at 0/loading/unavailable; FAB opens the shared chooser and routes to `Tabs.Treatment` + the section's creation screen.
- Still not executed (cannot be, from here): real-device visual/RTL/ScreenReader pass, and the vector render was judged from a static mock of the final geometry, not from the device.

---

## 27. Fix pass — the accordions that never opened, and the iOS action sheet (2026-10-29)

### 27.1 The bug (root cause, not a symptom patch)

Tapping a section header flipped its state, but no body appeared. `Collapse` measured the child with `onLayout` **inside its own 0-height, `overflow: hidden` clip**. The clip is the parent, so the measured height came back as the clip's height (0), and the animated height stayed `0 * progress = 0` forever — the section was "open" and invisible at the same time. The same fault hit the empty invite, which is why «هنوز چیزی اضافه نکرده‌اید!» never showed either.

What changed in `components/motion/Collapse`:

- The child is **in flow until the natural height is known**, and out of flow (absolute) only afterwards — so the first measurement is never constrained by the clip that is waiting for it.
- **Fail-open**: while no height is known, an open section uses a plain `height: "auto"` style and a closed one `0`. The animated style only ever carries real numbers (an animated `undefined` was evaluated by Reanimated, which is what turned "open" into 0 in the first place).
- `RotatingChevron` was relying on the whole `useMotion()` object as an effect dependency — that object is recreated on every render, so the effect restarted continuously and the chevron could sit at rest while the prop said `expanded`. Its effect now depends on the resolved duration number. `Collapse` was fixed the same way.
- Locked by `components/motion/Collapse.test.tsx` (4 tests: closed stays 0, **open is never clipped before measurement**, measurement is taken, pointer/a11y state) plus a `TreatmentScreen` test that opens a section and asserts its body is not 0-high with the invite visible.

### 27.2 The add action is now an iOS-style action sheet

`TreatmentAddSheet` keeps the canonical `Sheet` (slide-up, backdrop, drag-to-dismiss, Android back, dialog semantics) and only changes the content grammar to the platform's: a muted question «چه چیزی را اضافه می‌کنید؟», one rounded group with the four sections separated by hairlines, then a separate, semibold **«انصراف»** group. No fake header bar. It is the same component Today opens, and the rows still route through `SECTION_ADD_ROUTES`.

### 27.3 Verification

`tsc --noEmit` 0 · `eslint` 0/0 on all changed and new files · `lint:ui` unchanged (1 pre-existing, other screen) · `npx jest --silent` **161/161 suites, 1424/1424 tests**.
