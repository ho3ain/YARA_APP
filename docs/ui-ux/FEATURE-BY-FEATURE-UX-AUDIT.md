# YARA Feature-by-Feature UX Audit

**Document:** `docs/ui-ux/FEATURE-BY-FEATURE-UX-AUDIT.md` · Version 1.0 · Date: 2026-09-08
**Basis:** commit `7b8652a` (post Phase 1–4, post UX-PRINCIPLES 1.0.0) · Branch `main`
**Standard applied:** `docs/ui-ux/UX-PRINCIPLES.md` (§ references below point to its rules)
**Method honesty:** code-level reconstruction only. **No device, emulator, screen reader, camera, or push infrastructure exists in this environment.** Everything marked DEVICE-VERIFY was inspected in code but cannot be confirmed as rendered/audible behavior.

---

## 0. Audit Metadata

| Item | Value |
|---|---|
| App | YARA (`patiennt-app` v1.211.12) — Persian-first patient/caregiver health companion |
| Repos audited | Full `src/` tree: 12 feature folders, 9 navigators, 66 screen files, 22 UI primitives, 6 feedback components |
| Screens inventoried | **66** user-facing screen files (§4.2) |
| Features discovered | **15** (§4.1) |
| Journeys reconstructed | **40** (J-01…J-40, §6 per feature + §11 matrix) |
| Findings | **54** (UX-001…UX-054): P0 ×3 · P1 ×9 · P2 ×18 · P3 ×14 · INFO ×7 · UNKNOWN ×3 |
| Cross-feature patterns | 10 (§7) |
| Design-System / pattern gaps | 9 (§8) |
| Changed code | **None.** This task produced this document only. |

## 1. Audit Objective

Reconstruct how a real user currently experiences YARA — every feature, screen, journey, and state — and document it with evidence, evaluated against UX-PRINCIPLES.md, so the next stage can make feature-by-feature product decisions **without repeating this discovery**. This is diagnosis, not treatment: no redesigns, solutions, or code changes are proposed or made.

## 2. Methodology

Per feature: (A) discovery from routes/navigators/imports — never filenames alone; (B) screen inventory with routes, entries, exits, overlays, forms, data deps; (C) journey reconstruction ENTRY→ACTION→…→RESULT with step/tap/typing counts; (D) user-intent analysis; (E) cognitive load; (F) information architecture; (G) CTA analysis; (H) state matrix (NO DATA / NOT LOADED / FAILED / UNAVAILABLE / ZERO distinguished); (I) error & recovery via *what happened / what can I do / what happens next*; (J) forms; (K) navigation; (L) overlays vs Phase-2 taxonomy; (M) accessibility (code-verifiable vs device-verifiable separated); (N) RTL/Persian vs Phase-2 conventions; (O) responsive; (P) DS compliance (compliant / intentional exception / questionable / violation / unknown); (Q) visual UX vs Phase-3 direction; (R) content/UX writing; (S) micro-interactions; (T) performance-as-UX.

Severity: P0 critical · P1 major · P2 moderate · P3 minor · INFO observation · UNKNOWN insufficient evidence. Priority = impact × frequency × task importance × confidence (HIGH/MED/LOW → CRITICAL/HIGH/MEDIUM/LOW/OBSERVATION). Problem categories per §10 of the task spec (UX/UI/Nav/A11y/RTL/Content/State/DS/Trust…). Where the repository does not establish intent: **PRODUCT DECISION REQUIRED** — never invented.

## 3. Source Documents

Phase 1 STABILIZATION-REPORT · Phase 2 DESIGN-SYSTEM + MIGRATION-MATRIX + EXCEPTIONS (E1–E18) + CONSOLIDATION-REPORT + CANONICALIZATION-PLAN · Phase 3 VISUAL-BASELINE + VISUAL-DIRECTION + VISUAL-REDESIGN-REPORT · Phase 4 BASELINE + QA-MATRIX + RELEASE-READINESS-REPORT · Phase 5 Step 1 UX-PRINCIPLES.md. All cross-checked against live source; discrepancies are logged in §19.2 (docs↔code) rather than silently resolved.

---

## 4. Product / Feature Inventory

### 4.1 Canonical feature list (derived from repository evidence)

Launch phase machine (`RootNavigator.tsx:76-82`, verified): `loading → auth → pin → onboarding → main`, navigator re-keyed per phase.

| # | Feature | Core screens/routes | Classification | Priority |
|---|---|---|---|---|
| F01 | App Launch & Bootstrap | `App.tsx`→`AppBootstrap` (fonts, Ionicons, stores) → `AuthLoadingScreen` | Infrastructure-facing, core enabler | Core |
| F02 | Authentication & App Lock | Login (phone→OTP), Register, ForgotPassword, `PinScreen` (background-lock) | Core | Core |
| F03 | Onboarding / Profile Creation | `Account.Onboarding` → CreatePatient / CreateCaregiver (skip allowed) | Core (first-run gate) | Core |
| F04 | Today / Home (tab) | `Today.Home` + week strip + header; stack: Calendar, Messages, ReminderDetail, 3 entry screens | Core (daily loop) | Core |
| F05 | Treatment (tab) | `Treatment.Home` (+Settings hub alias, ItemDetail, AddCareRecipient) | Core | Core |
| F06 | Reminders (creation flows hosted in Treatment stack) | 5 shared screens (Pattern/Details/Review…) + 5 medication-wizard screens + 5 treatment flow screens | Core | Core |
| F07 | Progress | `Progress.Home` (+Customize, ExportPdf, GrantedView, OnlineView) | Secondary (from Profile hub) | Secondary |
| F08 | Calendar & Date/Time | `PersianWeekCalendar` strip, `CalendarPerformanceScreen`, Jalali `CalendarPickerModal`, `TimePickerClock`, wheel/dose pickers | Core support | Core |
| F09 | Person / Profile Selection | Canonical `PersonPicker` (Sheet) + progress adapter; recipient steps in flows | Core support | Core |
| F10 | Account / Profile Hub | `Account.Home` (ProfileHomeScreen), Details, Edit*/Create* profiles | Secondary | Secondary |
| F11 | Support (tab) | `Support.Home` (channels, connections shortcuts, FAQ) | Secondary | Secondary |
| F12 | Notifications | local scheduling (`localNotifications.ts`), `Settings.Notifications` | Core support | Core |
| F13 | Care Network / QR Connection | 8 screens: Home, Permissions, ScanQR, EnterCode, Code, Confirmation, Detail, EditPermissions | Secondary (setup) | Secondary |
| F14 | Settings | Hub + Appearance, Preferences, Security (PIN), Data export, Consents, HealthConnect, Notifications | Supporting | Supporting |
| F15 | Content & Pro (discovered) | ForYou, Article, Journeys, Journey, Saved; `Pro.Landing` | Secondary / INFO product | UNKNOWN — requires product decision |

**Not present in current implementation:** onboarding tours/education wizard (F03 is profile creation only), appointment/scheduling, direct chat, in-app purchases (Pro landing is informational, no purchase path), passkey/biometric unlock (PIN only).

### 4.2 Screen inventory (66)

account 7 · auth 5 · connection 8 · content 5 · pro 1 · progress 5 · reminder 5 · settings 8 · support 1 · today 7 · treatment 14. Full per-feature tables in §6. Tab shell: 4 tabs (امروز | درمان | پشتیبانی | پروفایل — logical order; visually mirrored; Health Progress deliberately NOT a tab, reached from Profile hub — `mainTabs.ts:14-23`).

---

## 5. Global UX Assessment

**The structural experience is strong** — Phase 1–4 left a coherent skeleton: one overlay system, one press language, canonical primitives everywhere (0 guardrail violations / 358 files), truthful empty/loading/error trio in most features, hand-mirrored RTL done consistently, offline-tolerant Today, and a clean auth→pin→onboarding→main gate.

**The product experience has three critical holes**, all of which a real user hits within their first week:

1. **Core creation flows are broken or dead-ended.** The non-medication reminder flow (measurement/activity/symptom) reaches a Details step that renders nothing (R-3) — the user cannot meaningfully complete it. Every treatment item's detail screen presents «توقف یادآوری‌ها» and «حذف …» buttons whose handlers are empty functions. Three of four Treatment sections display mock data as if it were the user's real plan (R-2). Individually documented since Phase 1; together they mean **the Treatment promise is only partially real for medications**.
2. **The acquisition funnel is incomplete.** The Login screen offers no path to Register (no link), and Register collects email+password that the OTP login never uses; ForgotPassword is registered but reachable from nowhere. A brand-new user with the app installed has **no visible way to create an account** (PRODUCT DECISION REQUIRED — possibly invite-only by design; repository evidence is insufficient to call it a defect of intent, but as shipped UX it blocks acquisition).
3. **Success is silent while failure is loud.** 13 of 14 `Alert.alert` uses are errors; 1 success toast exists in the whole app; completing/logging/creating mostly gives feedback by *navigation* or *list mutation* only, and one mutation silently rolls back (Today complete/skip when the online call fails — the row flips back with no message).

Recurring moderate themes: free-text where structure exists (birth date, gender, OTP), Alert-as-validation (3 sites in one screen), keyboard-avoidance opt-in on only 4 of 55 Screen consumers, zero-vs-unavailable ambiguity in one header metric, and mixed feedback mechanisms inside single screens (ErrorState + Alerts in Support).

The 54 findings below localize all of this per feature with evidence; §7 generalizes the patterns, §12 ranks the top problems.

---

## 6. Feature Audits

> Every feature follows the same A–Z structure. Findings are numbered UX-0xx and detailed once (in their feature's §W) with full evidence; cross-feature echoes are referenced in §7.

### 6.1 App Launch & Bootstrap (F01)

**A. Overview.** `App.tsx` → `AppProviders` (theme/query/toast/nav) → `AppBootstrap` (`Spinner` while `useAppBootstrap` loads fonts, Ionicons font, stores) → `RootNavigator` phase gate → `AuthLoadingScreen` during `status==="initializing"`.
**B. User goals.** "Open the app and see my day (or log in)."
**C. Entry points.** Device icon tap. Exit: any main/auth surface.
**D. Screens.** Boot spinner (`AppBootstrap.tsx:13-26`), `AuthLoadingScreen`.
**E. Journeys.** J-A1 Launch (covered in J-01).
**F. Flow.** cold start → spinner → (restored session? main : login) — session persistence via auth store; re-key per phase intentionally resets nav state (`RootNavigator.tsx:84-86`).
**G. Cognitive load.** PASS — user sees only a spinner, no decisions.
**H. IA.** PASS — gate order is logical (identity → lock → profile → app).
**I. CTAs.** N/A (no actions during boot).
**J. States.** Loading = spinner; no error state exists for bootstrap failure — if font/store init throws, behavior UNVERIFIABLE (no error boundary evidence found at this level; React error boundary exists app-wide via react-error-boundary). MINOR gap.
**K–N.** PASS (no nav/overlay/form surface).
**O. Accessibility.** Boot spinner has no textual alternative announcement ( Spinner only, `AppBootstrap.tsx:26`) — code-verifiable minor gap; screen-reader announcement DEVICE-VERIFY.
**P. RTL/Persian.** PASS — no copy shown.
**Q. Responsive.** PASS.
**R. DS.** PASS — canonical `Spinner`.
**S. Visual.** PASS (calm, on-canvas).
**T. Content.** N/A.
**U. Micro-interactions.** N/A.
**V. Performance UX.** Font loading = R-1 (declared families are stubs; platform fallback renders — typography identity uncontrolled, UX-visible as generic typeface). INFO.
**W. Findings.** UX-052 (INFO, boot spinner a11y); R-1 echo.
**X. Health: GOOD.** Fast, quiet, correct gating.
**Y. Works well.** Phase-gated navigator; re-key semantics documented.
**Z. Preserve.** Gate order; re-key-on-phase behavior (fresh state per identity transition).

### 6.2 Onboarding / Profile Creation (F03)

**A. Overview.** After first authentication, `Account.Onboarding` routes by role (`OnboardingScreen.tsx:35-46`): patient → CreatePatient, caregiver → CreateCaregiver, other roles → Home.
**B. Goals.** "Set up who I am / who I care for; get into the app."
**C. Entry.** Root phase `onboarding` (auto). Exit: save or «بعدن ثبت میکنم».
**D. Screens.** `CreatePatientProfileScreen`, `CreateCaregiverProfileScreen` (forms, 4-5 fields: نام، نام خانوادگی، نام مستعار، تاریخ تولد(patient)، جنسیت(patient)).
**E. Journey J-02.** Enter → 4–5 fields typed → «ذخیره و ادامه» → main app. 2 decisions (skip vs save), ~10–15 keystrokes + 2 date segments typed. Interruptions: kill app mid-form → **input lost** (local state only).
**F. Flow analysis.** Skip path exists (excellent low-friction choice). Error path: single top `ErrorBanner`, all typed values preserved (`CreatePatientProfileScreen.tsx:156`).
**G. CTAs.** Primary «ذخیره و ادامه» (primary lg) vs secondary «بعدن ثبت میکنم» (outline md) — hierarchy correct; button label doubles as progress feedback («در حال ذخیره...» while `loading` also spins — double indication, minor).
**J. State matrix.** initial ✓ · loading (button) ✓ · error (banner) ✓ · validation **❌ no field-level validation found for birth-date format/gender** · empty (skip) ✓.
**L. Forms.** **Birth date: free-text `Input`, placeholder «سال-ماه-روز»** — no canonical Jalali picker (`CalendarPickerModal` exists in the app!), ambiguous component order (year-month-day vs Persian expectations), no numeric keyboard, no inline error. **Gender: free-text `Input`** («مثال: مرد / زن / سایر») instead of a selection control. Field gap raw `marginBottom: 10` (off-scale, E7-class).
**M. Navigation.** PASS — gate advances on completion/skip.
**O. A11y.** Inputs labeled ✓ (canonical Input labels). Date-format comprehension burden = cognitive, not SR, issue.
**P. RTL/Persian.** Persian labels ✓; «بعدن ثبت میکنم» is colloquial/misspelled (should be «بعداً ثبت می‌کنم») — content defect; typed Latin digits in date unhandled → display inconsistency risk later.
**W. Findings.**
- **UX-004 · P1 · HIGH priority** — Birth date entered as ambiguous free text. Category: Form/Friction/Trust. Evidence: `CreatePatientProfileScreen.tsx:193-199`; canonical picker exists (`components`/`CalendarPickerModal`), unused here. Why it matters: first-run task, medical-relevant data, high typo/format-error risk; violates FO8 (structured entry via canonical pickers). Next-stage: decide picker vs validated text + exact wire format.
- **UX-005 · P1 · HIGH** — Gender as free text. Same evidence file `:201-207`. Data consistency + friction (typing when a tap suffices); violates FO2/FO8 + CL3. Next-stage: choose control (selection) + allowed values (PRODUCT DECISION for value set).
- **UX-021 · P2 · MEDIUM** — No draft persistence; app kill during onboarding loses input (F3/H-interrupted). Evidence: local `useState` only. Next-stage: decide persistence policy.
- **UX-040 · P3 · LOW** — «بعدن ثبت میکنم» copy. Evidence `:214`.
- **UX-041 · P3 · LOW** — Double loading indication on submit (`title` swap + `loading` spinner) `:210-213`.
**X. Health: NEEDS ATTENTION.** The gate itself works; the form quality undercuts the very first data-entry impression of a health product.
**Y. Works well.** Role routing; explicit skip; preserved input on API error; canonical inputs.
**Z. Preserve.** Skip path; role-based branching; error banner persistence.

### 6.3 Authentication & App Lock (F02)

**A. Overview.** `AuthNavigator`: Login (phone → OTP, 2-step), Register (email/phone/password/confirm), ForgotPassword. `PinScreen` gates the app when PIN enabled; auto-lock on background (`RootNavigator.tsx:63-72`).
**C. Entries.** Launch (unauthenticated). Exit: OTP verify → onboarding/main.
**D. Screens.** `LoginScreen` (1 file, 2 steps), `RegisterScreen`, `ForgotPasswordScreen`, `PinScreen`, `AuthLoadingScreen`.
**E/F. Journeys.**
- **J-01 Sign in:** open → type phone (phone-pad, inline «شماره موبایل معتبر نیست») → «دریافت کد تأیید» → OTP step (6-digit input) → «تأیید و ورود» → main. 2 screens-phases, 2 primary actions, ~12 keystrokes. «ویرایش شماره» ghost = recovery without restart ✓. Network error → themed Toast with what/what-now (best error copy in app, `LoginScreen.tsx:105-117`). API error → field-level/top banner mapping ✓.
- **J-03 Register:** **no UI entry exists from Login** (no link found in `LoginScreen.tsx:175-246`). Register itself collects **ایمیل، شماره موبایل، رمز عبور، تکرار رمز عبور** (`RegisterScreen.tsx:156-229`), then the flow ends with «ثبت‌نام انجام شد. لطفاً با حساب جدید وارد شوید» → Login, where the user signs in with **phone + OTP** — the password just created is never used (Phase-1 §3.11 removed the broken password auto-login; login is OTP-only).
- **J-04 Forgot password:** screen exists, route registered, **zero inbound links** — orphaned.
- **J-05 PIN unlock:** enable via Settings.Security; thereafter app opens → `PinScreen`; backgrounding locks (`AppState` listener) → re-enter PIN. Wrong-PIN: haptics error (`PinScreen.tsx:59-61`).
**G. CTAs.** Login steps: one primary each ✓; dev-only «Skip for Development» correctly `__DEV__`-gated (`:199`).
**H. IA.** Login lacks any registration affordance → acquisition dead-end (PRODUCT DECISION REQUIRED).
**J. States.** loading ✓ (button), disabled-during-pending ✓, validation inline ✓ (both steps), network toast ✓, API field mapping ✓. OTP resend: **no resend control and no countdown** found in OTP step — if the SMS is delayed the user can only go back and re-request (implicit). MINOR-P2.
**L. Forms.** Phone: phone-pad ✓ RTL-safe. **OTP uses a generic `Input` with «_ _ _ _ _ _» placeholder, not the canonical `CodeInput`** that the connection flow already uses — inconsistent pattern for the same input type (P2).
**M. Navigation.** Step-switch is stateful within one screen (fast, preserves phone) ✓; back exits app from phone step (expected).
**O. A11y.** Labels present; inputs are canonical; OTP as raw Input lacks per-digit semantics CodeInput may provide — DEVICE-VERIFY.
**P. RTL.** Phone/OTP remain LTR-logical inside RTL — correct per R8; placeholder Latin digits acceptable for phone (matches typed content), Persian digits not forced — consistent with convention.
**W. Findings.**
- **UX-006 · P1 · CRITICAL priority (acquisition)** — No registration entry from Login; Register/ForgotPassword orphaned as UI destinations. Evidence: `LoginScreen.tsx` full render (no footer links; only AuthFooterLink found is inside `RegisterScreen.tsx:255` pointing back to Login), `routes.ts:66`. Why it matters: a new user cannot sign up from the app as shipped. **PRODUCT DECISION REQUIRED** (invite-only vs missing link). Next-stage: decide the intended acquisition model, then whether this is a missing-link bug or by-design.
- **UX-007 · P1 · HIGH** — Register collects email+password that the OTP login never uses → user confusion («چرا رمز گرفتی که نمی‌پرسه؟»), extra typing, dead credential. Evidence: fields `RegisterScreen.tsx:156-229` vs OTP-only `LoginScreen.tsx:175-246`; Phase-1 §3.11. **PRODUCT DECISION REQUIRED** on credential model. Category: Friction/Trust/Content.
- **UX-022 · P2 · MEDIUM** — OTP input not canonical `CodeInput` (pattern inconsistency; connection flow already uses it). Evidence `LoginScreen.tsx:210-225` vs `EnterConnectionCodeScreen.tsx:82`.
- **UX-023 · P2 · MEDIUM** — No OTP resend affordance/countdown. Evidence: OTP step render `:206-234` (only «تأیید و ورود» + «ویرایش شماره»).
- **UX-024 · P3 · LOW** — Dev button labeled in English («Skip for Development») inside a Persian-first screen (dev-only, so cosmetic) `:201`.
**X. Health: FAIR.** The sign-in experience itself is clean, fast, well-messaged; the surrounding account lifecycle (register/forgot) is structurally incomplete.
**Y. Works well.** Two-step OTP with preserved phone; best-practice network-error toast; correct disabled/loading; `__DEV__` gating; background PIN lock is a real privacy feature (health data).
**Z. Preserve.** OTP step structure + «ویرایش شماره» recovery; error-message mapping; PIN auto-lock on background.

### 6.4 Today / Home (F04)

**A. Overview.** `Today.Home` = identity header (profile/messages+badge/calendar icons, streak metric) + `PersianWeekCalendar` strip + reminder timeline (pending rows with per-row complete/skip + detail navigation) + collapsible completed group + 3 date-aware empty variants. Stack: Calendar (30-day performance), Messages, ReminderDetail (occurrence edit), Activity/Measurement/Symptom entry.
**B. Goal.** "What do I need to do today — and mark it done in one tap."
**C. Entries.** Tab «امروز» (default), deep navigation from Treatment («رفتن به برنامه‌های درمان» empty CTA), entry screens return here/hereby.
**D. Screens.** 7 files (§6.4 inventory: TodayScreen, TodayHeader, PersianWeekCalendar, CalendarPerformanceScreen, MessagesScreen, ReminderOccurrenceDetailScreen, 3 entry screens).
**E. Journeys.**
- **J-06 View & complete dose:** open → scan pending rows (status pill icon+label) → tap «انجام شد» on the row → optimistic flip to done + streak/today queries invalidate. **1 tap from scan to done.** Offline → queued with idempotency key (`useReminders.ts:60-67`).
- **J-07 Skip dose:** same, «رد کردن». No reason prompt (reason param exists unused in UI — INFO).
- **J-08 Change day:** tap a strip day → whole page refetches for that date (param-driven). Strip shows week only; month navigation not present on Today (Calendar screen is performance-oriented).
- **J-09 Inspect/edit occurrence:** tap row → `ReminderDetail` → edit note (≤150 chars) + actual time (raw TextInput) → «ذخیره» (top-trailing text action) → Alert on error.
- **J-10 Messages:** header icon → list; offline banner ✓; item tap → validated internal deep link (`salamat://`) or «توجه» Alert.
- **J-11/12/13 Log activity/measurement/symptom:** entries opened from Treatment/related flows (see F05/F06) — after save: `navigation.goBack()` only (no success toast).
**F. Flow analysis.** The daily loop is the app's best journey: dominant status pills, one primary per row, one-tap completion, optimistic UI. Weakest points: past-day rows render the same action buttons wired to **empty handlers** (`TodayScreen.tsx:198-199` `() => {}`), and the completed section is collapsed by default (good) with a bare-text disclosure header (has chevron + count ✓).
**G. CTAs.** Per-row primary (canonical `Button` sm) — sanctioned exception to one-primary-per-view (UX-PRINCIPLES §5.5 A1). Hierarchy correct. Detail affordance: row press (whole row) ✓.
**H. IA.** Strong: context (header) → time (strip) → actions (pending) → history (collapsed) → content (unchanged). Empty variants distinguish today/future/past correctly (including tense in copy — «ثبت نشده بود» for past ✓).
**J. State matrix.**
| State | Implementation | Quality |
|---|---|---|
| Loading | Large spinner center (`TodayScreen.tsx:85-91`) | PASS (no skeleton — slightly heavier than convention elsewhere) |
| Error | `ErrorState` «خطا در دریافت اطلاعات» + retry ✓ | PASS |
| Empty-today | «برنامه‌ای برای امروز ندارید / همه‌چیز انجام شده…» | PASS (but **ambiguous between "nothing scheduled" and "all done"** — same message for two different truths; minor trust risk H3) |
| Empty-future | guidance + CTA to Treatment ✓ | PASS (model empty-state) |
| Empty-past | «در این روز یادآوری ثبت نشده بود» | PASS |
| Offline action | queued silently | see UX-008 (no queue visibility) |
| Online action failure | optimistic rollback, **no message** | **UX-008 P1** |
| Past rows | buttons rendered but no-op | **UX-009 P1** |
| Streak | `streakData?.currentStreak || 0` | **UX-015 P2 (zero-vs-unavailable)** |
**K. Navigation.** Tab → stack depth ≤2 everywhere ✓; back preserves date param ✓ (route-param state).
**L. Forms.** Occurrence edit: raw `TextInput` for note/time, `Alert.alert` validation («طول یادداشت…», «فرمت زمان نامعتبر است») — see UX-013; time entry free-text «ساعت:دقیقه» instead of canonical `TimePickerClock` (in-app clock exists!) — **UX-026 P2**.
**M. Navigation (within journeys).** PASS.
**N. Overlays.** None on Today main. Toast only via entry screens' network errors.
**O. A11y.** Status = icon+label+color ✓; per-row buttons labeled? Row buttons are canonical `Button` with Persian titles ✓; header icon buttons labeled (Phase-4) ✓; completed disclosure labeled? — text+chevron, role button present (Phase-3) ✓. Streak metric announced as text ✓.
**P. RTL.** Hand-mirrored rows ✓; week strip order correct (carousel convention) ✓; Persian digits in badge/streak ✓; ChevronLeft row-enter ✓.
**Q. Responsive.** Rows wrap; long names? Row title truncation behavior DEVICE-VERIFY; strip fits 7 days on small phones DEVICE-VERIFY.
**R. DS.** PASS — canonical everywhere (Phase-3 flagship).
**S. Visual.** Strong hierarchy; completed group dimming ✓.
**T. Content.** Empty copy is warm and human ✓ («روز خوبی داشته باشید»).
**U. Micro-interactions.** Press opacity token ✓; optimistic flip = immediate ✓.
**V. Performance.** Optimistic + query invalidation sane; list counts small; FlatList? — Today maps arrays directly (small N — acceptable; no evidence of jank).
**W. Findings.**
- **UX-008 · P1 · HIGH** — Silent failure of complete/skip when online call fails: optimistic update rolls back (`useReminders.ts:79-86,121-128`) with **no toast/banner**; user sees the row jump back with zero explanation. Violates FB1/E4 (what happened?). Next-stage: decide feedback policy for mutation failure + queue-state surfacing.
- **UX-009 · P1 · HIGH** — Past-day rows: enabled-looking «انجام شد»/«رد کردن» wired to `() => {}` (`TodayScreen.tsx:198-199`) — dead controls (A5: unexplained disabled; actually *fake-enabled*). Next-stage: decide past-day policy (read-only vs allow-late-logging) — PRODUCT DECISION.
- **UX-015 · P2 · MEDIUM** — Streak renders `0` when streak data is absent (`TodayScreen.tsx:65` `streakData?.currentStreak || 0`) — violates H2 (unavailable ≠ zero) for a motivational metric; shows «۰» on load failure → false negative signal.
- **UX-013 · P2 · MEDIUM** — Occurrence detail uses Alert for validation + save error and raw TextInput (see F06 shared analysis; evidence `ReminderOccurrenceDetailScreen.tsx:77-108`).
- **UX-026 · P2 · MEDIUM** — Actual-time entry as free text while canonical `TimePickerClock` exists (same app uses it in the wizard). Evidence `:93` + `components/time-picker/`.
- **UX-027 · P3 · LOW** — Today-empty message conflates "nothing scheduled" with "all done" (`:115-120`).
- **UX-028 · P3 · LOW** — Skip reason parameter supported by API/store but no UI affordance (INFO-opportunity; PRODUCT DECISION whether reasons are wanted clinically).
- **UX-029 · INFO** — Offline queue is invisible; queued ops surface only as eventual list changes; no «آفلاین ثبت شد؛ بعداً همگام می‌شود» hint (H4 opportunity).
**X. Health: GOOD.** Best journey in the app; failures above are edge/feedback-layer, not structural.
**Y. Works well.** One-tap completion with optimistic UI + idempotency keys; date-aware empties incl. correct past tense; icon+label status pills; header badge Persian digits + labeled icons; offline queueing exists at all.
**Z. Preserve.** Row-primacy model; optimistic completion; empty-state variants; completed-collapse; week-strip conventions; idempotency-key design.

### 6.5 Treatment (F05)

**A. Overview.** `Treatment.Home`: 4 section cards (دارو / اندازه‌گیری / فعالیت‌ها / حال روحی) — medication section = real API data; other three = `treatmentMockData` (R-2). Per-section: icon chip, count, expand/collapse, «شروع درمان» (start plan) and «+» add. Gear → Settings hub. Item rows → `ItemDetail` → `MedicationDetailScreen` (ALL sections route here — Phase-1 §4).
**B. Goal.** "See my treatment plan; start/add plans; inspect an item."
**D. Screens.** TreatmentScreen, MedicationDetailScreen, AddCareRecipientScreen, SelectMedication*, MedicationCondition/Recipient, SelectMedicationUnit, MeasurementConfiguration (+ shared reminder screens → F06).
**E. Journeys.**
- **J-14 Start medication plan:** Home → «شروع درمان» (medication section) → SelectMedication (search catalog via `SearchField` / custom name card) → MedicationRecipient (person select or +Add) → Frequency (pattern + advanced pickers) → Inventory (stock) → MedicationCondition (condition search) → MedicationReview (summary) → submit → `resetWizard` + `navigation.reset` → (treatment home). **7 screens, ~14–20 meaningful actions, 2 search-typing moments.**
- **J-18 Item detail:** Home → item row → detail boxes (read-only info cards) → «توقف یادآوری‌ها» / «حذف …» → **nothing happens**.
- **J-19 Add care recipient mid-flow:** recipient screen → +Add → AddCareRecipient form → back into flow.
- **J-40 Measurement configuration:** SelectMeasurement → MeasurementConfiguration → MeasurementRecipient → shared reminder flow.
**F. Flow analysis.** The medication wizard is a real, staged, review-before-commit flow (good bones: CL2, FO9). Friction: fixed screen order regardless of choices; condition step late in the flow; unit step placement (`SelectMedicationUnit` navigates to Recipient — it precedes recipient for custom meds; order differs between catalog and custom paths — verify intent, PRODUCT DECISION). The shared (non-medication) path dead-ends at R-3 (UX-002).
**G. CTAs.** Section «شروع درمان» = per-section primary ✓. Detail screen's destructive-looking `TextButton` (error color) has empty handler (UX-001).
**H. IA.** Four sections match user mental model ✓; but mock sections populate without any "sample data" labeling — indistinguishable from real (UX-003).
**J. State matrix (sections).** Medication: loading/empty/error inside section card (canonical) ✓. Mock sections: always "populated" — loading/empty/error states **cannot occur by construction** (masked) → their real-data states are UNKNOWN until R-2 lands. ItemDetail: no loading/error/empty states — static render; data missing → empty boxes UNKNOWN.
**K. Navigation.** Depth: Home→wizard step = 2 levels; wizard is linear with back ✓ (draft persists across steps via stores ✓ F3); tab bar hidden on detail via `tabBarStyle` manipulation (`MedicationDetailScreen.tsx:400`) — context choice, consistent.
**N. Overlays.** Custom-medication card inline (no overlay) ✓; unit selection screen (full screen) ✓.
**O. A11y.** Rows = interactive Cards with a11y state ✓ (Phase-3); section buttons labeled ✓; detail `TextButton`s are text (readable) ✓.
**P. RTL.** `direction: I18nManager.isRTL ? "rtl" : "rtl"` no-op ternary (`MedicationDetailScreen.tsx:419`) — dead branch, harmless (P3/INFO, flagged Phase-1 §4); layout otherwise hand-mirrored ✓.
**W. Findings.**
- **UX-001 · P0 · CRITICAL** — Item detail's «توقف یادآوری‌ها» and «حذف …» buttons call empty functions (`MedicationDetailScreen.tsx:405-409`) — core management actions are dead. User taps «حذف دارو» → nothing. Worse than no button: an implied contract that silently fails. Affects J-18 for all sections. Category: UX/Interaction/Trust. Next-stage: decide real behaviors (pause/delete APIs) or remove buttons until real (PRODUCT DECISION).
- **UX-003 · P0 · CRITICAL** — 3 of 4 Treatment sections render `treatmentMockData` in the production path (`TreatmentScreen.tsx:15,132`): fabricated measurements/activities/moods presented as the user's plan (violates H1 — this is the single largest trust defect in the product; documented as R-2 since Phase 1, sanctioned only as a *known blocker*). Next-stage: product decision on real read-models or explicit "coming soon" presentation — NOT cosmetic labeling alone (truthfulness).
- **UX-010 · P1 · HIGH** — Wizard completion feedback is silent: `MedicationWizardReviewScreen.tsx:181-182` resets + navigates with **no success toast/state message**; user must infer success from being back at Treatment (and mock sections blur even that). Violates §5.6 FB1/success row.
- **UX-011 · P1 · HIGH** — Shared `ReminderReviewScreen` submit success also silent (`ReminderReviewScreen.tsx:186`) and its error path uses a generic `Alert` («خطا / ثبت با مشکل مواجه شد») — no retry-in-place, no distinction network vs validation; plus raw `ActivityIndicator` import (non-canonical loading) `:5`.
- **UX-012 · P1 · MEDIUM-HIGH** — Medication review error shows raw `err.message` to the user (`MedicationWizardReviewScreen.tsx:197`) — technical text can leak (E6/U2) depending on server error phrasing.
- **UX-030 · P2 · MEDIUM** — Wizard order is fixed; condition (why) asked after inventory (how much); unit screen position differs between custom and catalog paths. Next-stage: flow-order decision (PRODUCT).
- **UX-031 · P2 · MEDIUM** — Section expand/collapse state is component-local; returning to Home resets expansion (context loss, minor; verify — `toggleSection` useState `:58-63`).
- **UX-032 · P3 · LOW** — Detail boxes are display-only cards with `actionText` affordances that are themselves non-interactive (`TreatmentDetailBox` renders text only) — affordance without action (reads like a button).
- **UX-033 · INFO** — «شروع درمان» label used for starting any section's plan — consistent verb ✓.
**X. Health: CRITICAL.** The section that defines the product's core promise (treatment plan management) currently ships two dead destructive controls and 75% mock content.
**Y. Works well.** Staged wizard with review step and persistent draft; catalog+search over typing; person selection mid-flow with add-detour; canonical components throughout; per-section canonical loading/empty/error (medication).
**Z. Preserve.** Wizard staging + review-before-commit; draft persistence; section card grammar; SearchField catalog pattern.

### 6.6 Reminders (shared + medication wizard) (F06)

**A. Overview.** Two authoring pipelines + one editing surface:
(a) **Medication wizard:** Frequency (pattern: every-day/interval/specific-days/multiple-times) → Advanced pickers (interval unit/value, times count, weekdays, cyclic) → MedicationDetails (dose/unit) → Inventory → Condition → MedicationReview.
(b) **Shared reminder flow** (measurement/activity/symptom): Pattern (`ReminderPatternScreen`, selectable cards — fixed by Phase-1 §3.8) → Details (`ReminderDetailsScreen`) → Review (`ReminderReviewScreen`).
(c) **Occurrence editing:** `Today.ReminderDetail` (note + actual time) — audited in §6.4.
**C. Entries.** Treatment section «شروع»/«+»; recipient screens navigate to `Reminder.Pattern`/`Reminder.Frequency`.
**D. Screens.** Pattern, Details, Review, Frequency, Advanced, MedicationDetails, Inventory, MedicationReview (8).
**E. Journeys.** J-14 (med, above); **J-15/16/17 create measurement/activity/symptom reminder:** select → (config) → recipient → Pattern card select → **Details: `PatternFormRenderer` receives the draft's pattern *string* and renders `null`** (`ReminderDetailsScreen.tsx:40`; Phase-1 §3.10 contract-honesty note) → Review shows draft summary → submit → Treatment Home.
**F. Flow analysis.** The shared flow's Details step is an **empty screen with a Next button** — the user sees a title and nothing to fill (R-3, unchanged). Review summarizes whatever the draft holds. This is the product's largest *incomplete task* after Treatment's mocks.
**G. CTAs.** Wizard footers via `Screen footer` slot ✓ persistent; pattern cards now tappable with pressed feedback ✓.
**H. IA.** Pattern→Details→Review reads correctly *if* Details had content. Step count for medication = 6 authored states — justified by clinical completeness (dose/stock/condition), matches FO9.
**J. State matrix.** Validation: `validateStep3` gates advanced screen; review validates before submit (console.warn on failure `:53` — dev-facing, user sees nothing? **submission blocked silently? — verify: validation failure path alerts? code shows console.warn then return — UI shows no message → blocked submit with no reason (P2, UX-034)**). Loading: review submit spinner inline (non-canonical `ActivityIndicator`). Error: generic Alert (shared) / raw message (med).
**L. Forms.** Frequency forms: canonical pickers (clock/wheel/stepper inside overlays, E15) ✓ — the strongest form area in the app. Draft persists across steps and app restarts? (zustand store — in-memory; kill = loss; F3 partial).
**N. Overlays.** Pickers hosted in canonical Sheet/Dialog ✓; dismissal explicit ✓.
**O. A11y.** Pattern cards: role button (Phase-1 fix) ✓; picker overlays `accessibilityViewIsModal` ✓; time controls labeled («بستن» backdrop — E14).
**P. RTL.** Wheel/clock conventions verified in Phase-3/4; Persian digits in pickers ✓.
**W. Findings.**
- **UX-002 · P0 · CRITICAL** — Shared reminder Details step renders no content (`PatternFormRenderer` null for string patterns; `ReminderDetailsScreen.tsx:40`): the measure/activity/symptom reminder creation flows cannot be meaningfully completed (R-3). User experience: a blank step between Pattern and Review — violates IA1/dead-screen F8. Next-stage: draft→structured-pattern mapping decision (documented as the unblocking feature work since Phase 1).
- **UX-034 · P2 · MEDIUM** — Review submit blocked on validation failure shows console.warn only (`ReminderReviewScreen.tsx:52-54`) — silent dead button state (A5/E2).
- **UX-035 · P2 · MEDIUM** — Non-canonical inline `ActivityIndicator` on review submit (`:5,import`) — DS §11.
- **UX-036 · P3 · LOW** — Wizard draft lives in memory only; process death mid-wizard loses all input (F3/interrupted-state gap) — same class as UX-021.
**X. Health: NEEDS ATTENTION.** Medication pipeline GOOD; shared pipeline CRITICAL (blocked core task).
**Y. Works well.** Canonical picker suite; staging discipline; review-before-commit; pattern cards; footer persistence.
**Z. Preserve.** Frequency/advanced picker contracts; review summary; footer slot; draft-store shape.

### 6.7 Progress (F07)

**A. Overview.** `Progress.Home` dashboard: person context (PersonPicker adapter), charts (`ProgressChartGrid`, dataViz tokens, `useChartDirection`), skeleton list while first load, ErrorState+retry, EmptyState; header actions → Customize (chart selection) and ExportPdf (server email flow). Plus `GrantedView`/`OnlineView` (shared-progress variants).
**E. Journeys.** J-21 view dashboard (entry: Profile hub → پیشرفت). J-22 change person (Sheet). J-23 customize charts. J-24 export PDF (person → email → month → send; server-side render; explicit "medical PDF must never be silently decided by the app" comment `ProgressExportPdfScreen.tsx:78`). J-24 granted/online views (via connection sharing).
**F. Flow.** Entry depth: Profile → Progress = 2 levels (deliberate, `mainTabs.ts:23`). Export flow asks person+email+month — honest staging, no local PDF machinery (correct after Phase-4 dep removal; documentation↔code check: Phase-2/3 never claimed local print).
**J. States.** Loading = geometry-matched skeleton ✓ (best-practice); error = ErrorState+retry ✓; empty = EmptyState ✓; person loading/error/empty inside picker ✓ (canonical PersonPicker contract). Stale/partial: not surfaced (charts show what exists) — H4 UNKNOWN whether staleness matters clinically.
**K. Navigation.** Tab-bar-less full-screen flow from hub ✓ consistent with GrantedView.
**O. A11y.** Charts: `accessibilityLabel` presence on chart cards UNVERIFIABLE in code quickly — flagged for audit; tab pills inside picker adapter expose labels ✓ (progressTabLabels).
**P. RTL.** `useChartDirection` flips charts ✓ (E4-adjacent, sanctioned mechanism).
**W. Findings.**
- **UX-037 · P2 · MEDIUM** — No staleness/partial-data affordance on charts (H4): a chart with a data gap renders the gap without explanation. Next-stage: decide gap semantics (data-truth question for PRODUCT/CLINICAL).
- **UX-038 · INFO** — Export-by-email is honest and reviewable; good trust pattern (explicit recipient + month choice).
**X. Health: GOOD.** Strongest state handling in the app.
**Y. Works well.** Skeleton-first loading; canonical picker adapter; chart direction RTL; export staging; full-screen flow discipline.
**Z. Preserve.** Skeleton geometry matching; person-scoped dashboard context; chart token discipline.

### 6.8 Calendar & Date/Time (F08)

**A. Overview.** Three surfaces: `PersianWeekCalendar` strip (Today), `CalendarPerformanceScreen` (30-day performance, back button + title «عملکرد ۳۰ روز گذشته»), and authoring pickers (`CalendarPickerModal` on Dialog, `MonthYearSelector`, `MonthGrid`, `TimePickerClock`, wheel, dose stepper) — all Jalali via the parity-pinned engine (14,279 fixtures, 1900–2100).
**E. Journeys.** J-08 (strip day change), J-26 (performance view — entry: Today header calendar icon), picker usage inside J-14/15/16/17.
**F. Flow.** Performance screen is title-only (no tabs) with its own back button — entry/exit clear. Strip on Today = primary date control; month-level browsing not available on Today (strip only; PRODUCT DECISION whether needed).
**H. IA.** Correct separation: Today = week context; Performance = month analysis; authoring = modal pickers.
**J. States.** Strip: no loading concept (pure) ✓; Performance: LoadingState + data ✓ (`CalendarPerformanceScreen.tsx:70`).
**N. Overlays.** Calendar picker = Dialog (centered decision) — correct taxonomy ✓.
**P. RTL.** Carousel prev/next = ChevronRight/Left (sanctioned E4) ✓; Persian month names + digits ✓; weekday initials ✓.
**W. Findings.**
- **UX-039 · P3 · LOW** — Performance header's trailing spacer `View width:32` mirrors close-button width for balance (fine) but title truncation for long ranges is unverified — DEVICE-VERIFY.
- OTP/date free-text gaps are logged as UX-004/UX-022 (§6.2/§6.3). Calendar itself: PASS.
**X. Health: EXCELLENT.** Engineering-correct (parity-tested) and convention-consistent.
**Y. Works well.** Parity-pinned Jalali engine; correct carousel semantics; picker-in-Dialog taxonomy.
**Z. Preserve.** `shared/calendar` as sole engine; carousel chevron convention; picker-hosting rules.

### 6.9 Person / Profile Selection (F09)

**A. Overview.** Canonical `PersonPicker` (Sheet + loading/error/empty + selected check + extension slots) is the only "who am I looking at?" surface; progress adapts it (tab pills via render slots — E14 sanctioned). Recipient steps in wizards use dedicated selection screens (Card rows) + `AddCareRecipient`.
**E. Journeys.** J-21 (progress person), J-19 (wizard recipient + add-detour).
**F. Flow.** Person context persists per feature (progress dashboard); Treatment wizards require explicit recipient selection each run (safety-positive: right-person logging H7).
**J. States.** Loading/error/empty ✓ in picker; row label unified «انتخاب X» (E14) ✓; `accessibilityState.selected` ✓.
**P. RTL.** Avatar palette token-driven; rows mirrored ✓.
**W. Findings.** **UX-042 · INFO** — No person switcher on Today header (identity shows current user; care-recipient context only in Progress/Treatment) — whether Today must be person-scoped is a **PRODUCT DECISION** (evidence: account model has caregiver role; repository doesn't establish Today's multi-person intent).
**X. Health: GOOD.**
**Y. Works well.** One canonical picker with extension slots — textbook Phase-2 consolidation outcome.
**Z. Preserve.** PersonPicker contract incl. adapter slots; explicit recipient steps in clinical flows.

### 6.10 Account / Profile Hub (F10)

**A. Overview.** `ProfileHomeScreen` = identity card + grouped rows: content (Saved/Journeys), Progress, Today shortcut, Settings, Account details, Pro. Details screen shows account info + logout («خروج» with confirm Alert — correct destructive confirmation `AccountDetailsScreen.tsx:86`).
**E. Journeys.** J-28 open hub (tab پروفایل), J-29 edit profile (conditional Create/Edit route per role+existence `ProfileHomeScreen.tsx:104-111`), J-36 logout (confirm ✓ → login phase).
**H. IA.** Hub grouping coherent; cross-stack navigation via `navigationRef` consistent (Content/Progress root switches).
**J. States.** Identity loading skeleton (ProfileSkeleton) ✓; rows always enabled; no error state for identity load failure found — MINOR (UNKNOWN impact).
**O. A11y.** Entry rows: icon chips + Persian labels ✓ (Phase-4 iconChip work); destructive rows colored + labeled ✓.
**W. Findings.** **UX-043 · P3 · LOW** — Profile identity-load failure has no explicit error affordance (relies on skeleton→empty); evidence `ProfileHomeScreen.tsx` (skeleton path only). **UX-044 · INFO** — Logout confirm text/title reviewed: uses Alert «خروج» — canonical destructive pattern ✓.
**X. Health: GOOD.**
**Y. Works well.** Conditional create/edit routing (no dead "edit" for un-created profiles); grouped hub; logout confirmation.
**Z. Preserve.** Hub structure; conditional profile routing; cross-stack navigationRef pattern.

### 6.11 Support (F11)

**A. Overview.** `SupportScreen`: hero (icon circle), action buttons (add connection / enter code — offline-disabled), connection status block (uses `useConnections` active list), channels (call/WhatsApp/telegram/email rows via `Linking`), FAQ accordion.
**E. Journeys.** J-30 contact channel: tap row → Linking.openURL; failure → `Alert «خطا / این برنامه نتوانست آن آدرس را باز کند»` (`SupportScreen.tsx:41`). Offline add/code → Alert guard `:53,62`. Load error → ErrorState+retry ✓ (Phase-3).
**J. States.** loading ✓, error+retry ✓, empty (no connections) ✓, offline: disabled buttons **and** Alerts (double mechanism) — see UX-045.
**O. A11y.** Channel rows: icon-circle + label + pressed feedback ✓ (Phase-3); disabled states exposed ✓.
**W. Findings.**
- **UX-045 · P2 · MEDIUM** — Mixed feedback mechanisms in one screen (ErrorState for load; Alerts for offline/channel failures): same class of problem, three different treatments (§5.6 mapping violated locally). Next-stage: unify on the canonical mapping.
- **UX-046 · P3 · LOW** — Channel-open failure Alert offers no fallback (e.g. copy number) — dead-end-ish for a support screen (E4: what-next missing).
**X. Health: FAIR.** Good bones (Phase-3 polish), inconsistent feedback layer.
**Y. Works well.** Offline-aware actions; canonical states; FAQ accordion honest expand/collapse.
**Z. Preserve.** Channel row grammar; disabled+reason offline semantics (minus the duplicate Alert).

### 6.12 Notifications (F12)

**A. Overview.** Local reminder notifications: scheduling on plan changes (`useReminders.ts` reconcile), handler set at boot (`localNotifications.ts:31`), channel setup (`notificationChannel.ts`), user control in `Settings.Notifications` (permission state row + request/open-settings button; per-plan toggles live in treatment detail — currently dead, UX-001).
**E. Journey J-31 grant permission:** Settings → state row («در حال بررسی…» / «فعال است» / denied) → «اجازهٔ اعلان را بده» or «باز کردن تنظیمات برنامه» (denied path) — model permission UX (pre-context via footer text).
**J. States.** permission: unknown-checking/granted/denied/canAsk all handled ✓ (best permission flow in app). Android 13 POST_NOTIFICATIONS declared (Phase-4).
**K. Navigation.** `Linking.openSettings()` for denied — correct.
**W. Findings.** **UX-047 · P2 · MEDIUM** — When notifications are denied, the *Today/Treatment* surfaces don't tell the user reminders won't ring (permission-state knowledge lives only in Settings); delivery promises elsewhere (reminder screens) are unconditional. DEVICE-VERIFY actual delivery; code-verified: no in-context permission hint found in Today/Treatment. Next-stage: decide whether in-context hint is required (PRODUCT).
**X. Health: GOOD** (settings-side), UNKNOWN delivery-side.
**Y. Works well.** Permission state machine; denied-path recovery; idempotent reconciliation.
**Z. Preserve.** Permission request pattern; reconcile-on-change design.

### 6.13 QR / Camera / Care Network (F13)

**A. Overview.** Connection = pairing patient↔caregiver: `CareNetworkHome` (list + add paths), `Permissions` explainer, `ScanQR` (camera → qr_ref lookup), `EnterCode` (manual code via `CodeInput`), `ConnectionCode` (show my code + copy/share + success toast — the app's only success toast), `Confirmation`, `Detail` (view/remove with confirm), `EditPermissions`.
**E. Journeys.** J-25 scan-pair: Permissions explainer → ScanQR → camera → lookup → Confirmation → done. Error translation table is Persian & specific (NOT_FOUND/GONE/FORBIDDEN/RATE_LIMITED `ScanConnectionQRScreen.tsx:64-74`) — exemplary. J-27 code-pair: EnterCode → lookup → Confirmation (ErrorBanner + loading on submit `:74,97`). J-33 manage: Detail → remove (confirm ✓). J-34 edit permissions.
**J. States.** Home: loading/error/empty ✓ canonical; ScanQR: error banner + translated codes ✓; **camera permission denial handling: not found in screen code (delegated to `QRScannerView`) — UNKNOWN, DEVICE-VERIFY (UX-048)**; torch/multi-scan guard (`scannedRef` once) present.
**O. A11y.** CodeInput digits ✓; scanner a11y guidance text UNKNOWN (inside QRScannerView) — flagged.
**P. RTL.** QR codes rendered neutral (square) ✓.
**W. Findings.** UX-048 (UNKNOWN camera permission path); **UX-049 · P3 · LOW** — scan success → lookup failure offers banner only; no «ورود دستی کد» crossover link from failure state (flow recovery requires back-out; minor).
**X. Health: GOOD.**
**Y. Works well.** Error-code translation; confirmation step; destructive confirm on remove; the app's single success toast (code copied).
**Z. Preserve.** Translation table pattern (adopt app-wide); Confirmation step; permissions explainer before camera (consent-first).

### 6.14 Settings (F14)

**A. Overview.** Hub + 6 sub-screens (Appearance, Preferences, Notifications, Security/PIN, Data export, Consents, HealthConnect) — shared hub reached from Treatment gear AND Profile hub (two entries, one destination — consistent IA ✓). Controls = canonical `SettingsControls` (rows/switches/selects on Dialog).
**E. Journeys.** J-35 change theme (immediate apply + persist ✓ F5); J-37 enable PIN; J-38 export data; J-39 consents.
**J. States.** Permission state machine (above); PIN enable/disable with current-PIN verification (`SecuritySettingsScreen` timer + verify); export: staged; consents: toggles.
**K. Navigation.** Depth 2 everywhere; back predictable ✓.
**O. A11y.** Settings rows/switches canonical + labeled ✓.
**W. Findings.** **UX-050 · INFO** — Settings hub double-entry is coherent (same screen, same order) — no defect. **UX-051 · P3 · LOW** — HealthConnect screen present while `Health Connect` integration depth is UNKNOWN (screen exists; no evidence of native integration in deps) — verify actual capability before users rely on it (PRODUCT DECISION).
**X. Health: GOOD.**
**Y. Works well.** One hub, canonical controls, real permission/denied paths, PIN management with verify.
**Z. Preserve.** Single-hub IA; SettingsControls vocabulary.

### 6.15 Other discovered features (F15)

**Content (ForYou / Article / Journeys / Journey / Saved):** feed with skeletons + pagination spinner (`ForYouScreen.tsx:125-162`), article reader, journeys content, save/unsave (authored content via `useContentMutations`, uuid keys). Entry: Profile hub rows (Saved/Journeys) + root Content stack. States: loading ✓ skeletons, pagination ✓; error/empty of feed — present but not re-verified line-by-line (spot-check PASS). RTL body rendering via `ContentBodyRenderer` (explicit direction handling, no forceRTL — documented in code comments). Health: GOOD.
**Messages (in Today stack):** list + offline banner + internal deep-link navigation with strict validation (`salamat://` + UUID checks `MessagesScreen.tsx:55-70`), invalid link → «توجه» Alert. **UX-053 · P3 · LOW** — metadata scheme `salamat://` differs from app scheme `patienntapp` (`app.json`) — internal-only parsing so no user impact today, but a latent inconsistency for future OS-level deep links (documented; PRODUCT DECISION later).
**Pro landing:** informational benefits/status + «not configured» notice + outline back — no purchase path (honest; PRODUCT DECISION on future commerce).
**Dev tooling:** `DevScreen` exists with **zero importers** — dead code (P3 hygiene, not user-facing).

### 6.16 Finding Register (complete, traceable)

One line per finding — full narrative evidence lives in the feature sections above. Categories per §10 of the task spec.

| ID | Feature | Category | Sev | Priority | Current behavior (one line) | Evidence |
|---|---|---|---|---|---|---|
| UX-001 | F05 Treatment | Interaction/Trust | P0 | CRITICAL | «توقف یادآوری‌ها»/«حذف…» call empty handlers | `MedicationDetailScreen.tsx:405-409` |
| UX-002 | F06 Reminders | UX/State | P0 | CRITICAL | Shared reminder Details renders nothing (R-3) | `ReminderDetailsScreen.tsx:40` |
| UX-003 | F05 Treatment | Data Truthfulness | P0 | CRITICAL | 3/4 sections render mock data as real (R-2) | `TreatmentScreen.tsx:15,132` |
| UX-004 | F03 Onboarding | Form/Friction | P1 | HIGH | Birth date = ambiguous free text, no picker | `CreatePatientProfileScreen.tsx:193-199` |
| UX-005 | F03 Onboarding | Form/Consistency | P1 | HIGH | Gender = free text, no selection control | `:201-207` |
| UX-006 | F02 Auth | Navigation/Funnel | P1 | CRITICAL | No register entry from Login; ForgotPassword orphaned | `LoginScreen.tsx` render; `routes.ts:66` |
| UX-007 | F02 Auth | Friction/Trust | P1 | HIGH | Register collects password the OTP login never uses | `RegisterScreen.tsx:156-229` vs `LoginScreen.tsx` |
| UX-008 | F04 Today | Error Handling/State | P1 | HIGH | Complete/skip failure rolls back with no message | `useReminders.ts:79-86,121-128` |
| UX-009 | F04 Today | Interaction | P1 | HIGH | Past-day rows: fake-enabled no-op buttons | `TodayScreen.tsx:198-199` |
| UX-010 | F05 Treatment | Feedback | P1 | HIGH | Med-plan success = silent reset+navigate | `MedicationWizardReviewScreen.tsx:181-182` |
| UX-011 | F06 Reminders | Feedback/Error | P1 | HIGH | Shared review: silent success; generic Alert error; raw spinner | `ReminderReviewScreen.tsx:5,186-189` |
| UX-012 | F05 Treatment | Content/Error | P1 | HIGH | Raw `err.message` shown to user on submit error | `MedicationWizardReviewScreen.tsx:197` |
| UX-013 | F04 Today | Form/Error Handling | P2 | MEDIUM | Occurrence edit: Alert-based validation, raw TextInput | `ReminderOccurrenceDetailScreen.tsx:77-108` |
| UX-014 | Global | Responsive/Form | P2 | MEDIUM-HIGH | `keyboardAvoiding` on only 4/55 Screen consumers | repo grep; `Screen.tsx` (opt-in) |
| UX-015 | F04 Today | Trust/State | P2 | MEDIUM | Streak renders 0 when data unavailable | `TodayScreen.tsx:65` |
| UX-016 | Global | Feedback | P2 | MEDIUM | Exactly 1 success toast app-wide; success mostly silent | toast census (§7.1) |
| UX-017 | Global | Error Handling | P2 | MEDIUM | Alert used as error label ×9 across 5 screens | census (§7.2) |
| UX-018 | F04 entries | Feedback | P2 | MEDIUM | Activity/measurement/symptom logging ends in silent goBack | `ActivityEntryScreen.tsx:38` et al. |
| UX-019 | Global | DS/Consistency | P3 | LOW | Two parallel `toPersianDigits` helpers | `utils/digits.ts` + `lib/settings/format.ts` |
| UX-020 | F12 Notifications | Device | UNKNOWN | — | Real delivery behavior unverified (OEM/channel) | needs device |
| UX-021 | F03 Onboarding | State/Friction | P2 | MEDIUM | Onboarding input lost on process death | local useState only |
| UX-022 | F02 Auth | DS/Consistency | P2 | MEDIUM | OTP = generic Input, not canonical CodeInput | `LoginScreen.tsx:210-225` |
| UX-023 | F02 Auth | Friction | P2 | MEDIUM | No OTP resend affordance/countdown | `LoginScreen.tsx:206-234` |
| UX-024 | F02 Auth | Content | P3 | LOW | English dev-button label in Persian screen (dev-only) | `LoginScreen.tsx:201` |
| UX-025 | Global | Accessibility | UNKNOWN | — | SR focus/announcements + dynamic-type rendering | needs device |
| UX-026 | F04 Today | Form/DS | P2 | MEDIUM | Occurrence time free-text; TimePickerClock exists | `ReminderOccurrenceDetailScreen.tsx:93` |
| UX-027 | F04 Today | Content/Trust | P3 | LOW | Today-empty conflates "none scheduled" with "all done" | `TodayScreen.tsx:115-120` |
| UX-028 | F04 Today | UX opportunity | P3 | LOW | Skip-reason supported by API, absent in UI | `useReminders.ts` reason param |
| UX-029 | F04 Today | Trust opportunity | INFO | — | Offline queue invisible; no "will sync" hint | `offlineQueue.ts` |
| UX-030 | F05 Treatment | IA/Flow | P2 | MEDIUM | Fixed wizard order; unit-step position differs by path | wizard navigate map (§6.5F) |
| UX-031 | F05 Treatment | State | P2 | MEDIUM | Section expansion resets on return | `TreatmentScreen.tsx:58-63` |
| UX-032 | F05 Treatment | Interaction | P3 | LOW | Detail boxes show action-like text that is not tappable | `TreatmentDetailBox` render |
| UX-033 | F05 Treatment | Content | INFO | — | «شروع درمان» verb consistent across sections | section config |
| UX-034 | F06 Reminders | Error Handling | P2 | MEDIUM | Blocked submit shows console.warn only, no UI message | `ReminderReviewScreen.tsx:52-54` |
| UX-035 | F06 Reminders | DS | P2 | MEDIUM | Raw ActivityIndicator on review submit | `ReminderReviewScreen.tsx:5` |
| UX-036 | F06 Reminders | State/Friction | P2 | MEDIUM | Wizard draft in-memory only; process death loses input | zustand stores (no hydration) |
| UX-037 | F07 Progress | Trust/State | P2 | MEDIUM | Chart gaps/staleness unexplained | `ProgressChartGrid` render |
| UX-038 | F07 Progress | Trust | INFO | — | Export-by-email staging is honest/reviewable | `ProgressExportPdfScreen.tsx:78` |
| UX-039 | F08 Calendar | Responsive | P3 | LOW | Performance title truncation unverified | `CalendarPerformanceScreen.tsx:67` |
| UX-040 | F03 Onboarding | Content | P3 | LOW | «بعدن ثبت میکنم» colloquial/misspelled | `CreatePatientProfileScreen.tsx:214` |
| UX-041 | F03 Onboarding | Interaction | P3 | LOW | Double loading indication on submit | `:210-213` |
| UX-042 | F09/F04 | Product decision | INFO | — | Today not person-scoped (caregiver model) | needs product input |
| UX-043 | F10 Account | State | P3 | LOW | Identity-load failure has no explicit error affordance | `ProfileHomeScreen.tsx` |
| UX-044 | F10 Account | Interaction | INFO | — | Logout confirm is canonical destructive pattern | `AccountDetailsScreen.tsx:86` |
| UX-045 | F11 Support | Consistency/State | P2 | MEDIUM | 3 feedback mechanisms mixed in one screen | `SupportScreen.tsx:41,53,62` + ErrorState |
| UX-046 | F11 Support | Error Handling | P3 | LOW | Channel-open failure Alert offers no fallback | `SupportScreen.tsx:41` |
| UX-047 | F12 Notifications | UX/Trust | P2 | MEDIUM | No in-context hint when notifications denied | Today/Treatment surfaces |
| UX-048 | F13 CareNet | Device | UNKNOWN | — | Camera permission-denied runtime path | inside `QRScannerView` |
| UX-049 | F13 CareNet | Error Recovery | P3 | LOW | Scan-failure has no crossover to manual code entry | `ScanConnectionQRScreen.tsx` |
| UX-050 | F14 Settings | IA | INFO | — | Hub double-entry is coherent (no defect) | Treatment gear + Profile |
| UX-051 | F14 Settings | Product decision | P3 | LOW | HealthConnect capability depth unestablished | `HealthConnectScreen.tsx`; deps |
| UX-052 | F01 Launch | Accessibility | INFO | — | Boot spinner lacks textual alternative | `AppBootstrap.tsx:26` |
| UX-053 | F15 Messages | Consistency | P3 | LOW | Metadata scheme `salamat://` ≠ app scheme `patienntapp` | `MessagesScreen.tsx:59`; `app.json` |
| UX-054 | F15 Dev | Hygiene | P3 | LOW | `DevScreen` unreachable dead code | zero importers |

Confidence: HIGH for all code-cited rows (read at source); rows marked UNKNOWN explicitly lack evidence in this environment. "Recommended next-stage investigation" is embedded per finding in §6.x and §12.

---

## 7. Cross-Feature UX Patterns

Recurring problems (pattern → evidence/features affected). These generalize; do not double-count with feature findings.

1. **Silent success / loud failure asymmetry** — 13/14 `Alert.alert` uses are errors; exactly 1 success toast exists (code copy). Creation/logging flows end with navigation only. Affects: F05 (UX-010, UX-011), F04 entries (UX-018), F06. The feedback layer skews negative; the product under-celebrates completed health tasks (also a missed motivational opportunity).
2. **Alert used outside its canonical role** — validation (ReminderOccurrenceDetail ×2, UX-013), generic submit errors (ReminderReview, Support ×3, SymptomEntry, ConnectionCode ×3), offline guards (Support ×2). ~9 sites across 5 screens contradict §5.6/§5.10 mapping (Alert = destructive/system confirmation only).
3. **Free-text where canonical structure exists** — birth date & gender (UX-004/005), OTP field (UX-022), occurrence time (UX-026). Pattern: generic `Input` substitutes for existing canonical controls (CalendarPickerModal, selection controls, CodeInput, TimePickerClock).
4. **Keyboard handling is opt-in and rare** — `keyboardAvoiding` passed in only 4 of 55 `Screen` consumers (Login, Register, wizard layout family). Form screens risk obscured fields on small devices; DEVICE-VERIFY severity. (UX-014.)
5. **Dead controls / dead routes** — empty pause/delete handlers (UX-001), past-day no-op buttons (UX-009), unreachable Register/ForgotPassword (UX-006), dead `DevScreen`, `direction` no-op ternary. The app has a class of "UI that promises but does nothing".
6. **Blocked-submit-without-explanation** — review validation failure = console.warn only (UX-034); silent optimistic rollback (UX-008). The app can refuse the user without telling them.
7. **Zero-vs-unavailable ambiguity** — streak `|| 0` (UX-015); chart gaps unexplained (UX-037); Today-empty conflation (UX-027). H2 needs an app-wide "unavailable" presentation idiom.
8. **In-screen feedback mechanism mixing** — Support (ErrorState + Alert + disabled) (UX-045); wizard reviews (inline spinner + Alert + raw message). No screen is egregious alone; the *combination* across screens erodes predictability (§5.16 C5).
9. **Draft/input volatility** — onboarding form, reminder drafts, wizard state are in-memory only; process death loses everything (UX-021, UX-036). F3 holds for navigation-back, not for interruption.
10. **Copy quality drift** — mostly excellent human Persian, with localized lapses («بعدن ثبت میکنم», «Skip for Development», generic «خطا» titles ×9). Terminology is otherwise consistent (یادآور/درمان/پیشرفت used uniformly).

## 8. Design System / UX Pattern Gaps

Gaps for the next planning stage (no components are added in this audit):

1. **Unavailability idiom** — no canonical presentation for "data exists but is unavailable/stale/syncing" (needed by UX-015/029/037). Candidate: a documented EmptyState/Skeleton variant or status row pattern.
2. **Success feedback primitive guidance** — `toastConfig` supports success; the app never established *when* success is toasted vs implied. Needs a written feedback policy (which actions celebrate, which are silent) — policy gap, not component gap.
3. **Form-section primitive** — onboarding/profile forms hand-roll field stacks with raw `marginBottom: 10` gaps; no field-stack/section pattern (spacing rhythm unenforced outside canonical components).
4. **Selection control for small value sets** — gender/units/conditions expose the need for a canonical single-select row/segmented pattern beyond Card-selected (the wizard cards are heavy for 3 options). Pattern gap, not urgent.
5. **Draft-persistence pattern** — zustand stores are session-memory; no hydration-to-storage convention for in-progress forms (F3/interrupted states). Technical UX gap.
6. **Queue/sync visibility pattern** — offline queue exists with no UI vocabulary («queued», «syncing», «will sync»). Needed before offline UX can be honest (H4).
7. **Dead-affordance lint** — no guardrail catches empty handlers / unreachable routes (class of UX-001/009/006). Candidate future guardrail rule.
8. **Dependencies: `zod` is installed but imported by zero source files** (verified across all import forms in Phase-4 methodology; still true at audit). Either the validation-layer it was intended for is an unbuilt plan (relevant to gaps 3/6) or it is dead weight — PRODUCT/ENG decision, logged here because it explains why forms validate by hand.
9. **Digit normalization duplication** — two parallel `toPersianDigits` helpers (`src/utils/digits.ts`, `src/lib/settings/format.ts`) with 5 feature-local re-export/consumers — DS-consistency debt (UX-019).

## 9. UX Debt Map

| Group | Findings | Highest | Most affected | Recurring pattern |
|---|---|---|---|---|
| A. Core journey debt | UX-001/002/003/009/034 | **P0** | Treatment, Reminders | Dead/blocked core actions |
| B. Navigation debt | UX-006, UX-030 | P1 | Auth, Treatment wizard | Orphaned routes; fixed flow order |
| C. Form/data-entry debt | UX-004/005/013/022/026/036 | P1 | Onboarding, Auth, Occurrence | Free-text over canonical structure; volatility |
| D. State/feedback debt | UX-008/010/011/015/016/017/018/027/037/045 | P1 | Today, Treatment, Support | Silent success; silent failure; state conflation |
| E. Accessibility debt | UX-014*, UX-025 + per-feature PASS notes | P2 (pending device) | — | Mostly code-clean; device-verification outstanding |
| F. RTL/Persian debt | UX-019, UX-040 | P3 | Onboarding, utils | Minor; conventions otherwise solid |
| G. Responsive debt | UX-014 (keyboard) + DEVICE-VERIFY set | P2 (pending device) | Forms | Keyboard opt-in rare |
| H. Content debt | UX-007, UX-027, UX-040, UX-024 | P1 (UX-007 is funnel+trust) | Auth, Onboarding | Localized lapses in strong copy base |
| I. Design System debt | UX-019/031/035/050(—)/gaps §8 | P2 | Reviews, onboarding | Raw substitutions for canonical patterns |
| J. Interaction debt | UX-001/009/032/034 | P0 | Treatment, Today | Affordances without behavior |
| K. Performance UX debt | none evidence-backed beyond R-1 typeface | — | — | Clean (optimistic UI, virtualized lists, cheap effects) |
| L. Trust/data-truthfulness debt | UX-003/015/037 + UX-007 credentials | **P0** | Treatment, Today, Auth | Mock-as-real; zero-as-unavailable; dead credentials |

\* UX-014 doubles here and in G.

## 10. Feature Completeness Matrix

| Feature | Screens | Journeys | States | A11y | RTL | Responsive | DS | Content | Overall |
|---|---|---|---|---|---|---|---|---|---|
| F01 Launch | PASS | PASS | ISSUES | ISSUES | PASS | PASS | PASS | N/A | GOOD |
| F02 Auth/Lock | ISSUES | ISSUES | PASS | ISSUES | PASS | PARTIAL | ISSUES | ISSUES | FAIR |
| F03 Onboarding | ISSUES | ISSUES | ISSUES | PASS | ISSUES | PARTIAL | ISSUES | ISSUES | NEEDS ATTENTION |
| F04 Today | PASS | PASS | ISSUES | PASS | PASS | PARTIAL | PASS | PASS | GOOD |
| F05 Treatment | ISSUES | ISSUES | ISSUES | PASS | PASS | PARTIAL | PASS | PASS | **CRITICAL** |
| F06 Reminders | ISSUES | ISSUES | ISSUES | PASS | PASS | PARTIAL | ISSUES | PASS | NEEDS ATTENTION |
| F07 Progress | PASS | PASS | PASS | UNKNOWN | PASS | PARTIAL | PASS | PASS | GOOD |
| F08 Calendar | PASS | PASS | PASS | PASS | PASS | PARTIAL | PASS | PASS | EXCELLENT |
| F09 Person selection | PASS | PASS | PASS | PASS | PASS | PARTIAL | PASS | PASS | GOOD |
| F10 Account | PASS | PASS | ISSUES | PASS | PASS | PARTIAL | PASS | PASS | GOOD |
| F11 Support | PASS | PASS | ISSUES | PASS | PASS | PARTIAL | PASS | PASS | FAIR |
| F12 Notifications | PASS | PASS | PASS | PASS | PASS | PARTIAL | PASS | PASS | GOOD |
| F13 Care Network/QR | PASS | PASS | ISSUES | UNKNOWN | PASS | PARTIAL | PASS | PASS | GOOD |
| F14 Settings | PASS | PASS | PASS | PASS | PASS | PARTIAL | PASS | PASS | GOOD |
| F15 Content/Pro | PASS | PASS | PASS | UNKNOWN | PASS | PARTIAL | PASS | PASS | GOOD |

("Responsive" = PARTIAL app-wide because device rendering is unverified; keyboard handling is the one code-level concern — UX-014.)

## 11. Journey Completeness Matrix

| ID | Feature | Goal | Happy path | Error path | Recovery | Feedback | A11y | RTL | Responsive | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| J-01 | Auth | Sign in via OTP | ✅ 2 steps | ✅ field+toast | ✅ edit-number | ✅ | ✅ | ✅ | ✅ | COMPLETE |
| J-02 | Onboarding | Create profile | ✅ | ⚠️ banner only | ✅ skip | ⚠️ silent | ✅ | ⚠️ date format | ⚠️ | ISSUES (UX-004/005) |
| J-03 | Auth | Register account | ❌ unreachable | — | — | — | — | — | — | **ISSUES (UX-006/007; PRODUCT DECISION)** |
| J-04 | Auth | Reset password | ❌ orphaned | — | — | — | — | — | — | **ISSUES (UX-006)** |
| J-05 | Lock | PIN unlock | ✅ | ✅ haptic | ✅ retry | ✅ | ⚠️ | ✅ | ✅ | COMPLETE |
| J-06 | Today | Complete dose | ✅ 1 tap | ❌ silent rollback | ⚠️ tap again | ⚠️ visual only | ✅ | ✅ | ✅ | ISSUES (UX-008) |
| J-07 | Today | Skip dose | ✅ | ❌ silent rollback | ⚠️ | ⚠️ | ✅ | ✅ | ✅ | ISSUES (UX-008) |
| J-08 | Today | Change day | ✅ | ✅ | ✅ | ✅ list swap | ✅ | ✅ | ⚠️ strip fit | COMPLETE |
| J-09 | Today | Edit occurrence | ✅ | ⚠️ Alerts | ✅ back | ⚠️ | ⚠️ | ✅ | ⚠️ | ISSUES (UX-013/026) |
| J-10 | Messages | Open message/link | ✅ | ✅ توجه Alert | ✅ | ✅ | ✅ | ✅ | ✅ | COMPLETE |
| J-11 | Today | Log activity | ✅ | ⚠️ Alert | ✅ back | ❌ silent goBack | ✅ | ✅ | ⚠️ | ISSUES (UX-018) |
| J-12 | Today | Log measurement | ✅ | ⚠️ | ✅ | ❌ silent | ✅ | ✅ | ⚠️ | ISSUES (UX-018) |
| J-13 | Today | Log symptom | ✅ | ⚠️ Alert | ✅ | ❌ silent | ✅ | ✅ | ⚠️ | ISSUES (UX-018) |
| J-14 | Treatment | Create medication plan | ✅ 7 screens | ⚠️ raw msg | ✅ back/draft | ❌ silent success | ✅ | ✅ | ⚠️ | ISSUES (UX-010/012) |
| J-15 | Reminders | Create measurement reminder | ❌ empty Details step | — | ⚠️ | ❌ | ✅ | ✅ | ⚠️ | **ISSUES (UX-002, P0)** |
| J-16 | Reminders | Create activity reminder | ❌ same | — | ⚠️ | ❌ | ✅ | ✅ | ⚠️ | **ISSUES (UX-002)** |
| J-17 | Reminders | Create symptom reminder | ❌ same | — | ⚠️ | ❌ | ✅ | ✅ | ⚠️ | **ISSUES (UX-002)** |
| J-18 | Treatment | Pause/delete item | ❌ dead buttons | — | — | ❌ none | ✅ | ✅ | ✅ | **ISSUES (UX-001, P0)** |
| J-19 | Treatment | Add recipient mid-flow | ✅ | ✅ | ✅ return | ✅ | ✅ | ✅ | ⚠️ | COMPLETE |
| J-20 | Progress | View dashboard | ✅ | ✅ retry | ✅ | ✅ skeleton | ⚠️ charts | ✅ | ✅ | COMPLETE |
| J-21 | Progress | Change person | ✅ | ✅ in-picker | ✅ | ✅ | ✅ | ✅ | ✅ | COMPLETE |
| J-22 | Progress | Customize charts | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | COMPLETE |
| J-23 | Progress | Export PDF by email | ✅ staged | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | COMPLETE |
| J-24 | Progress | Shared granted/online views | ✅ | ✅ | ✅ | ✅ | ⚠️ | ✅ | ⚠️ | COMPLETE |
| J-25 | CareNet | Pair via QR | ✅ | ✅ translated | ⚠️ no crossover | ⚠️ | ⚠️ | ✅ | ✅ | ISSUES-minor (UX-048/049) |
| J-26 | Calendar | 30-day performance | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ title fit | COMPLETE |
| J-27 | CareNet | Pair via code | ✅ | ✅ banner | ✅ retry | ⚠️ | ✅ | ✅ | ✅ | COMPLETE |
| J-28 | Account | Hub / details | ✅ | ⚠️ identity load | ✅ | ✅ | ✅ | ✅ | ✅ | COMPLETE |
| J-29 | Account | Edit profile | ✅ | ✅ | ✅ | ⚠️ | ✅ | ✅ | ⚠️ | COMPLETE |
| J-30 | Support | Contact channel | ✅ | ⚠️ Alert dead-end | ❌ no fallback | ⚠️ | ✅ | ✅ | ✅ | ISSUES-minor (UX-046) |
| J-31 | Notifications | Grant permission | ✅ | ✅ denied path | ✅ settings | ✅ state row | ✅ | ✅ | ✅ | COMPLETE |
| J-32 | Content | Browse/save article | ✅ | ✅ | ✅ | ✅ skeletons | ⚠️ | ✅ | ✅ | COMPLETE |
| J-33 | CareNet | Remove connection | ✅ confirm | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | COMPLETE |
| J-34 | CareNet | Edit permissions | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | COMPLETE |
| J-35 | Settings | Change theme/prefs | ✅ instant | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | COMPLETE |
| J-36 | Account | Logout | ✅ confirm | ✅ | — | ✅ | ✅ | ✅ | ✅ | COMPLETE |
| J-37 | Settings | Enable/disable PIN | ✅ verify | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | COMPLETE |
| J-38 | Settings | Export data | ✅ staged | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | COMPLETE |
| J-39 | Settings | Manage consents | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | COMPLETE |
| J-40 | Treatment | Measurement configuration step | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | COMPLETE |

---

## 12. Top UX Problems Across YARA

Ranked by impact × frequency × task importance × confidence. No solutions here — decision inputs only.

| ID | Feature | Problem | Why it matters | Sev | Priority | Evidence | Journeys |
|---|---|---|---|---|---|---|---|
| UX-001 | Treatment | Pause/delete buttons on item detail are empty handlers | Users tap destructive/management controls; nothing happens — trust + core task | P0 | CRITICAL | `MedicationDetailScreen.tsx:405-409` | J-18 |
| UX-002 | Reminders | Shared reminder Details step renders nothing (R-3) | Measure/activity/symptom reminder creation is a dead-end screen | P0 | CRITICAL | `ReminderDetailsScreen.tsx:40`; PHASE-1 §3.10 | J-15/16/17 |
| UX-003 | Treatment | 3/4 sections show mock data as the user's real plan (R-2) | Fabricated clinical content = core trust violation (H1) | P0 | CRITICAL | `TreatmentScreen.tsx:15,132`; PHASE-1 §4/§5-R2 | J-14/18 |
| UX-006 | Auth | No register entry from Login; ForgotPassword orphaned; password collected but never used | New-user acquisition blocked as shipped; dead credentials confuse | P1 | CRITICAL | `LoginScreen.tsx` (no links), `routes.ts:66`, `RegisterScreen.tsx:156-229` | J-03/04 |
| UX-008 | Today | Complete/skip failure rolls back silently | User's logged dose may not have stuck and nothing says so | P1 | HIGH | `useReminders.ts:79-86,121-128` | J-06/07 |
| UX-004/005 | Onboarding | Birth date & gender as free text | First-run medical data entry is error-prone and unstructured | P1 | HIGH | `CreatePatientProfileScreen.tsx:193-207` | J-02 |
| UX-010/011 | Treatment/Reminders | Plan creation succeeds silently | Completion of the product's central task is indistinguishable from cancellation | P1 | HIGH | `MedicationWizardReviewScreen.tsx:181-182`; `ReminderReviewScreen.tsx:186` | J-14/15/16/17 |
| UX-009 | Today | Past-day rows have no-op action buttons | Fake-enabled controls; user retries dead buttons | P1 | HIGH | `TodayScreen.tsx:198-199` | J-06 (past) |
| UX-012 | Treatment | Raw `err.message` surfaced on review submit | Technical/English text can reach users | P1 | HIGH | `MedicationWizardReviewScreen.tsx:197` | J-14 |
| UX-014 | Global | `keyboardAvoiding` on 4/55 Screen consumers | Fields can hide behind keyboard on form screens | P2 | MEDIUM-HIGH | grep census; `Screen.tsx` opt-in | all forms |
| UX-016/017/018 | Global | 1 success toast app-wide; Alert-as-error ×9; silent entry-screen success | Feedback model inconsistent with §5.6 mapping | P2 | MEDIUM | census in §7 patterns 1-2 | many |

## 13. What YARA Already Does Well

1. **One Design System, actually enforced** — 0 guardrail violations across 358 files; canonical primitives compose nearly every surface; the Phase-2 consolidation (1 overlay system, 1 press value, 1 search field, 1 person picker, 1 Jalali engine) is real and visible in every feature audit above.
2. **The daily loop** — Today's scan→one-tap-complete with optimistic UI, idempotency keys, and an offline queue is genuinely low-friction (F7 exemplar).
3. **Honest states where implemented** — Loading/Empty/Error trio is canonical in Progress, Today, CareNet, Treatment-medication; skeletons are geometry-matched; Progress is a model feature.
4. **RTL/Persian discipline** — hand-mirrored layouts everywhere, logical-order tab bar doubling as SR order, Persian digits/Jalali dates, a parity-pinned calendar engine, charts that flip via a sanctioned hook, and *no* forceRTL hacks.
5. **Best-in-app error copy** — Login's network toast and CareNet's error-code translation table are exactly the what/what-now model the rest of the app should adopt.
6. **Permission & consent maturity** — notifications permission state machine with denied-path recovery; PIN lock on background; consent screen; export staged honestly (server-side PDF with explicit recipient).
7. **Safety-positive flow design** — explicit recipient selection in every clinical logging flow (H7), review-before-commit wizards, confirmations on true destruction (logout, remove connection).
8. **Engineering truthfulness culture** — R-1/R-2/R-3 documented for three phases instead of papered over; the audit found *no* new fabricated data beyond the known R-2.

## 14. UX Invariants — Things Future Redesign Must Preserve

1. Optimistic Today completion + idempotency keys + offline queue semantics (may be *surfaced* more, never removed).
2. The phase gate order (auth → pin → onboarding → main) and background PIN auto-lock.
3. Canonical overlay taxonomy + explicit-dismissal contracts (Sheet not drag-dismissable by documented decision E2).
4. RTL doctrine: no forceRTL; hand-mirroring; logical-order declaration; ChevronLeft row-enter; carousel calendar; Persian digits via a *single* helper (consolidation welcome, convention not).
5. `shared/calendar` as the only date engine (parity-tested).
6. Explicit recipient/person selection before clinical logging (H7).
7. Review-before-commit structure of creation wizards (steps may be reordered/merged *only* without losing review).
8. Error-copy standard set by Login/CareNet (extend it, don't fork it).
9. Data truthfulness: R-2 resolution must *replace* mock data — never relabel it (H1).
10. Design System governance: guardrails, exceptions register, theme-first tokens (§5.15 DS1–DS6).
11. Skip paths that respect user control (onboarding skip, optional fields).
12. `__DEV__` gating of all dev tooling.

## 15. Unverified / Requires Device Validation

None of the following are claimed as defects — they are outstanding verification:

- Screen-reader behavior (focus order, announcements of toasts/overlays/dynamic changes) — needs TalkBack/VoiceOver passes (aggregate UX-025).
- Rendered keyboard behavior on form screens (UX-014 severity depends on it).
- Dynamic-type / large-font rendering (metric pills, week strip, occurrence rows).
- Camera permission-denied runtime path & scanner usability in low light (`QRScannerView` internals) (UX-048).
- Actual notification delivery on-device (OEM battery constraints, channel behavior, exact-time firing) (UX-020).
- Haptics behavior (PIN error) beyond code call.
- Small-phone layout of the 7-day strip, wizard footers with keyboard open, long Persian names in rows/titles.
- Bootstrap failure behavior (no dedicated error state — behavior unknown).
- Real network behaviors (timeouts, server error shapes) against the error-translation tables.

## 16. Phase 4 Release Blockers (kept separate from UX refinement)

**Inherited, NOT part of UX refinement scope:**
- **R-5** production API base URL is a staging placeholder (`src/config/env.ts`) — infrastructure decision.
- **R-6** store identifiers unset (`com.anonymous.patienntapp`, no iOS bundle id) — distribution decision.
- **R-1** font assets absent (typography identity) — brand/design decision with device verification.
- **R-4** pre-existing test flake (`useProgress`) — engineering hygiene.

**Interface with UX findings:** **R-2** (mock Treatment data) and **R-3** (reminder draft→form mapping) are *both* Phase-4 blockers and this audit's UX-003/UX-002 — they must be fixed once, at the product/data layer, and the UX findings close with them. UX-001 (dead delete/pause) is new relative to Phase 4 (handlers were log-only then; they are empty now) and is a product decision + implementation task.

## 17. Recommended Refinement Order

Evidence-based prioritization (USER VALUE + FREQUENCY + UX IMPACT + DEPENDENCY + CONFIDENCE). This is sequencing, not a redesign plan:

1. **Treatment truthfulness & item management (UX-003, UX-001, UX-010/011/012)** — the product's core promise; blocks trust; also un-blocks the feedback policy work (pattern 1) for the highest-stakes flows. R-2 decision needed first (product/data), then the dead controls.
2. **Shared reminder flow completion (UX-002 / R-3)** — unblocks three core creation journeys; establishes the draft→form pattern the whole flow family reuses.
3. **Account lifecycle decision + implementation (UX-006/007, UX-022, UX-023, UX-024)** — pure product decision then small implementation; affects every new user. (UX-018 here refers to the §7 pattern via J-03/04.)
4. **Feedback policy unification (UX-008, UX-016, UX-017, UX-018, UX-034, UX-045)** — one written policy + one pass across 6 screens fixes a systemic pattern (highest leverage per effort).
5. **Onboarding form quality (UX-004, UX-005, UX-021, UX-040/041)** — first-impression surface; reuses existing canonical pickers (low novelty, high polish value).
6. **Occurrence edit alignment (UX-013, UX-026)** — converts the last raw-TextInput/Alert screen to canonical patterns.
7. **Streak/unavailability idiom (UX-015, UX-027, UX-029, UX-037)** — establishes the missing "unavailable" vocabulary (§8 gap 1) then applies to 3 surfaces.
8. **Keyboard/Responsive device pass (UX-014 + §15 list)** — requires device tooling; batch with R-1 font verification.
9. **Hygiene tail (UX-019, UX-024, UX-032, UX-036, UX-039, UX-043, UX-046, UX-049, UX-051, UX-053, UX-054, zod decision)** — bundle into neighboring passes.

Rationale note: Today is deliberately *not* first — its core loop is healthy; its defects (UX-008/009/015) are feedback-layer and ride along with item 4. Treatment's blocks are upstream of most other work because two of its three P0s distort what users see as their data.

## 18. Audit Conclusion

YARA's foundation is demonstrably strong — a real Design System, disciplined RTL/Persian craft, honest loading/empty/error machinery, and a daily loop that already feels premium. On top of that foundation sit a small number of **product-shaped holes**: a Treatment tab that is only partially real (mocks, dead destructive controls), a reminder creation family that dead-ends for non-medication plans, an acquisition funnel that isn't wired, and a feedback layer that under-communicates both success and failure. Everything else is refinement, not rescue.

The 54 findings, 40 journeys, and 10 cross-feature patterns in this document are the complete discovery baseline. The next stage can now make feature-by-feature decisions — each finding carries its evidence, and §14 lists exactly what must not be lost while fixing them.

**No redesign was implemented. No business logic was changed. No data was fabricated. No tests were deleted or weakened. No application code was modified in any way — this document is the sole output.**
