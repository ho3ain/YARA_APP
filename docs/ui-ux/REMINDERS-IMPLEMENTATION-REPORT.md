# Reminders Implementation Report — Current→Target Execution (Prompt 5)

**Feature:** F06 Reminders — authoring pipelines (shared Pipeline B: measurement/activity/symptom + shared screens; Pipeline A medication regression-guarded)
**Method:** CURRENT→UNDERSTAND→DECIDE→IMPLEMENT→VERIFY · Source-of-truth hierarchy: code > API/types > architecture invariants > UX principles > target spec > audit
**Status:** ✅ COMPLETE (all gates green; no fabrication; 2 documented backend/product blockers)

---

## 1. Executive Summary

The shared reminder creation flow had a **P0 dead-end**: the user could pick a pattern, but the Details step rendered *nothing* (the form renderer silently returned `null` for the draft's pattern *string*), no schedule was ever written into the draft (`setSchedule` had zero callers repo-wide), and `finalizeDraft()` could therefore never produce a submittable draft. Every measurement/activity/symptom reminder journey (J-15/16/17) was dead at step 3 of 5.

This prompt implemented the missing contract — **without inventing backend capability**:

1. **PD-03 resolved → structured mapping implemented.** A single conversion module (`draftPatternMapping.ts`) moves values verbatim between the draft's `{pattern, schedule}` shape and the forms' structured `ReminderPattern` union. Both contracts already existed; only the wiring was missing.
2. **Details is now a real step.** It renders the pattern's structured form (time pickers, weekday selector — canonical structured controls), writes the schedule into the draft, gates «ادامه» on form validity (never silent), and shows an **honest unavailable state** for patterns no contract can persist.
3. **PD-08 resolved per pattern/target from DTO evidence.** onceDaily/twiceDaily → all targets (times lists exist in every payload). weekly → measurement only (`week_days` is an explicit contract field); for activity/symptom the frequency enums name a specific-weekdays option but expose no day-list field → documented **BACKEND CONTRACT REQUIRED**, gated with a human Persian reason. interval/cyclic → no truthful contract → unavailable everywhere (documented).
4. **Review is now a trust boundary that can actually pass.** The measurement weekly mapping writes `frequency_type: "specific_weekdays"` + `week_days` verbatim; success resets the in-memory draft (no resubmit/leak); the summary shows the *actual* times and weekday names in Persian.
5. **Pattern selection explains itself.** Cards carry human descriptions and unavailable cards state why they cannot be used (visible, dimmed, `accessibilityState.disabled`) instead of leading to a dead Details step.

Gates: `tsc` 0 errors · eslint 0 errors / **101 warnings (baseline byte-identical)** · `lint:ui` 0/359 · full jest **635/635 (55 suites)** incl. 23 new tests. Pipeline A (medication wizard) untouched and regression-green (J-14).

## 2. Current State Verified (pre-change, re-verified against source)

The P0 root-cause chain, each link read in full this prompt:

| # | Fact | Evidence |
|---|------|----------|
| 1 | `handleSelect` stores a bare string: `setPattern("onceDaily"\|"twiceDaily"\|"interval"\|"weekly"\|"cyclic")` | `ReminderPatternScreen.tsx` |
| 2 | Details rendered `<PatternFormRenderer pattern={draft.pattern} />` — **no `onChange`, no `onValidationChange`** | `ReminderDetailsScreen.tsx` (pre-change) |
| 3 | Renderer returns `null` for a string AND for a structured pattern without `onChange` (double dead-end) | `PatternFormRenderer.tsx` |
| 4 | `setSchedule` had **zero callers** repo-wide → `draft.schedule` never written | grep over `src/` |
| 5 | `finalizeDraft()` requires `targetType+pattern+schedule` → returned `null` forever → `if (!finalDraft) return;` was a silent no-op submit | `reminderDraftStore.ts`, `ReminderReviewScreen.tsx` |
| 6 | Even with a schedule, `validateReminderDraft` requires `draft.startDate`, which nothing set → validation could never pass | `engine/reminderValidation.ts` |
| 7 | Contract vocabulary mismatch: draft uses `"weekly"`, forms union uses `"weekdays"`; forms have `timesPerDay`, draft does not | `types/reminderDraft.types.ts` vs `forms/types/pattern.types.ts` |
| 8 | 7 pattern form components exist; the renderer wired only `OnceDailyForm` + `WeekdaysForm` (twiceDaily/interval/timesPerDay/cyclic/none unwired) | `PatternFormRenderer.tsx` |
| 9 | Review's mapping silently degraded interval/weekly/cyclic to `"daily"` (truth gap); measurement had no weekly mapping at all | `ReminderReviewScreen.tsx` L100–160 |
| 10 | Draft store is plain in-memory zustand; no hydration anywhere (UX-036) | `state/reminderDraftStore.ts` + repo-wide storage grep |

Out of 7 form components, only 3 map to persistable patterns (`OnceDaily`, `TwiceDaily`, `Weekdays`); `Interval`, `Cyclic`, `TimesPerDay`, `None` have **no** backing contract in the shared creation flow and remain unwired by design (honest unavailability), per §48 anti-pattern "no controls that control nothing".

## 3. Target State Implemented

Journey now: **TYPE → PERSON → PATTERN → CONFIGURE → REVIEW → SAVE → PENDING → SUCCESS → LANDING**

- TYPE: unchanged entry points (`TreatmentSectionCard` «+» flows pass `targetType` + `recipientId`).
- PERSON: unchanged canonical recipient pass-through (explicit, preserved, shown on Review).
- PATTERN: five human-labelled cards with descriptions; per-target availability matrix; unsupported cards visible-but-disabled with Persian reasons.
- CONFIGURE: structured form for the selected pattern; values written to the draft on every change **and** seeded on entry (so the visible values always equal the draft values); «ادامه» disabled until the form reports valid.
- REVIEW: summary built from the actual draft (pattern + Persian-digit times + weekday names), medication/measurement/activity/symptom sections, start date shown.
- SAVE: unchanged classified-failure path (Prompt 4: `planSubmitError`, ErrorBanner, draft preserved, retry in place) + one idempotency key per remote call; success → `resetDraft()` → Treatment Home (meaningful landing).
- Pipeline A (medication, 7-screen wizard) deliberately untouched; regression-locked by its suite.

## 4. Product Decisions

| ID | Decision | Rationale |
|----|----------|-----------|
| **PD-03** | **Resolved: structured mapping IS supported by existing contracts — implemented.** The draft union, the forms union, and the schedule slot all pre-existed; the defect was missing wiring. The `"weekly"`⇄`"weekdays"` naming mismatch is absorbed by the single mapping module rather than a risky rename of persisted types. | Code evidence; no schema change needed. |
| **PD-08** | **Resolved per pattern/target** (matrix in §8). Supported → implemented. Not-representable → honest unavailable state with reason. Necessary-but-unsupported → documented BACKEND CONTRACT REQUIRED (weekly for activity/symptom; interval everywhere; cyclic everywhere — see §8/§24). | DTOs read in full; nothing invented. |
| **PD-5a (new)** | Seed times (`08:00`, `20:00`) are *editing affordances*, consistent with the pre-existing `TwiceDailyForm` default; whatever ends up in the draft is always shown verbatim on Review before submit. Not clinical defaults. | §15-allowed: existing, predictable, reversible, visible. |
| **PD-5b (new)** | `startDate` seeds to *today* on Details (operational, not clinical), because `validateReminderDraft` requires it and Review displays it («تاریخ شروع»). No date picker added in this pass (would grow scope; current entry flows all mean "start now"). | Validation contract made explicit. |
| **PD-5c (new)** | Measurement weekly frequency value `"specific_weekdays"` follows the repo's established vocabulary (activity union). The measurement DTO types `frequency_type` as loose `string`, so this cannot break types; flagged for backend confirmation (§24). | Only repo evidence available; documented, not silent. |

## 5. Findings Addressed

| Finding | Register text (verbatim) | Status this prompt |
|---------|--------------------------|--------------------|
| **UX-002-class P0 (J-15/16/17)** | «❌ empty Details step — `PatternFormRenderer` receives the draft's pattern *string* and renders `null`» | **FIXED** — Details renders the structured form; schedule persists; submit completes. |
| **UX-036 · P2** | «Wizard draft in-memory only; process death loses input (zustand stores, no hydration)» | **PARTIALLY ADDRESSED / DOCUMENTED** — process-death behavior investigated; persistence is feasible with the existing AsyncStorage pattern but requires a RESUME-UX decision (see §13/§24). |
| UX-034 · P2 | «Blocked submit shows console.warn only» | Already fixed in Prompt 4 (visible blocked copy); re-verified intact. |
| UX-035 · P2 | «Raw ActivityIndicator on review submit» | Already fixed in Prompt 4 (label «در حال ثبت...»); re-verified intact. |
| UX-038-pattern-cards (audit note) | Pattern cards were titles-only, no descriptions, no availability | **FIXED** — descriptions + disabled-with-reason added. |
| UX-037/UX-038 (register) | Progress-chart staleness / Progress export — F07 | **Out of scope (F07)** — untouched, correctly. |

## 6. Files Changed (8 by this prompt; Prompt 4 files remain in tree)

| File | Change |
|------|--------|
| `src/features/reminder/forms/utils/draftPatternMapping.ts` | **NEW** — the PD-03 mapping module: `draftToFormPattern`, `formPatternToDraftPatch`, `timeOfDayToTimeString`, `timeStringToTimeOfDay`, seed-time constants. |
| `src/features/reminder/forms/utils/draftPatternMapping.test.ts` | **NEW** — 15 tests: verbatim round-trips, null for unmappable patterns, invalid-time rejection. |
| `src/features/reminder/screens/ReminderDetailsScreen.tsx` | **Rewritten** — structured pattern from draft, callbacks wired, mount-time schedule seed, validity-gated «ادامه», honest unavailable state. |
| `src/features/reminder/screens/ReminderDetailsScreen.test.tsx` | **NEW** — 8 tests: renders-not-blank, draft persistence, weekly gate, unavailable states, navigation. |
| `src/features/reminder/screens/ReminderPatternScreen.tsx` | Availability matrix per target; labels/descriptions centralized; disabled reasons; `targetType` from route params. |
| `src/features/reminder/forms/PatternFormRenderer.tsx` | Wired the existing `TwiceDailyForm`; comment updated to document the mapping contract. |
| `src/features/reminder/forms/ui/cards/ReminderPatternCard.tsx` | `disabled`/`disabledReason` props: dimmed style, reason line, `accessibilityState.disabled`, label+reason for SR. |
| `src/features/reminder/screens/ReminderReviewScreen.tsx` | Measurement weekly → `specific_weekdays` + `week_days`; `resetDraft()` on success. |
| `src/features/reminder/engine/reminderSummary.ts` | Truthful summary: times (Persian digits) for daily patterns; weekday names for weekly. |

## 7. Per-Change Detail (mandated template)

**7.1 `draftPatternMapping.ts` (new)**
- **WHAT:** Single conversion point between `ReminderDraft{pattern, schedule}` and `ReminderPattern` union.
- **WHY:** The two representations existed but nothing bridged them (root cause of P0).
- **EVIDENCE:** `reminderDraft.types.ts` (`weekly`, `times/daysOfWeek/intervalHours`) vs `pattern.types.ts` (`weekdays`, `"HH:mm"`).
- **USER BENEFIT:** Chosen times/days survive back-navigation and re-entry; no data loss between steps.
- **IMPLEMENTATION:** Pure functions; `null` for `interval/cyclic/none` (unmappable) and for invalid times; seed times only fill *empty* slots.
- **VERIFICATION:** 15 unit tests incl. round-trip preservation.
- **RISK/TRADEOFF:** Naming mismatch absorbed in code instead of a type rename (rename would touch persisted shapes for no user value).

**7.2 `ReminderDetailsScreen.tsx` (rewrite)**
- **WHAT:** The step now configures the selected pattern and writes `{pattern, schedule, startDate}` into the draft.
- **WHY:** P0 dead-end — this screen rendered nothing and `finalizeDraft` could never pass.
- **EVIDENCE:** Link chain #2–#6 (§2).
- **USER BENEFIT:** A working CONFIGURE step; the values shown are the values saved.
- **IMPLEMENTATION:** `draftToFormPattern` (memo) → `PatternFormRenderer` with `onChange` (→ patch → `setPattern`+`setSchedule`, seeds `startDate` once) and `onValidationChange` (gates «ادامه»); mount-effect seeds the schedule for users who accept the visible times without touching the form; unsupported patterns → unavailable box («تنظیم این الگو فعلاً در دسترس نیست») + disabled CTA, never blank.
- **VERIFICATION:** 8 render/interaction tests.
- **RISK/TRADEOFF:** Seeding writes visible values on entry (documented decision PD-5a/5b; always visible on Review).

**7.3 `ReminderPatternScreen.tsx`**
- **WHAT:** Per-target availability; descriptions; disabled-with-reason cards.
- **WHY:** Choosing an unsupportable pattern previously led to the dead end.
- **EVIDENCE:** DTO matrix (§8).
- **USER BENEFIT:** The user learns *before* tapping what their target supports, in Persian, non-technically.
- **IMPLEMENTATION:** `isPatternAvailable(pattern, targetType)`; reasons from a static map; cards stay visible (§5.5 A5 honest unavailability).
- **VERIFICATION:** Details-side defensive tests; render green.
- **RISK/TRADEOFF:** Availability duplicated defensively in Details (route-params-independent).

**7.4 `ReminderPatternCard.tsx`**
- **WHAT:** Optional `disabled`/`disabledReason`.
- **WHY:** Cards must explain unavailability, not mislead.
- **EVIDENCE:** Audit §48 anti-pattern "controls that control nothing"; §5.5 A5.
- **USER BENEFIT:** Clear, honest, screen-reader-announced options.
- **IMPLEMENTATION:** `Pressable disabled` + `accessibilityState` + dimmed canonical tokens; reason line in `captionSm`.
- **VERIFICATION:** tsc/eslint/lint:ui; not color-only (text + state).
- **RISK/TRADEOFF:** None (additive props, default off).

**7.5 `PatternFormRenderer.tsx`**
- **WHAT:** `case "twiceDaily"` wired to the existing form.
- **WHY:** The form existed but was unreachable.
- **EVIDENCE:** Renderer switch pre-change.
- **USER BENEFIT:** «روزی دوبار» is configurable, not a dead selection.
- **IMPLEMENTATION:** Same props contract as onceDaily.
- **VERIFICATION:** Details test (two slots render; store persists pattern).
- **RISK/TRADEOFF:** None.

**7.6 `ReminderReviewScreen.tsx`**
- **WHAT:** Measurement weekly payload now carries `frequency_type:"specific_weekdays"` + `week_days`; success resets the draft.
- **WHY:** Previously every pattern silently became `"daily"` (days lost) — fabrication by omission.
- **EVIDENCE:** `CreateMeasurementPlanDto{week_days?: number[]}`; activity union's `"specific_weekdays"` vocabulary.
- **USER BENEFIT:** What Review shows (weekly days) is what the server stores.
- **IMPLEMENTATION:** Conditional spread keeps payload shape clean; `resetDraft()` after Toast, before navigate.
- **VERIFICATION:** tsc + full suites; mapping unit-tested upstream.
- **RISK/TRADEOFF:** Value vocabulary flagged for backend confirmation (§24); on rejection the classified error shows and the draft survives for retry.

**7.7 `reminderSummary.ts`**
- **WHAT:** Summary includes the actual times and weekday names.
- **WHY:** Review is the trust boundary; «روزهای مشخص هفته» without the days was not reviewable.
- **EVIDENCE:** UX principle: review reflects the actual payload.
- **USER BENEFIT:** «هفته‌ای در روزهای شنبه، یکشنبه، ساعت ۰۸:۰۰» — clinically meaningful check before save.
- **IMPLEMENTATION:** Uses `WEEKDAYS` labels + `toPersianDigits` (canonical utils).
- **VERIFICATION:** Compiled with suites; values only from draft.
- **RISK/TRADEOFF:** None.

## 8. Data / API Changes — PD-08 matrix (the core contract table)

No endpoint, DTO, or type files were modified. Payloads the flow now produces:

| Pattern | medication (Pipeline B branch) | measurement | activity | symptom (mood) |
|---------|-------------------------------|-------------|----------|----------------|
| onceDaily | createReminder `schedule_config{type:"once_daily", times}` + plan DAILY | `frequency_type:"daily"`, `times_of_day` | `frequency_type:"daily"`, `frequency_config{reminder_times}` | `frequency_type:"DAILY"`, `frequency_config{reminder_times}` |
| twiceDaily | `type:"multiple_times_daily"`, times | `"daily"`, `times_of_day`×2 | `"daily"`, times×2 | `"DAILY"`, times×2 |
| weekly | **gated off** (medication shared branch is legacy-unreachable; Pipeline A owns medication) | **`"specific_weekdays"` + `week_days` — IMPLEMENTED** (value vocabulary flagged §24) | **BLOCKED** — enum has `"specific_weekdays"` but no day-list field → BACKEND CONTRACT REQUIRED | **BLOCKED** — enum has `"WEEKLY_DAYS"` but no visible day-list field → BACKEND CONTRACT REQUIRED |
| interval | BLOCKED — no hourly-interval field in any shared payload | BLOCKED | BLOCKED | BLOCKED |
| cyclic | BLOCKED | BLOCKED | BLOCKED | **Partial contract exists** (`cycle_on_days/cycle_off_days`) but `frequency_type` union has **no cycle value**; combination semantics unspecified → BACKEND CONTRACT REQUIRED (not guessed) |

Unreachable-branch notes kept honest: the shared Review's medication branch and the `if (pattern==="onceDaily"||"twiceDaily") freq="daily"` no-ops for activity/symptom weekly remain as pre-existing code but cannot be triggered for weekly (gated upstream); documented, not silently "cleaned".

## 9–11. UX / Interaction / State-Feedback Changes

- Pattern cards: titles + one-line Persian descriptions; unavailable cards dimmed with reason; press affordance intact for available ones.
- Details: header names the chosen pattern («الگوی «روزی دوبار» — زمان‌های یادآوری را مشخص کنید») so the user always knows WHAT they are configuring.
- «ادامه» disabled until the pattern form reports valid — the *only* disabled state, explained by the form's field-level errors (e.g., weekly with no day selected → gate closed until a day chip is pressed).
- Unavailable state copy: «ثبت زمان‌بندی برای الگوی «…» هنوز پشتیبانی نمی‌شود. لطفاً یکی از الگوهای قابل ثبت را انتخاب کنید.» — no jargon, next action given.
- Review summary now concrete (times/weekdays) — fewest-surprises review.

## 12. Submit · Success · Failure · Retry

- **Submit:** unchanged canonical path; per-call idempotency keys (existing support; no invented protocol).
- **Pending:** label swap «در حال ثبت...» + disabled CTA (Prompt 4, re-verified).
- **Success:** Toast «برنامه ثبت شد» + `resetDraft()` (new) + `Treatment.Home` landing — no confetti, no double-toast.
- **Failure:** `planSubmitError` classified Persian copy in ErrorBanner; draft intact; retry re-executes the same handler in place (no wizard restart). Network copy test-locked.
- **Blocked (validation):** visible copy + disabled CTA; never console-only (UX-034 fix intact).

## 13. Draft Resilience (UX-036)

- In-flow resilience: values live in the store on every keystroke; back-navigation and Details↔Pattern detours preserve everything (mapping rehydrates the form from the draft — unit- and screen-tested).
- **Process death:** draft store is in-memory only (UX-036, register-confirmed). The repo *has* one persistence system (AsyncStorage via `STORAGE_KEYS`, e.g. `settingsStore` hydrate/persist) — so persistence is *feasible without new architecture*. However, persistence without a **resume affordance** is dead weight: every entry re-runs `startDraft` (correct reset), so a hydrated draft would never be surfaced and would only add stale-draft/cross-person overwrite hazards.
- **Decision (documented, not invented):** implement persistence together with a RESUME>RESTART affordance at flow entry (product decision required: where/how to offer resume). Recorded in §24; deliberately not half-built.

## 14. Recipient / Person Selection

Entry points pass `recipientId`/`recipientName` explicitly; Pattern seeds it into the draft; Review displays it; payloads carry `patient_id`/`patientId` from the draft. No re-selection forced mid-flow. PersonPicker component itself untouched (canonical; Prompt-4-consistent). No cross-person write surface changed.

## 15. Medication Pipeline A Alignment

Untouched by design: every frequency option in Pipeline A already maps to real data (Phase 4/verified suites). Regression locked: full jest includes the wizard suites (screens, store, review submit contract, `planSubmitError` network copy). The shared flow's medication branch is legacy-unreachable (Treatment routes medication into Pipeline A) — left intact, documented in §8.

## 16. Today / Notification Integration

- No Today-screen files touched; no schedule model changed for the daily paths (times lists as before).
- Medication reminders: unchanged `createReminder` core contract.
- measurement/activity/symptom: backend auto-creates reminders (documented in code comments; client change adds no new reminder-core writes).
- New weekly measurement mapping: schedule integrity is the backend's recurrence engine; **device verification of actual notification firing UNVERIFIED — DEVICE REQUIRED** (§23).

## 17. Accessibility Changes

- Disabled pattern cards: `accessibilityRole="button"`, `accessibilityState={{disabled:true}}`, label + reason appended («چرخه‌ای. الگوی چرخه‌ای فعلاً در دسترس نیست»).
- Unavailability never color-only: reason text rendered.
- «ادامه» disabled state remains announced by the canonical Button (`accessibilityState.disabled`).
- Details header names the pattern (context for SR users before entering fields).
- Field-level a11y (time picker labels, weekday chips) inherited from Prompt-4-verified primitives.
- **UNVERIFIED — DEVICE REQUIRED:** TalkBack/VoiceOver walkthrough (§23).

## 18. RTL / Persian Changes

- All new copy Persian-first, calm, non-technical; no raw error/HTTP/JSON surfaced (classified copy only).
- Persian digits in the Review summary via canonical `toPersianDigits`.
- Weekday chips use the established Persian single-letter order (ش ی د س چ پ ج) with `row-reverse` (existing `WeekdaySelector`, untouched).
- No `forceRTL`, no blind mirroring; layout via existing canonical spacing/RTL-safe components.
- **Device RTL walkthrough: UNVERIFIED — DEVICE REQUIRED.**

## 19. Responsive / Keyboard

- No fixed heights introduced; unavailable box and forms use canonical spacing/gaps; content scrolls in `ReminderScreenLayout` (Screen scroll).
- CTA stays in the layout footer (existing pattern); nothing new covers fields.
- Small-phone/large-font behavior: **UNVERIFIED — DEVICE REQUIRED.**

## 20. Design System Changes

- Zero new primitives, zero duplicate components, zero new UI libraries. Canonical `AppText`, `Button`, `ReminderScreenLayout`, `TimePickerField`, `WeekdaySelector`, theme tokens only.
- `ReminderPatternCard` extended *within* the DS (additive optional props), consistent with the "extend canonical for generic gaps" rule.

## 21. Tests Added / Updated

- **NEW `draftPatternMapping.test.ts` (15):** formatting edge cases; verbatim onceDaily/twiceDaily/weekly mapping; seeds; `null` for interval/cyclic/none/undefined; missing-time rejection; round-trip preservation.
- **NEW `ReminderDetailsScreen.test.tsx` (8):** not-blank render for onceDaily; schedule+startDate written and navigation on «ادامه»; twiceDaily slots; weekly gate closed→chip→open; interval/cyclic unavailable + cannot advance; weekly gated to measurement.
- No tests weakened, removed, or mocked away. Obsolete: none.
- Fixtures/mocks isolated inside the test files (nav/theme/store seeds); production paths untouched.

## 22. Verification Results

| Gate | Result |
|------|--------|
| `npx tsc --noEmit` | ✅ 0 errors |
| `npx expo lint` | ✅ 0 errors / **101 warnings = baseline byte-identical** (2 transient warnings in the new test file fixed, not silenced) |
| `npm run lint:ui` | ✅ 0 violations / 359 files |
| `npx jest` (full) | ✅ **635/635, 55/55 suites** (one run showed the documented R-4 progress-file flake; it passed in isolation 32/32 and in the full rerun — untouched files, environmental flake class, classified per carried rule) |

## 23. Device Verification

**UNVERIFIED — DEVICE REQUIRED.** Not executed in this environment (no device/emulator): TalkBack/VoiceOver pass, RTL walkthrough, actual notification firing for the new weekly mapping, keyboard-avoidance on small phones, large-font layouts. Everything statically verifiable was verified (§22).

## 24. Remaining Unknowns / Decisions / Backend Contracts

1. **BACKEND CONTRACT REQUIRED — weekly for activity:** `frequency_type:"specific_weekdays"` exists in the enum but no day-list field is exposed. Needed: the field name (analog of measurement `week_days`).
2. **BACKEND CONTRACT REQUIRED — weekly for symptom:** enum has `"WEEKLY_DAYS"` but the day-list field is not visible in `CreateSymptomPlanDto` (possibly inside the untyped `frequency_config` — needs contract confirmation).
3. **BACKEND CONTRACT REQUIRED — cyclic for symptom:** `cycle_on_days/cycle_off_days` exist but `frequency_type` has no cycle variant; combination semantics unspecified. Also PRODUCT DECISION REQUIRED (symptom-specific cyclic UI vs none).
4. **VERIFY-BACKEND (low risk):** measurement `"specific_weekdays"` value chosen from the repo's established vocabulary; DTO types it as loose `string`. On mismatch the server returns a classified error; draft survives; retry works.
5. **PRODUCT DECISION REQUIRED — draft persistence (UX-036):** persistence infra exists; needs the RESUME>RESTART affordance decision (§13) before safe implementation.
6. **Legacy note:** shared-Review medication branch (unreachable; Pipeline A owns medication) still maps every pattern to DAILY — documented, left intact per minimal-change.

## 25. Risks / Regressions / Out-of-Scope

- **Risks:** (a) weekly measurement value pending backend confirmation (§24.4, safe-failure path); (b) unavailable-state copy is static Persian — future i18n must include it; (c) seeded schedule on Details entry (documented decisions PD-5a/5b, always visible on Review).
- **No regressions:** Pipeline A suites green; TreatmentScreen/Today untouched; 635/635.
- **Out of scope (untouched):** Today/Notifications redesign, PersonPicker internals, Progress (UX-037/038 are F07), medication wizard redesign, notification scheduling engine, visual polish beyond the changed surfaces.

## 26. Before → After (headline)

| Before | After |
|--------|-------|
| Details renders nothing (P0 dead-end) | Structured form per pattern; values persist to draft |
| «ادامه» always reachable but submit silently no-ops | Gate closed until valid; submit produces a complete payload |
| `setSchedule` zero callers | Schedule written on change *and* on entry |
| interval/cyclic/weekly led to dead ends | Visible disabled cards + reasons; defensive unavailable state |
| weekly days silently dropped (mapped to daily) | weekly → `specific_weekdays` + `week_days` (measurement) |
| Summary: «روزهای مشخص هفته» (no days/times) | Summary: «هفته‌ای در روزهای شنبه، یکشنبه، ساعت ۰۸:۰۰» |
| Draft leaks after success | `resetDraft()` on success |
| 612 tests | 635 tests (23 new, all green) |

### Definition-of-Done checklist

| Item | Status |
|------|--------|
| No blank Details / no fake controls / no hardcoded schedules | ✅ (unavailable state instead) |
| Every shown value = persisted value | ✅ (mapping + seed write + review renders draft) |
| Structured controls only (no TextInput for known semantics) | ✅ (TimePickerField/WeekdaySelector) |
| Canonical primitives only; no new components/libraries | ✅ |
| Persian classified errors; no raw error exposure | ✅ (`planSubmitError`, reused) |
| Draft preserved on failure; retry in place | ✅ (unchanged, verified) |
| Success → meaningful landing, no spam | ✅ (Toast + reset + Treatment Home) |
| A11y state/labels for new affordances | ✅ (code) / device SR pass UNVERIFIED |
| RTL/Persian digits | ✅ (code) / device UNVERIFIED |
| Tests added, none weakened | ✅ (+23) |
| Gates green | ✅ (tsc 0 / eslint 0e-101w baseline / lint:ui 0 / jest 635) |
| Unsupported contracts documented, not fabricated | ✅ (§8/§24) |

## §51. CURRENT vs TARGET — 17 aspects

| # | Aspect | Current (this prompt) | Target residual |
|---|--------|----------------------|-----------------|
| 1 | Shared Details | ✅ Real structured step, gated CTA, unavailable state | Date-picker for startDate (follow-up) |
| 2 | Pattern | ✅ Descriptions + per-target availability + reasons | — |
| 3 | Schedule | ✅ onceDaily/twiceDaily all targets; weekly measurement | weekly activity/symptom; interval; cyclic (backend) |
| 4 | Review | ✅ Truthful summary incl. days/times; weekly payload honest | Per-line field review table (optional polish) |
| 5 | Validation | ✅ Form-level gate + field errors + visible blocked copy | Summary-of-errors list if forms grow |
| 6 | Submit | ✅ Idempotent keys, pending label, no double-effect | — |
| 7 | Success | ✅ Calm Toast + reset + landing | — |
| 8 | Failure | ✅ Classified Persian banner, draft intact | — |
| 9 | Retry | ✅ In-place, same payload | — |
| 10 | Draft | ✅ Step-detour resilient; seeded consistently | Persistence + RESUME (product decision) |
| 11 | Recipient | ✅ Explicit pass-through, preserved, displayed | — |
| 12 | Medication flow | ✅ Untouched, regression-locked | — |
| 13 | Today integration | ✅ No breakage; untouched | Notification firing on device (UNVERIFIED) |
| 14 | Notification integration | ✅ Unchanged contracts; backend auto-creates | Device verification |
| 15 | A11y | ✅ Disabled states, labels, roles (code) | Device SR pass (UNVERIFIED) |
| 16 | RTL | ✅ Persian-first copy, digits, existing RTL primitives | Device walkthrough (UNVERIFIED) |
| 17 | Responsive | ✅ No fixed heights; scroll layout | Small-device matrix (UNVERIFIED) |

## §52. Self-Review (24 questions)

| # | Question | Answer |
|---|----------|--------|
| 1 | P0 fixed without fabrication? | **YES** — unavailable states for unmappable; real forms for mappable |
| 2 | Every control controls something? | **YES** — forms write to draft (tested); disabled cards control nothing by being disabled |
| 3 | PD-03 resolved from contracts? | **YES** — §4 |
| 4 | PD-08 field sets from repo evidence only? | **YES** — §8; gaps documented |
| 5 | Any invented backend field/semantics? | **NO** — §24 flags the two vocabulary confirmations |
| 6 | Any fake default presented as clinical? | **NO** — seeds are visible editing affordances (PD-5a/5b) |
| 7 | Review reflects actual payload? | **YES** — summary + payload both from draft |
| 8 | Raw errors suppressed? | **YES** — `planSubmitError` reused, no fork |
| 9 | Silent block eliminated? | **YES** — visible copy + gated CTA (tested) |
| 10 | Draft survives back/detours? | **YES** — mapping rehydrates (tested) |
| 11 | Duplicate submission prevented? | **YES** — per-call keys + pending disabled + success reset |
| 12 | Success honest (no client-side success claim)? | **YES** — success only after awaited mutation resolves |
| 13 | Cross-person writes? | **NO** — recipient from draft, unchanged path |
| 14 | Canonical components only? | **YES** — §20 |
| 15 | Tests weakened? | **NO** — only added |
| 16 | Baseline warnings byte-identical? | **YES** — 101 (2 transient fixed properly) |
| 17 | Unrelated features redesigned? | **NO** — Today/Progress/mmed-wizard untouched |
| 18 | Device claims overreached? | **NO** — §23 explicit UNVERIFIED |
| 19 | Documented blockers precise? | **YES** — §24 names missing fields/values |
| 20 | Naming mismatch handled safely? | **YES** — mapping absorbs weekly⇄weekdays |
| 21 | J-14 regression risk? | **NONE** — untouched; suites green |
| 22 | J-15/16/17 now completable? | **YES** (weekly: J-15 only; others onceDaily/twiceDaily) |
| 23 | Critical NO in this review? | **NO** |
| 24 | Report complete & honest? | **YES** — this document |

---

**Status line: REMINDERS IMPLEMENTATION COMPLETE**
