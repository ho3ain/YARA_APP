# YARA UX Target-State Specification

**Document:** `docs/ui-ux/TARGET-STATE-SPECIFICATION.md` · Version **1.0.0** · Date: 2026-09-08
**Basis:** commit `7b8652a` (verified unchanged at authoring time) · Companion: `FEATURE-BY-FEATURE-UX-AUDIT.md` (finding IDs UX-xxx), `UX-PRINCIPLES.md` (rule IDs §5.x), `docs/ui-audit/` Phases 1–4.
**Status:** Canonical bridge between Principles, Current Product, and Implementation. After approval, feature implementation prompts are derived **from this document**, one feature at a time.

---

## 0. Document Control

| Item | Value |
|---|---|
| Scope | Every user-facing feature/journey discovered in the repository (15 features, 66 screens, 40 journeys) |
| Requirement IDs | `TS-{FEATURE}-{LAYER}-{NNN}` embedded per feature; cross-feature `TS-X-{TOPIC}-{NNN}` |
| Layer codes | TRUTH · EFF (effortlessness) · CLR (clarity) · STATE · FB (feedback) · FORM · IA · EMOT (emotional) · A11Y · RTL · RESP · DS · VIS · WRITE · PERF · NAV |
| Requirement count | **55** unique feature-level requirement IDs + **26** cross-feature = **81** (several IDs bundle multiple numbered sub-requirements, e.g. FORM-001/002) |
| Product decisions | 14 (§10, PD-01…PD-14) — none resolved silently |
| Device validation | 9 areas (§11) — none claimed as done |
| DS/pattern gaps | 8 (§12) — none implemented |
| Changed in this step | **Nothing** outside `docs/ui-ux/` (verified: `git status` = docs only) |

## 1. Purpose

The Audit tells us what exists; the Principles tell us how to judge it. Neither tells an implementation agent **what to build**. This document does: for every feature it fixes the target experience, the exact UX requirements, the required states/actions/feedback, the invariants that must survive, and the Definition of Done — concretely enough that "Implement Treatment per the Target-State Specification" is an unambiguous instruction, while explicitly quarantining everything that is a product/backend/device decision rather than a specification.

**Reading rule for implementation agents:** requirements are binding unless prefixed `PRODUCT DECISION REQUIRED` / `BACKEND CONTRACT REQUIRED` / `DEVICE VALIDATION REQUIRED`. Visual targets bind hierarchy and behavior, not pixels (the Design System owns pixels).

## 2. Source of Truth

1. `UX-PRINCIPLES.md` v1.0.0 — evaluation standard (rules cited as §5.x + rule code, e.g. §5.6 FB1).
2. `FEATURE-BY-FEATURE-UX-AUDIT.md` v1.0 — current-state map (findings cited as UX-xxx).
3. Phase 1–4 docs — architecture, invariants, exceptions E1–E18, blockers R-1…R-6.
4. **Verified source code** — re-verified at authoring (e.g. `MedicationDetailScreen.tsx:405-409` empty handlers; `ReminderDetailsScreen.tsx:40` null-rendering form still present; working tree unchanged since the audit). Where docs and code disagree, code wins and the discrepancy is logged in §17.3.

## 3. Target-State Methodology

Per feature: role → user goals → verified current state → eight-layer maturity assessment (honest, with finding IDs) → **Target Experience** (mental model) → screen-by-screen target → screen anatomy → journey targets (current vs target) → state matrix → action/feedback matrix → form/navigation/a11y/RTL/responsive/DS/visual/writing/trust/personalization/performance targets → invariants → Before→After specs for significant problems → **Definition of Done**.

Rules applied throughout: depth proportional to real complexity (Today/Treatment/Reminders/Auth/Onboarding deep; healthy features get preservation-focused specs) · every requirement traceable to a principle, finding, invariant, or verified behavior · UNKNOWN stays UNKNOWN · less cognitive work for the user is the only acceptable kind of added sophistication (§38 of the mission).

## 4. Eight-Layer Framework

| Layer | Target question | Audit anchor |
|---|---|---|
| 1 Product Truth | What must the user be able to trust here? | UX-001/002/003/009/015/037 |
| 2 Effortlessness | Easiest *safe* way to accomplish the task? | UX-004/005/006/022/026/030 |
| 3 Clarity | After 3 seconds, what is understood? | UX-032, CTA census |
| 4 State Intelligence | Does every meaningful state have meaning + next step? | UX-008/015/027/031/037 |
| 5 Feedback | After acting, does the user know what happened & what's next? | UX-008/010/011/016/017/018/034/045 |
| 6 Form Excellence | Least cognitive/physical effort, safe and correct? | UX-004/005/013/014/021/022/026 |
| 7 IA / Navigation | Does the product organize around user intent? | UX-006/030/049/053 |
| 8 Emotional Quality | How should the user feel? | W5/H-class findings, §9 of Principles |

Maturity legend: 🟢 Strong · 🟡 Needs refinement · 🟠 Weak · 🔴 Critical gap · ⚪ N/A · ❓ Unknown/requires validation.

## 5. Global Feature Maturity Matrix

Assessed from audit evidence; every non-green cell cites finding IDs. (Overall Target Priority = §14.)

| Feature | Truth | Effortless | Clarity | States | Feedback | Forms | IA/Nav | Emotional | Overall Priority |
|---|---|---|---|---|---|---|---|---|---|
| Launch | 🟢 | ⚪ | 🟢 | 🟡 UX-052 | ⚪ | ⚪ | 🟢 | 🟢 | LOW |
| Authentication | 🟠 UX-007 | 🟡 UX-022/023 | 🟢 | 🟡 UX-023 | 🟢 | 🟡 UX-022 | 🔴 UX-006 | 🟢 | **CRITICAL** |
| Onboarding | 🟢 | 🔴 UX-004/005 | 🟢 | 🟡 UX-021 | 🟡 UX-041 | 🔴 UX-004/005 | 🟢 | 🟡 UX-040 | **HIGH** |
| Today | 🟠 UX-009/015 | 🟢 | 🟢 | 🟠 UX-009/027 | 🔴 UX-008/016 | 🟡 UX-013/026 | 🟢 | 🟡 | **CRITICAL** |
| Treatment | 🔴 UX-001/003/032 | 🟡 UX-030 | 🟡 UX-032 | 🟠 UX-003-masks | 🔴 UX-010/011/012 | 🟢 | 🟡 UX-030 | 🔴 | **CRITICAL** |
| Reminders | 🔴 UX-002 | 🟢 | 🟡 UX-034 | 🟠 UX-034/036 | 🟠 UX-011/034 | 🟢 | 🟡 | 🟡 | **CRITICAL** |
| Progress | 🟡 UX-037 | 🟢 | 🟢 | 🟡 UX-037 | 🟢 | 🟢 | 🟢 | 🟢 | MEDIUM |
| Calendar/Date-Time | 🟢 | 🟢 | 🟢 | 🟢 | 🟢 | 🟢 | 🟢 | 🟢 | LOW (preserve) |
| Person Selection | 🟢 | 🟢 | 🟢 | 🟢 | 🟢 | ⚪ | 🟢 | 🟢 | LOW (preserve) |
| Account | 🟢 | 🟢 | 🟢 | 🟡 UX-043 | 🟢 | 🟢 | 🟢 | 🟢 | LOW |
| Support | 🟢 | 🟢 | 🟢 | 🟡 | 🟠 UX-045/046 | ⚪ | 🟢 | 🟡 | MEDIUM |
| Notifications | 🟡 UX-047 | 🟢 | 🟢 | 🟢 | 🟢 | ⚪ | 🟡 UX-047 | 🟢 | MEDIUM |
| Care Network / QR | 🟢 | 🟡 UX-049 | 🟢 | 🟡 UX-048 | 🟢 | 🟢 | 🟡 UX-049 | 🟢 | MEDIUM |
| Settings | 🟢 | 🟢 | 🟢 | 🟢 | 🟢 | ⚪ | 🟢 | 🟢 | LOW |
| Content / Pro | 🟡 UX-051 | 🟢 | 🟢 | 🟢 | 🟢 | ⚪ | 🟢 | 🟢 | LOW |

Honesty note: five features are already at preservation level. The transformation concentrates in five features (Auth, Onboarding, Today, Treatment, Reminders) plus one cross-feature feedback/state constitution — by design, not by omission.

---

## 6. Feature Target States

### 6.1 App Launch (F01)

**A. Product Role.** The silent gate: establishes identity, security, and theme before any content shows. Supports every other feature; the user should never think about it.
**B. User goals.** "Open YARA and land where I expect — my day, my login, or my lock screen — quickly."
**C. Current state.** Phase gate `loading → auth → pin → onboarding → main`; spinner during bootstrap; gate order and re-key semantics are correct. Limitation: bootstrap failure has no dedicated surface (behavior unknown); boot spinner is non-textual (UX-052).
**D. Eight-layer assessment.**
| Layer | Now | Works | Gap | Evidence | Target |
|---|---|---|---|---|---|
| Truth | 🟢 | Gate reflects real auth/pin/onboarding stores | Bootstrap-failure behavior undefined | `AppBootstrap.tsx` | TRUTH-001 |
| Effortless | 🟢 | Nothing to do | — | — | preserve |
| Clarity | 🟢 | Minimal | — | — | preserve |
| States | 🟡 | Loading spinner | Failure state unspecified | UX-052 | STATE-001 |
| Feedback | ⚪ | — | — | — | — |
| Forms/IA/Emot | 🟢 | Calm, quiet | — | — | preserve |

**Target Experience.** Cold open → on-canvas spinner (≤ ~1s typical) → exact right destination. If the app cannot finish starting, the user sees a calm Persian message and a «تلاش مجدد» action — never a frozen or blank screen.
- **TS-LAUNCH-STATE-001:** Bootstrap failure must render the canonical error surface (message + retry) instead of an undefined state. (Principle §5.6, E4; closes UX-052-adjacent gap. Retry semantics: re-run bootstrap; if repeated, same surface — no data claims.)
- **TS-LAUNCH-A11Y-002:** Boot/loading surfaces must be perceivable non-visually (text or SR announcement); DEVICE VALIDATION REQUIRED for actual announcement behavior.
**Invariants to preserve:** gate order; re-key-per-phase (fresh nav state per identity transition); `__DEV__` gating; canonical Spinner presentation.
**Definition of Done:** gate order unchanged → failure surface exists & is canonical → loading is text-perceivable → tsc/lint/lint:ui/jest green → device pass confirms no flash-of-wrong-destination.

### 6.2 Authentication & App Lock (F02)

**A. Product Role.** The product's front door and its privacy promise (health data behind OTP login + optional PIN). Acquisition-critical.
**B. User goals.** "Sign in with my phone in under a minute." / "Create an account." / "Keep my health data private, even from someone holding my phone."
**C. Current state (verified).** Login = phone→OTP, best-in-app error copy; `PinScreen` + background auto-lock solid. **Register/ForgotPassword are unreachable (no links from Login — UX-006); Register collects a password that OTP login never uses (UX-007); OTP uses generic Input, not CodeInput (UX-022); no resend affordance (UX-023).** Dev-skip correctly `__DEV__`-gated.
**D. Eight-layer assessment.**
| Layer | Now | Works | Gap | Evidence | Target |
|---|---|---|---|---|---|
| Truth | 🟠 | OTP flow truthful | Password asked but never used = misleading requirement | UX-007 | TRUTH-001 |
| Effortless | 🟡 | 2-step login, preserved phone | OTP field mismatch; no resend | UX-022/023 | EFF-001/002 |
| Clarity | 🟢 | Clear steps, «ویرایش شماره» | — | — | preserve |
| States | 🟡 | Loading/validation/disabled | Resend/timeout state missing | UX-023 | STATE-001 |
| Feedback | 🟢 | Field mapping + network toast | — | — | preserve |
| Forms | 🟡 | phone-pad, inline errors | OTP control, resend | UX-022 | FORM-001/002 |
| IA | 🔴 | — | Acquisition dead-end; orphans | UX-006 | IA-001 |
| Emot | 🟢 | Calm, professional | — | — | preserve |

**Target Experience.** A new user can always find «ثبت‌نام» from the login screen; a returning user signs in with phone + a six-digit code field that behaves like every other code field in the app; if the SMS is slow, a visible resend affordance with countdown removes the "did it send?" anxiety; nobody is ever asked for a credential the app will not use. PIN lock stays invisible until it is needed, then feels like a bank app — reassuring, not annoying.
- **TS-AUTH-IA-001:** Login screen must provide a visible path to registration and (per PD-04 outcome) account recovery. **PRODUCT DECISION REQUIRED (PD-04)** on the acquisition model before the link target is final; the *requirement* "no dead-end front door" is binding now. (UX-006)
- **TS-AUTH-TRUTH-001:** The app must not request information it does not use. Depending on PD-04: remove password/confirm-password from Register, or make credentials functional at login. No silent half-state. (UX-007; Principle H1-class honesty)
- **TS-AUTH-FORM-001:** OTP entry uses the canonical `CodeInput` (same as connection flow). (UX-022; §5.16 C1)
- **TS-AUTH-STATE-001 / EFF-002:** OTP step provides a resend affordance with countdown (per backend resend policy — **BACKEND CONTRACT REQUIRED** for resend endpoint behavior); while waiting, copy communicates the wait, not an error.
- **TS-AUTH-EMOT-001:** Keep the network-error toast wording as the product's error-copy reference; extend, never fork, it.
**Journey targets.** J-01 Sign-in: unchanged structure; OTP field + resend added; exit unchanged. J-03 Register: **TARGET = reachable in ≤1 tap from Login, collect only used fields, land on Login with a success message** (details gated by PD-04). J-04 Forgot: either wired per PD-04 or removed from routes — no orphan (PRODUCT DECISION inside PD-04). J-05 PIN: preserve as-is.
**State matrix (OTP step).** initial → typing (inline clear) → submitting (button loading) → verified → navigate · invalid-code (field error «کد تأیید نامعتبر است» — exact copy per server contract) → retry in place · network (toast + stay) → retry · resend-waiting (countdown) → resend available · resend-sent (confirmation feedback) · too-many-attempts (server contract — BACKEND REQUIRED).
**Before→After (signature).** CURRENT: password collected, never used. PROBLEM: misleading requirement + wasted effort. WHY: trust/honesty at the very first contract with the user. TARGET: credential model matches login reality (per PD-04). EXPECTED: "YARA asked only for what it actually needs." DOD: no unused credential fields; register reachable per decision; tests cover both paths.
**Invariants:** `__DEV__` gating of dev-skip; background auto-lock; phone-step→OTP-step structure with preserved phone; canonical error mapping.
**Definition of Done:** no orphaned auth routes → OTP uses CodeInput → resend per backend contract → register/forgot resolved per PD-04 (no unused fields) → all auth journeys green in suite → device validation of keyboard flow.

### 6.3 Onboarding / Profile Creation (F03)

**A. Product Role.** First-run data foundation: who the user is (name, birth date, gender) — clinically relevant, emotionally first-impression.
**B. User goals.** "Set up my profile quickly and move on." / "I'll do it later — don't force me."
**C. Current state (verified).** Role-routed forms with skip; input preserved on API error; **birth date & gender are free text (UX-004/005); no field validation; input lost on process death (UX-021); «بعدن ثبت میکنم» copy defect (UX-040); double loading indication (UX-041).**
**D. Eight-layer assessment.**
| Layer | Now | Works | Gap | Evidence | Target |
|---|---|---|---|---|---|
| Truth | 🟢 | Data saved as entered | — | — | FORM-001/002 improve data quality |
| Effortless | 🔴 | Skip exists | Typing where taps suffice | UX-004/005 | EFF-001 |
| Clarity | 🟢 | Labels canonical | Date format ambiguity | UX-004 | CLR-001 |
| States | 🟡 | Loading/error | Draft persistence | UX-021 | STATE-001 |
| Feedback | 🟡 | Banner on error | Success = silent navigation | audit §6.2 | FB-001 |
| Forms | 🔴 | — | Structured controls absent | UX-004/005 | FORM-001/002 |
| IA | 🟢 | Role routing | — | — | preserve |
| Emot | 🟡 | Warm tone exists | Copy defect | UX-040 | WRITE-001 |

**Target Experience.** First data entry in YARA feels like a helpful receptionist, not a form: name typed naturally; birth date picked from the Jalali calendar; gender chosen with one tap; everything survives an interruption; and the user who just wants to look around skips in one tap without guilt.
- **TS-ONB-FORM-001:** Birth date uses the canonical Jalali `CalendarPickerModal` (Dialog) — no typed dates. Wire format per existing backend contract (`BACKEND CONTRACT REQUIRED` only if current format differs from picker output; conversion logic lives app-side per R4 doctrine). (UX-004; §5.8 FO8)
- **TS-ONB-FORM-002:** Gender uses a canonical single-select control (Card-selected rows or a sanctioned small-set pattern — **DESIGN SYSTEM GAP §12.4**). Value set = **PRODUCT DECISION REQUIRED (PD-11)**; free-text «سایر» handling per that decision. (UX-005)
- **TS-ONB-CLR-001:** No date-format text needed once the picker lands; until then any helper text must state the exact expected order. Superseded by FORM-001 at implementation.
- **TS-ONB-STATE-001:** Form draft survives process death within the onboarding phase (storage-backed draft, cleared on completion/skip). Pattern: **DESIGN SYSTEM GAP §12.5** (draft-persistence convention) — pilot here. (UX-021; F3)
- **TS-ONB-FB-001:** Completion produces a defined success transition (advance with a calm confirmation state/toast per the global feedback policy TS-X-FB-001); no double loading indication — button `loading` is the single indicator (UX-041).
- **TS-ONB-EFF-001:** Skip stays; saving is never forced. (preserve)
- **TS-ONB-WRITE-001:** «بعدن ثبت میکنم» → «بعداً ثبت می‌کنم» (or policy-approved equivalent). (UX-040)
**State matrix.** initial · typing · validation (inline, specific, after FORM-001/002 mostly structural-impossible errors) · submitting (single indicator) · API-error (banner + preserved fields) · offline (submit guarded with the standard network copy) · skipped (exit) · draft-restored (silent or one-line notice — implementation choice within policy).
**Invariants:** role routing; skip; preserved-input-on-error.
**Definition of Done:** date+gender structured → draft survives kill-and-reopen → single loading indicator → validation only for real impossibilities → copy fixed → journeys J-02 green → a11y labels on new controls → device validation of calendar-in-onboarding flow.

### 6.4 Today / Home (F04)

**A. Product Role.** The daily companion: the screen users open many times a day to answer "what do I need to do for my health right now?" — and the product's emotional center.
**B. User goals.** "See what's due today at a glance." / "Mark a dose done in one tap." / "See what I accomplished." / "Get to a specific day's picture." / "Read my messages."
**C. Current state (verified).** Excellent core loop: status pills (icon+label), per-row primary, optimistic completion with idempotency keys + offline queue. **Gaps: complete/skip failure rolls back silently (UX-008); past-day rows are fake-enabled no-ops (UX-009); streak renders 0 when data is unavailable (UX-015); occurrence edit is raw-text/Alert (UX-013/026); today-empty conflates "none scheduled" with "all done" (UX-027); offline queue invisible (UX-029); entry-screen success silent (UX-018).**
**D. Eight-layer assessment.**
| Layer | Now | Works | Gap | Evidence | Target |
|---|---|---|---|---|---|
| Truth | 🟠 | Real occurrence data, honest empties (tense-correct) | Zero-vs-unavailable; dead past-day buttons | UX-009/015/027 | TRUTH-001/002 |
| Effortless | 🟢 | 1-tap complete; date strip | — | — | preserve |
| Clarity | 🟢 | Status pills; completed collapse | — | — | preserve |
| States | 🟠 | 3 empty variants; loading/error | Past-day state lies; queue invisible | UX-009/029 | STATE-001/002 |
| Feedback | 🔴 | Optimistic flip | Silent rollback; no queue hint | UX-008/029 | FB-001/002 |
| Forms | 🟡 | — | Occurrence edit raw/Alert | UX-013/026 | FORM-001/002 |
| IA | 🟢 | Context→time→actions→history | — | — | preserve |
| Emot | 🟡 | Warm empties | False «۰» streak undermines trust | UX-015 | EMOT-001 |

**Target Experience.** You open YARA and instantly see your day. Tapping «انجام شد» responds instantly and *stays* done; if the phone is offline it quietly marks as "will sync"; if sync actually fails, the row tells you and offers a way forward — you are never left guessing whether your medicine was recorded. Past days read as history (no fake buttons). The streak never lies: a real number, or nothing (with why), never a fake zero. Editing an occurrence feels like every other form in the app: structured time picker, inline validation, no Alerts.
- **TS-TODAY-FB-001 (Before→After).** CURRENT: completion failure = silent optimistic rollback. PROBLEM: user can't distinguish success from failure. WHY: trust collapses exactly when certainty matters (medication). TARGET: keep the optimistic interaction; add explicit pending/failed state on the row + recovery. EXPECTED: "I tapped, it responded, and if it failed I know and can act." DOD: (a) no silent rollback — failure state visible on the row, (b) retry/undo affordance per policy, (c) offline → visible «ثبت شد — پس از اتصال همگام می‌شود» class hint (copy per TS-X-WRITE-002), (d) idempotency unchanged, (e) duplicate-completion prevented. (UX-008; §5.6 FB1; §5.7 E4)
- **TS-TODAY-TRUTH-001 (past days).** CURRENT: past rows render enabled buttons wired to `() => {}`. PROBLEM: fake affordances. WHY: dead controls are the fastest trust-killer (§10 anti-pattern 1/19). TARGET: **PRODUCT DECISION REQUIRED (PD-05)** — either (a) late-logging allowed (buttons functional for a defined grace window per clinical rule) or (b) past rows become read-only history rows. Requirement *now*: no enabled-looking control without behavior. (UX-009; §5.5 A5)
- **TS-TODAY-TRUTH-002 (streak).** CURRENT: `currentStreak || 0`. TARGET: three-state — real value / explicit «در دسترس نیست» presentation / nothing-rendered-with-context — **never** a fabricated 0. Use the canonical unavailability idiom (**§12.1 DS GAP**). (UX-015; §5.19 H2)
- **TS-TODAY-STATE-001 (queue visibility).** Offline-queued completions are perceivable (row-level sync indicator or summary chip), consistent with TS-X-STATE-003. (UX-029; H4)
- **TS-TODAY-STATE-002 (empty semantics).** Split the today-empty message: "nothing scheduled" vs "all done" get distinct, honest copy. (UX-027)
- **TS-TODAY-FORM-001/002:** Occurrence edit: time entry via canonical `TimePickerClock` (in Sheet/Dialog), note via labeled Input with inline counter/validation (≤150), errors inline — `Alert.alert` eliminated from this screen. (UX-013/026; §5.8)
**Screen anatomy (target — largely already true).**
```
Screen (Today)
├── Context: identity header (profile / messages+badge / calendar) + streak [truthful metric]
├── Time: PersianWeekCalendar strip (day selection)
├── Primary: pending rows — status pill · title/time · complete · skip · row-detail
├── Secondary: completed group (collapsed, count, dimmed)
└── (states overlay in place: loading skeleton-safe area / error+retry / empty variants ×3)
```
**Action/Feedback matrix.**
| Action | Immediate | Persisted | Success | Failure | Recovery |
|---|---|---|---|---|---|
| Complete | row flip (optimistic) | server w/ idempotency key | flip persists + streak refresh | row enters failed state + message | retry in place / queue if offline |
| Skip | row flip (optimistic) | server | persists | failed state + message | retry in place |
| Change day | list swap | route param | list reflects date | ErrorState + retry | — |
| Save occurrence | button loading | update mutation | inline success per policy | inline field/banner errors, input kept | correct & resave |
**Invariants (must not change):** optimistic completion + rollback-on-failure *semantics* (now *surfaced*); idempotency keys; offline queueing; empty-variant structure; completed-collapse; week-strip conventions; tab-anchored position.
**Definition of Done:** no silent completion failure → past-day policy implemented (per PD-05, zero fake controls) → streak truthful (3-state) → occurrence edit canonical (clock picker + inline validation) → queue visible → empty-split copy → all Today journeys green in suite → device pass for strip fit/large text.

### 6.5 Treatment (F05)

**A. Product Role.** The plan of record: what the user takes/measures/does, managed here; feeds Today's schedule and Progress's meaning. Currently the product's largest truth debt.
**B. User goals.** "See the treatment plan I'm actually following." / "Start a new plan (medication or tracking)." / "Pause or stop a plan when my doctor says so." / "Check details of one item."
**C. Current state (verified).** Medication authoring = real 7-screen wizard with review + persistent draft. **BUT: 3 of 4 sections render `treatmentMockData` as if real (UX-003/R-2); item-detail «توقف یادآوری‌ها»/«حذف…» are empty functions (UX-001); completion is silent (UX-010); shared-review error path generic+raw (UX-011/012); detail boxes show non-interactive actionText (UX-032); expansion state resets (UX-031).**
**D. Eight-layer assessment.**
| Layer | Now | Works | Gap | Evidence | Target |
|---|---|---|---|---|---|
| Truth | 🔴 | Medication data real | Mock-as-real ×3; dead destructive controls | UX-001/003 | TRUTH-001/002 |
| Effortless | 🟡 | Catalog+search; staged wizard | Fixed order; unit-position asymmetry | UX-030 | EFF-001 |
| Clarity | 🟡 | Section grammar clear | actionText reads tappable but isn't | UX-032 | CLR-001 |
| States | 🟠 | Medication section canonical | Mock sections can't show real states | UX-003 | STATE-001 |
| Feedback | 🔴 | — | Silent creation; raw error text | UX-010/011/012 | FB-001/002 |
| Forms | 🟢 | SearchField; pickers | — | — | preserve |
| IA | 🟡 | 4-section mental model ✓ | Order questions | UX-030 | IA-001 |
| Emot | 🔴 | — | The plan may be partly fiction | UX-003 | EMOT-001 |

**Target Experience.** Everything on this screen is *your real plan*. Sections you haven't populated say so honestly and invite you to start. Every item opens a detail view whose actions actually work: pausing silences reminders with a clear confirmation, and deleting asks once, in plain Persian, then really deletes (or is removed entirely if the product says so — PD-01). Finishing a plan wizard returns you to Treatment with your new plan visibly present and a quiet confirmation. Nothing looks clickable that isn't.
- **TS-TREATMENT-TRUTH-001 (R-2 resolution).** Mock sections are replaced by real data surfaces. **PRODUCT DECISION + BACKEND CONTRACT REQUIRED (PD-02):** real read-models for measurement/activity/mood exist as hooks (`useMeasurements/useActivities/useSymptoms` — verified present); the decision is plan-shape/detail-routing. Binding requirements regardless of decision: (a) no mock rendering in production paths, (b) each section implements the canonical loading/empty/error states, (c) truthful per-section count, (d) item detail routes per item type (no all-roads-to-MedicationDetail). (UX-003; H1)
- **TS-TREATMENT-TRUTH-002 (item actions).** Pause/delete must do what their labels say. **PRODUCT DECISION REQUIRED (PD-01)** on semantics (pause = stop scheduling + keep history; delete = soft-delete + confirm; reversibility policy). Binding now: destructive actions get Alert confirmation labeled by outcome; both actions implement pending/success/failure feedback per the action matrix; no empty handlers anywhere. (UX-001; §5.5 A4/O5)
- **TS-TREATMENT-FB-001:** Wizard completion lands on Treatment with the new plan visible + success feedback per global policy (TS-X-FB-001) — never a silent reset+navigate. (UX-010)
- **TS-TREATMENT-FB-002:** Review-screen submit errors follow the error constitution: human Persian, distinguish network vs validation, retry in place, **no raw `err.message`**. Shared `ReminderReviewScreen` aligns (its generic Alert + raw ActivityIndicator become canonical). (UX-011/012)
- **TS-TREATMENT-CLR-001:** Detail-box `actionText` either becomes a real affordance or loses affordance styling. (UX-032; §10 anti-pattern "affordance without action")
- **TS-TREATMENT-IA-001 / EFF-001:** Wizard step order may be revised **only** via a product decision recorded against PD-flow (condition-earlier? unit placement unification?); review-before-commit is not negotiable (invariant). Until decided: order unchanged. (UX-030)
- **TS-TREATMENT-STATE-001:** Expansion persistence is a nice-to-have; restore section expansion within session if trivially cheap — otherwise acceptable to leave (explicitly LOW). (UX-031)
**Screen anatomy (Treatment Home — target).**
```
Screen
├── Header (title + settings gear)
├── Section cards ×4 (real data): icon-chip · title · truthful count · expand/collapse
│     └── items (interactive rows → type-correct detail) · «شروع درمان» · «+» add
└── States per section: loading (canonical) / empty (guidance + start CTA) / error (retry)
```
**Action/Feedback matrix.**
| Action | Immediate | Persisted | Success | Failure | Recovery |
|---|---|---|---|---|---|
| Start section plan | navigate wizard | draft store | — (journey continues) | draft preserved on back | resume |
| Submit plan | button loading | create plan | success feedback + landing at Home with plan visible | human error + retry in place | draft intact |
| Pause item | confirm Alert → loading | pause API (per PD-01) | state pill/notice «متوقف شد» | toast + unchanged state | undo per PD-01 |
| Delete item | confirm Alert (labeled) | delete API (per PD-01) | row removed + feedback | toast + row stays | re-attempt / support |
| Expand section | instant toggle | — | — | — | — |
**Invariants:** wizard staging + review-before-commit; draft persistence across steps; catalog-before-typing; section-card grammar; per-section canonical states (medication today, all sections at target); explicit recipient selection preserved downstream.
**Definition of Done:** zero mock rendering in production → zero empty handlers → every section shows canonical loading/empty/error with real data → detail actions work end-to-end with confirmations → submit feedback per policy → raw error text eliminated → journeys J-14/18 green (J-15/16/17 unblock with §6.6) → device pass on wizard keyboard flow.

### 6.6 Reminders — shared creation flow (F06)

**A. Product Role.** Turns a chosen tracking item into a live schedule (the engine that feeds Today/notifications). Medication pipeline is real; the shared (measurement/activity/symptom) pipeline is the audit's P0 blockage.
**B. User goals.** "Schedule reminders for the tracking plan I just chose — with the times *I* want." / "Know exactly what will remind me, before I save."
**C. Current state (verified).** Pattern cards tappable (fixed Phase-1) → **Details renders nothing** (`PatternFormRenderer` null on string patterns — UX-002/R-3) → Review summarizes draft → submit (silent success / generic Alert error / blocked-validation unexplained UX-011/034/035). Medication wizard pickers (clock/wheel/dose) are canonical and excellent.
**D. Eight-layer assessment.**
| Layer | Now | Works | Gap | Evidence | Target |
|---|---|---|---|---|---|
| Truth | 🔴 | — | A core step renders nothing | UX-002 | TRUTH-001 |
| Effortless | 🟢 | Canonical pickers exist | — | — | preserve |
| Clarity | 🟡 | Review summary | Empty step confuses purpose | UX-002 | CLR-001 |
| States | 🟠 | — | Blocked submit unexplained; draft volatility | UX-034/036 | STATE-001/002 |
| Feedback | 🟠 | — | Silent success; Alert error; raw spinner | UX-011/035 | FB-001 |
| Forms | 🟢 | Pickers | Missing target fields (PD-08) | — | FORM-001 |
| IA | 🟡 | Pattern→Details→Review reads right | — | — | preserve |
| Emot | 🟡 | — | Blank step = "is this broken?" | UX-002 | EMOT-001 |

**Target Experience.** After choosing *what* to track and *for whom*, the user sets *when*: the schedule form is fully rendered (times via the same clock/pickers used in the medication wizard — one interaction language), the review screen shows exactly what will be scheduled, saving confirms clearly, and validation problems are explained inline. Nothing in the flow feels unfinished.
- **TS-REM-TRUTH-001 (R-3 resolution).** The draft's pattern must map to structured form state and render real, editable schedule UI in Details. **PRODUCT DECISION + BACKEND CONTRACT REQUIRED (PD-03 + PD-08):** which fields the shared schedule form exposes (times count/time picker/pattern-specific options) and their wire shape. Binding now: (a) Details never renders as an empty step, (b) if PD-08 is temporarily unresolved, the flow must skip the empty step and go Pattern→Review with an explicit in-review summary (interim honest state) — **an empty step is never acceptable.** (UX-002)
- **TS-REM-STATE-001:** Review validation failure shows an inline error summary (ReminderErrorSummary pattern) naming what's missing — never a silent blocked button. (UX-034)
- **TS-REM-FB-001:** Submit = button `loading` (replace raw ActivityIndicator); success per global policy; failure = human Persian + retry in place + draft intact (shared screen inherits TS-TREATMENT-FB-002). (UX-011/035)
- **TS-REM-STATE-002:** Draft survives process death within the creation journey (same draft-persistence gap as §12.5; pilot scope per implementation prompt). (UX-036)
- **TS-REM-FORM-001:** Any new schedule fields use the canonical pickers (TimePickerClock / wheel / dose-stepper inside Sheet/Dialog, E15); no new picker mechanics.
**Journey targets.** J-15/16/17 (create measurement/activity/symptom reminder): select → config → recipient → pattern → **fully rendered schedule step** → review (complete summary) → save (clear feedback) → Treatment. Dead ends: 0. Steps: same count, all meaningful.
**Invariants:** pattern-card interaction (pressed feedback, role=button); wizard footer slot; review-before-commit; draft store shape extended, not replaced; canonical picker hosting.
**Definition of Done:** Details renders real form (or honest interim skip per TRUTH-001b) → validation surfaces inline → submit feedback per policy → raw spinner removed → draft survives kill-reopen (if in scope) → J-15/16/17 complete end-to-end in tests → device pass for keyboard in schedule step.

### 6.7 Progress (F07)

**A. Product Role.** The "why it's worth it" screen: trends, achievements, shareable/exportable reports. Healthy; targeted refinement only.
**C/D. Current + layers.** All layers 🟢–🟡. Gap: chart gaps/staleness unexplained (UX-037); chart-card SR semantics ❓ DEVICE VALIDATION REQUIRED.
- **TS-PROG-TRUTH-001:** Chart data gaps (days with no entries) must be visually/verbally distinguishable from zero-trend — presentation per **§12.1 unavailability idiom**; exact semantics **PRODUCT DECISION (PD-13, clinical)** on what a gap means (no entries vs not recorded vs device-off). Until decided: current rendering stands, gap-detection work must not fake continuity. (UX-037; H2)
- **TS-PROG-A11Y-001:** Chart cards expose meaningful Persian summaries for screen readers (trend direction + period), not just names. DEVICE VALIDATION REQUIRED post-implementation.
**Target Experience.** Unchanged strengths (skeleton-first, person context, honest export staging). Added: gaps in data read as "داده‌ای ثبت نشده" contexts, not silent holes; charts are describable aloud.
**Invariants:** skeleton geometry-matching; PersonPicker adapter pattern; `useChartDirection`; full-screen flow from hub; export staging (person→email→month).
**Definition of Done:** gap semantics decided & implemented per PD-13 → chart SR summaries exist → everything else byte-equivalent behavior → journeys J-20…J-24 remain green.

### 6.8 Calendar / Date-Time (F08)

**A. Role.** Temporal infrastructure: week strip (Today), performance view, and the canonical pickers. **Already the app's most engineered surface (parity-pinned Jalali engine).**
- **TS-CAL-PRESERVE-001:** No redesign targets. Preserve: `shared/calendar` as sole engine; carousel chevron semantics (E4); picker-in-Dialog taxonomy; Persian month/digit rendering.
- **TS-CAL-RESP-001:** Week-strip fit and performance-title truncation on small phones — DEVICE VALIDATION REQUIRED; findings route back as P3 fixes if any.
**Definition of Done:** N/A (preservation feature) — pass = conventions still hold after neighboring work (regression-checked via existing suites).

### 6.9 Person / Profile Selection (F09)

**A. Role.** The "whose data am I looking at / logging for" control — a clinical-safety primitive.
- **TS-PERSON-PRESERVE-001:** PersonPicker remains the only person surface; extension slots stay the sanctioned adaptation mechanism; row label «انتخاب {name}» unchanged.
- **TS-PERSON-PD-007:** Whether Today becomes person-scoped for caregivers — **PRODUCT DECISION REQUIRED (PD-07)**. If yes: reuse PersonPicker identity grammar in the Today header (no new surface). Until decided: unchanged.
**Definition of Done:** N/A (preserve) — suites + a11y labels remain green after neighboring work.

### 6.10 Account / Profile Hub (F10)

**A. Role.** Identity + preferences gateway. Healthy.
- **TS-ACCOUNT-STATE-001:** Identity-load failure gains an explicit recoverable surface (ErrorState w/ retry scoped to the identity card) instead of skeleton-forever ambiguity. (UX-043)
- **TS-ACCOUNT-PRESERVE-001:** Conditional create/edit routing; logout confirmation; hub grouping — unchanged.
**Definition of Done:** identity error state exists → suites green.

### 6.11 Support (F11)

**A. Role.** Help + care-network shortcuts. Polish-level.
- **TS-SUPPORT-FB-001:** Unify feedback to the canonical mapping: load errors stay `ErrorState`; offline guard becomes inline disabled-with-reason (already partly true) — remove the redundant `Alert.alert` offline guards; channel-open failure keeps a message but adds the actionable fallback (show the address/number to copy) per E4 what-next. (UX-045/046)
**Definition of Done:** one feedback mechanism per situation type → no alert-only dead ends → journeys J-30/J-33…J-35 green.

### 6.12 Notifications (F12)

**A. Role.** The delivery mechanism of the product's core promise («یادآور») — settings-side mature.
- **TS-NOTIF-STATE-001:** When notifications are denied, surfaces that promise reminders (Today/Treatment/reminder flows) show a calm, one-line contextual hint with a path to settings (pattern: reuse the offline-banner grammar). Copy requirement, not fake promise: state *that* reminders won't notify, never claim delivery guarantees. (UX-047)
- **TS-NOTIF-DEVICE-001:** Actual delivery on-device (OEM constraints, channel effects) — DEVICE VALIDATION REQUIRED; findings feed R-6-adjacent release work, not this spec.
**Invariants:** permission state machine; denied-path open-settings; reconcile-on-change scheduling; POST_NOTIFICATIONS manifest.
**Definition of Done:** denied-context hint ships → permission flows unchanged → device validation of delivery documented.

### 6.13 Care Network / QR (F13)

**A. Role.** Trust-chain setup (patient↔caregiver pairing) — first impression of sharing health data.
- **TS-CARE-STATE-001:** Camera-permission path: explicit pre-permission context already exists via Permissions explainer; runtime denial state inside the scanner must present guidance + «ورود دستی کد» alternative. DEVICE VALIDATION REQUIRED for native dialog behavior; code-level target = denial never dead-ends. (UX-048)
- **TS-CARE-NAV-001:** Lookup failure (scan or code) offers a crossover to the other pairing method (scan-fail → «ورود با کد» link; code-fail → «اسکن QR»). (UX-049)
- **TS-CARE-PRESERVE-001:** Error-code translation table is the model for app-wide server errors — preserve and reuse (TS-X-WRITE-003).
**Definition of Done:** no pairing dead-end → both crossovers exist → permission denial handled → journeys J-25/27/33/34 green → device pass on camera.

### 6.14 Settings (F14)

**A. Role.** Control surface. Healthy — preservation feature.
- **TS-SET-PRESERVE-001:** Single hub (two coherent entries), canonical SettingsControls, PIN verify flow, permission machinery — unchanged.
- **TS-SET-PD-010:** HealthConnect screen's real capability — **PRODUCT DECISION REQUIRED (PD-10)**: either scope it to what exists or mark the screen's promises accordingly; no invented integration claims. (UX-051)
**Definition of Done:** capability claim matches reality (per PD-10) → suites green.

### 6.15 Content / Pro (F15)

**A. Role.** Engagement/education layer (ForYou/Journeys/Saved/Article) + Pro status page. Content is healthy.
- **TS-CONTENT-PRESERVE-001:** Feed skeletons, pagination spinner, RTL body renderer conventions — unchanged.
- **TS-CONTENT-PD-009:** Pro/commerce status — **PRODUCT DECISION REQUIRED (PD-09)**: current informational-only landing is honest; if commerce is planned, it's a new feature (not this spec). Until then: no purchase affordances added.
- **TS-CONTENT-WRITE-001:** Deep-link metadata scheme `salamat://` vs app scheme `patienntapp` — **PRODUCT DECISION REQUIRED (PD-12)**: unify or document as internal-only; no silent choice. (UX-053)
**Definition of Done:** Pro posture recorded (PD-09) → scheme decision recorded (PD-12) → content journeys stay green.

### 6.16 Other discovered features (hygiene tail)

- **TS-HYG-001:** `DevScreen` (zero importers) and any remaining unreachable code: remove or wire per a future hygiene prompt — not a UX journey. (UX-054)
- **TS-HYG-002:** `direction: I18nManager.isRTL ? "rtl" : "rtl"` no-op ternary (`MedicationDetailScreen`): replace with plain `"rtl"` or removal when that file is next touched (behavior-identical cleanup). (audit §6.5P)
- **TS-HYG-003:** `zod` dependency (0 imports): decide adopt-for-validation (pairs with §12.5/§12.3 gaps) or remove — **PRODUCT/ENG DECISION**, tracked in §10 as PD-14.
- **TS-HYG-004:** `toPersianDigits` dual implementations consolidate to one canonical helper (§12.8) when touched. (UX-019)

---

## 7. Cross-Feature Target States

Binding product-level patterns every implementation prompt inherits. (These are the "constitution" the audit's §7 patterns converge to.)

- **TS-X-FB-001 — Success feedback policy.** Every meaningful completion (plan created, occurrence completed via non-optimistic path, profile saved, code copied) produces *proportional* confirmation: quiet (visible state change alone) for in-context mutations the user just watched happen; toast for completions confirmed after the fact or off-screen. Never two indicators for one event (see UX-041). Anchors: §5.6 FB1/FB3; fixes pattern §7.1 of audit.
- **TS-X-FB-002 — Failure feedback model.** Any mutation that does not persist must leave *visible, calm, recoverable* traces: row/control-level failed state with retry where local (Today), inline banner/message where form-based (reviews), toast only for transient network class (login model). No `Alert` for errors. No silent rollbacks. No raw `err.message` (TS-X-ERR-001). Anchor: §5.7; fixes UX-008/010/011/012/034/045.
- **TS-X-FB-003 — Pending model.** Button `loading` is the only in-button pending indicator; optimistic surfaces show their pending/failed state at the point of interaction; skeletons for first content loads. Anchor: §5.6 table.
- **TS-X-STATE-001 — Loading.** First load on a screen = skeleton (geometry-matched) or LoadingState; inline refresh = existing content + subtle activity; never an empty state while pending (anti-pattern 13).
- **TS-X-STATE-002 — Empty taxonomy.** Product must distinguish: **zero** (nothing exists; honest empty state) · **no results** (search/filter context) · **unavailable** (exists but can't be fetched — see TS-X-UNAVAIL-001) · **not configured** (capability off — Pro/HealthConnect pattern) · **loading** (skeleton). Each has its own copy and next step. Fixes UX-015/027/037 class.
- **TS-X-STATE-003 — Sync/queue visibility.** Offline-created/queued mutations are perceivable (row-level or summary-level) until confirmed; copy states what will happen («پس از اتصال همگام می‌شود» class), never fabricates success. Fixes UX-029; enables H4.
- **TS-X-UNAVAIL-001 — Unavailability idiom (DS GAP promotion).** One canonical presentation for "value/data exists but is unavailable right now" (metric placeholder / chart gap / section note) with Persian copy pattern «در دسترس نیست» + optional reason. Defined once in the DS (§12.1), consumed everywhere. Prerequisite for TS-TODAY-TRUTH-002 and TS-PROG-TRUTH-001.
- **TS-X-ERR-001 — No raw technical exposure.** Server errors render via translation tables (CareNet model, TS-X-WRITE-003) or safe generic Persian + retry; stack traces/English internals never. Anchor: §5.7 E6; fixes UX-012.
- **TS-X-WRITE-001 — Terminology table.** یادآور، درمان، پیشرفت، تیم مراقبتی، ثبت، همگام‌سازی — one concept, one term, app-wide; new features consult before coining. Anchor: §5.18 W3.
- **TS-X-WRITE-002 — Offline/queue copy requirement.** Communicate *persistence intent + future sync* only when the app has the evidence (queued); success language asserts only confirmed persistence (per §22 good-example rule).
- **TS-X-WRITE-003 — Server-error translation pattern.** Per-feature `translateError(code)` tables with Persian specifics + safe default (adopt CareNet's pattern as canonical approach).
- **TS-X-FORM-001 — Form interaction language.** Visible labels always; structured controls over typing (pickers/selections for dates, times, small sets, codes); inline validation on blur/submit; input preserved through every failure; single primary submit; `keyboardAvoiding` on every form screen (**fixes UX-014 class** — keyboard discipline is part of the form contract, TS-X-FORM-002).
- **TS-X-BTN-001 — Buttons.** One primary per context (row-primacy in Today stays the sanctioned exception); hierarchy readable in grayscale; disabled controls explain; destructive = destructive variant + labeled confirmation.
- **TS-X-OVERLAY-001 — Overlays.** Phase-2 taxonomy immutable: Sheet (bottom options, explicit dismissal, grabber decorative), Dialog (centered decisions), Alert (destructive/system confirmations only — error-stocks migrate out per TS-X-FB-002), Toast (transient only). No stacked overlays; no feature Modals.
- **TS-X-NAV-001 — Navigation semantics.** Back never destroys consequential work silently; completion exits are explicit; every pushed screen has forward + exit; `Routes.*` registry discipline. Fixes orphan-class (UX-006 pattern) enforcement: no screen without an inbound path unless registered as a deep-link/phase root.
- **TS-X-A11Y-001 — Recurring a11y contract.** role+Persian label+state on every interactive; color-independent status/selection; ≥44 targets; overlays `accessibilityViewIsModal`; error text adjacent to cause. DEVICE VALIDATION REQUIRED for SR/dynamic-type at feature level.
- **TS-X-RTL-001 — Doctrine.** No forceRTL (permanent); hand-mirrored rows; logical-order declaration; ChevronLeft row-enter; carousel calendar; single canonical digit helper (§12.8 consolidation). Anchor: Phase-2 E4 + audit UX-019.
- **TS-X-DATE-001 — Dates/numbers.** `shared/calendar` sole engine; Jalali display; Persian digits via the one helper.
- **TS-X-MOTION-001 — Motion philosophy.** Purpose-only: press (0.7 token), state transitions (LayoutAnimation structural), overlay fade. No decorative motion, ever; meaning survives reduced-motion.
- **TS-X-PERF-001 — Perceived performance.** Optimistic where already designed; no blocking awaits on interaction; virtualized lists; cheap shadows; nothing added that animates layout.
- **TS-X-TRUST-001 — Truthfulness enforcement.** No mock-as-real anywhere (R-2 is the *fix target*, not a pattern); unavailable ≠ zero; no fake affordances (TS-X-DEAD-001).
- **TS-X-TRUST-002 — Confirmation policy.** Confirmations exist only for destructive/irreversible or clinically consequential actions; never for trivial taps (no alert-spam), never absent for true destruction.
- **TS-X-DEAD-001 — No dead affordances.** Every enabled-looking control behaves; every route reachable or removed. Candidate future guardrail rule (§12.7).
- **TS-X-DRAFT-001 — Draft persistence convention (DS GAP promotion).** Multi-step/long-form drafts survive process death within their journey (storage-backed, cleared on completion/cancel). Pilots: Onboarding (TS-ONB-STATE-001), reminder/wizard drafts (TS-REM-STATE-002).
- **TS-X-DS-001 — Governance.** Canonical primitives + semantic tokens only; token proposals through theme-first process; exceptions only via register; validation cadence (tsc/lint/lint:ui/jest) on every feature pass.

## 8. Global Target Experience

**YARA — Global Target Experience.** After full implementation of this specification, using YARA feels like being looked after by a calm, competent clinic assistant who speaks your language and never wastes your time.

**First impression:** the app opens to *your* day, in Persian, already meaningful — no tour, no setup theater; profile creation (if chosen) takes a minute of taps, not typing. **Daily use:** the Today loop — see what's due, tap done, watch it stay done — is a two-second ritual that visibly *works*, online or not. **Completing tasks:** every creation flow (a medication plan, a tracking reminder, a profile) follows the same honest arc: choose → configure with real controls → review what will happen → save with clear confirmation. **Entering data:** you type only what only you know (your name); everything structured is picked — Jalali calendar, clock, chips — and if the app dies mid-form, your work is there when you return. **Understanding status:** every pill, chart, and metric tells the truth: done is done, missed is named kindly, "no data" never masquerades as zero, offline work says it's waiting to sync. **Managing treatment:** the plan on screen is *your* plan; pausing or stopping something asks you once, respectfully, then does exactly what it said. **Handling errors:** mistakes and failures are explainable and reversible — inline messages next to the cause, a retry that resumes instead of restarts, and never a raw technical string or an empty reaction. **Trust:** nothing on any screen is decorative fiction; every affordance works; the app is careful with the person behind the data (PIN on background, confirmations before destruction, the right person's record on screen). **Accessibility:** the whole experience survives without color, without sight, at large text — because it was specified that way, per screen. **Persian-first:** it is not a translated app; it is a Persian app. **Emotional tone:** calm, kind, precise — premium because it is clear, consistent, restrained, and fast; never because it is decorated.

## 9. Global UX Invariants

Guardrails for **all** future implementation agents (violating any = failed DoD regardless of feature quality):

1. No mock/placeholder/fabricated data rendered as real (H1) — R-2's fix is the only sanctioned touch of that code.
2. No silent important failures; no unexplained blocked actions (FB/E-class).
3. No dead affordances — enabled-looking controls always behave (TS-X-DEAD-001).
4. No invented product behavior, business rules, backend contracts, or data semantics (PD/BACKEND markers rule).
5. Phase gate order (auth → pin → onboarding → main) + background PIN auto-lock unchanged.
6. Canonical overlay taxonomy, Sheet-not-drag-dismissable (E2), explicit dismissal — immutable.
7. RTL doctrine (no forceRTL; hand-mirror; logical order; ChevronLeft row-enter; carousel calendar) — immutable.
8. `shared/calendar` sole Jalali engine (parity-tested).
9. Explicit person/recipient selection before clinical logging.
10. Review-before-commit for creation wizards.
11. Optimistic Today completion + idempotency keys + offline queue semantics (surface them, never remove them).
12. Design System governance: primitives, tokens, exceptions register, guardrails (never weakened for green).
13. `__DEV__` gating of all dev tooling; no secrets/endpoints touched by UX work.
14. Destructive actions require labeled confirmation (Alert class); no dark patterns.
15. Persian-first copy quality; no English fragments in user-facing production UI.

---

## 10. Product Decisions Required

None of these may be resolved silently by an implementation agent. Each blocks or shapes the referenced requirements.

| ID | Decision needed | Why it matters | Current behavior | Possible directions | UX implications | Cannot be assumed |
|---|---|---|---|---|---|---|
| PD-01 | Treatment item pause/delete semantics (UX-001) | Core management actions are dead | Empty handlers | (a) implement pause+soft-delete w/ confirm; (b) remove buttons until real APIs | Determines TS-TREATMENT-TRUTH-002 scope; safety copy; reversibility | Whether backend pause/delete endpoints exist — **BACKEND CONTRACT REQUIRED** |
| PD-02 | Real read-models for measurement/activity/mood sections (UX-003/R-2) | Truthfulness of the core tab | Mock data rendered | (a) wire existing hooks + type-correct detail routing; (b) ship sections as explicit «به‌زودی» empty states | All Treatment states/counts; Progress linkage | Plan-shape API for non-medication sections |
| PD-03 | Draft→structured-pattern mapping (UX-002/R-3) | Unblocks 3 creation journeys | Details renders nothing | (a) full mapping per PD-08; (b) interim honest Pattern→Review skip | Shared-flow completion definition | Field-level clinical requirements for shared schedules |
| PD-04 | Account acquisition model (UX-006/007) | New users can't sign up as shipped | Register/Forgot orphaned; password unused | (a) link register (OTP-only, drop passwords); (b) invite-only by design (remove routes); (c) enable credential login | Login/Register composition; funnel | Intended signup policy; whether backend supports password auth |
| PD-05 | Past-day occurrence policy (UX-009) | Fake-enabled buttons | No-op handlers | (a) grace-window late logging; (b) read-only history rows | Today truth; row states | Clinical rule for late edits |
| PD-06 | Skip-reason capture (UX-028) | Motive data vs friction | Reason param unused in UI | (a) optional quick-reasons; (b) keep skipped w/o reason | Extra step vs insight | Clinical desire for reasons |
| PD-07 | Today person-scoping for caregivers (UX-042) | Whose "today" is it | Single-user Today | (a) person context on Today; (b) stays self-only | Header grammar; privacy defaults | Caregiver product intent |
| PD-08 | Shared schedule form field set (PD-03 detail) | What users configure | Nothing rendered | Times-count/time-of-day/pattern options variants | Form layout; pickers used | Backend schedule shape for non-med reminders |
| PD-09 | Pro posture (commerce or informational) (§6.15) | Honest Pro page | Informational + not-configured notice | (a) stays informational; (b) commerce feature later | Landing copy/CTAs | Monetization plan |
| PD-10 | HealthConnect scope (UX-051) | Capability honesty | Screen exists, depth unestablished | (a) scope to real capability; (b) explicit not-available state | Settings truth | Integration roadmap |
| PD-11 | Gender value set (UX-005) | Data quality + inclusivity | Free text | Fixed Persian value list + handling of «سایر» | Control design | Clinical/administrative value set |
| PD-12 | Deep-link scheme unification (UX-053) | Future OS-level links | `salamat://` metadata vs `patienntapp` scheme | (a) unify on app scheme; (b) document metadata scheme as internal | Messages routing safety | Server-side control of message metadata |
| PD-13 | Chart-gap semantics (UX-037) | Honest trends vs false continuity | Gaps render without explanation | (a) explicit «داده‌ای ثبت نشده» gap marking; (b) treat gaps as zero-trend (rejected by principles) | Progress chart truth; TS-PROG-TRUTH-001 | Clinical meaning of a missing entry (not recorded vs device-off vs true zero) |
| PD-14 | `zod` adoption vs removal (Phase-4 leftover; §6.16) | Dead dependency explains hand-rolled validation | Installed, 0 imports | (a) adopt as the validation layer for forms; (b) uninstall | Form validation architecture (§12 gaps) | Whether a validation-layer plan exists |


(PD-13 chart-gap semantics and PD-14 zod adoption are referenced in §6.7/§6.16 and tracked here for completeness.)

## 11. Device Validation Required

Code targets are specified; none of these may be claimed done without hardware:

1. Screen-reader passes (TalkBack/VoiceOver): focus order, overlay announcements, chart summaries, toast announcements (all features).
2. Dynamic-type/large-font rendering: Today rows, metric pill, week strip, wizard forms.
3. Keyboard behavior on all form screens (incl. `keyboardAvoiding` additions per TS-X-FORM-002) on small devices.
4. Camera: permission-denied runtime path, scanner ergonomics (CareNet §6.13).
5. Real notification delivery (OEM battery/channel behavior; POST_NOTIFICATIONS prompt flow).
6. Haptics (PIN error) perception.
7. Small-phone fit: 7-day strip, wizard footers with keyboard, long Persian names/titles.
8. Bootstrap-failure path (§6.1) on real cold start.
9. Real network failure shapes (timeouts/offline boundaries) vs error-translation tables.

## 12. Design System / Pattern Gaps

Identified only — **not implemented** here (per mission §20):

1. **Unavailability idiom** (promoted: TS-X-UNAVAIL-001) — canonical "unavailable/stale/queued" presentation + copy pattern.
2. **Success-feedback policy** (promoted: TS-X-FB-001) — policy, not component.
3. **Field-stack/section primitive** — canonical vertical form rhythm (onboarding/profile currently raw `marginBottom: 10`).
4. **Small-set single-select control** — gender/units/conditions (below Card-selected weight).
5. **Draft-persistence convention** (promoted: TS-X-DRAFT-001) — storage-backed draft standard.
6. **Queue/sync visibility vocabulary** (promoted: TS-X-STATE-003) — row/summary sync indicators.
7. **Dead-affordance guardrail rule** (promoted: TS-X-DEAD-001) — lint:ui candidate (empty handlers, unreachable routes).
8. **Digit-helper consolidation** (promoted: TS-X-RTL-001) — one `toPersianDigits`.

## 13. Feature Dependencies

Implementation sequencing constraints (evidence: route/import graph + PD structure):

```
PD-04 (account model) ──→ AUTH implementation
PD-01+PD-02 (item actions + real sections) ──→ TREATMENT implementation
PD-03+PD-08 (mapping + field set) ──→ REMINDERS implementation
Treatment/Reminders outputs ──→ TODAY truth states (past policy PD-05, streak idiom)
TS-X-FB/STATE/UNAVAIL constitution ──→ EVERY feature feedback pass (do early, once)
Onboarding forms (PD-11) ──→ independent
Support/Notifications/CareNet refinements ──→ independent (consume constitution)
Calendar/Person/Settings/Progress-core ──→ preservation only (no upstream deps)
```

- **Must happen first:** the cross-feature constitution pieces (TS-X-FB-001/002, TS-X-STATE-002/003, TS-X-UNAVAIL-001, TS-X-ERR-001) — defined here, consumed everywhere; implement alongside the first feature pass (Treatment), not as a separate delayed workstream.
- **Product-decision blockers:** PD-01/02 → Treatment; PD-03/08 → Reminders; PD-04 → Auth; PD-05 → Today; PD-11 → Onboarding. Features may proceed *around* unblocked requirements while decisions pend (each feature section marks what is binding-now vs gated).
- **Can happen independently:** Onboarding, Support, Account, Notifications hints, CareNet crossovers, hygiene tail.
- **Shared DS dependency:** gaps §12.1/§12.5/§12.6 land once, inside the first consuming feature.
- **Backend dependencies:** pause/delete (PD-01), non-med plan read-model (PD-02), shared schedule shape (PD-08), OTP resend (TS-AUTH-STATE-001), plan-create response shape (for truthful success copy).
- **Device-validation dependencies:** §11 items gate final DoD claims, not code completion.

## 14. Implementation Priority

Validates and refines the audit's recommended order (criteria: impact × frequency × task importance × safety/trust × dependency × confidence):

| Rank | Workstream | Priority | Rationale |
|---|---|---|---|
| 1 | **Treatment truth & management** (PD-01/02; UX-001/003/010/011/012) | **CRITICAL** | Core-promise tab; largest trust debt; unblocks feedback constitution rollout on the highest-stakes flows |
| 2 | **Shared reminder flow completion** (PD-03/08; UX-002/034/035/011) | **CRITICAL** | Unblocks 3 journeys; reuses Treatment's feedback/idiom work |
| 3 | **Account lifecycle** (PD-04; UX-006/007/022/023) | **CRITICAL** | Acquisition funnel; small implementation, product decision gated |
| 4 | **Today truth & feedback** (PD-05/06; UX-008/009/015/026/027) | HIGH | Healthy loop + targeted truth fixes; consumes constitution from #1 |
| 5 | **Onboarding forms** (PD-11; UX-004/005/021/040/041) | HIGH | First impression; independent |
| 6 | **Occurrence edit alignment** (UX-013/026 — inside #4 scope) | HIGH | Rides Today pass |
| 7 | **Constitution completion pass** (Support/Notifications/CareNet/Account/Progress deltas) | MEDIUM | UX-045/046/047/048*/049/043/037 |
| 8 | **Preservation passes** (Calendar/Person/Settings/Progress-core/Content) | LOW | Regression-guard only |
| 9 | **Hygiene tail** (§6.16; UX-019/024/031/032/036/039/040/043/046/049/051/053/054; zod PD-14) | LOW | Bundle into neighboring passes |

(*048 device-gated.) Note: Today is deliberately after Treatment — its loop is healthy; its fixes are feedback-layer and depend on the constitution that Treatment's pass pilots. This refines, not contradicts, the audit order (which flagged the same dependency).

## 15. Target-State Traceability

Every TS- requirement cites its origin inline (principle §5.x / finding UX-xxx / invariant / verified source). Distribution:

| Feature section | Unique requirement IDs | Traceability mix |
|---|---|---|
| Launch | 2 | UX-052 · §5.6 |
| Authentication | 5 | UX-006/007/022/023 · §5.16 C1 · §5.7 |
| Onboarding | 7 | UX-004/005/021/040/041 · §5.8 FO8 · F3 |
| Today | 6 (bundles ~9 numbered reqs) | UX-008/009/013/015/026/027/029 · §5.6 FB1 · §5.19 H2 |
| Treatment | 7 (bundles ~9 numbered reqs) | UX-001/003/010/011/012/030/031/032 · §5.5 A4 · §5.19 H1 |
| Reminders | 5 | UX-002/011/034/035/036 · §5.8 |
| Progress | 2 | UX-037 · §5.19 H2 |
| Calendar / Person / Account / Support / Notifications / CareNet / Settings / Content | 16 | UX-037/043/045/046/047/048/049/051/053 · invariants |
| Hygiene (§6.16) | 4 | audit §6.5P/UX-019/054; Phase-4 dep sweep |
| Cross-feature (§7) | 26 | §5.6–5.21 + audit §7 patterns 1–10 |
| **Total** | **55 feature-level + 26 cross-feature = 81 unique IDs** | |

## 16. Global Definition of Done

A feature implementation is DONE only when **all** hold:

1. **Truth:** no mock-as-real, no misleading state, no dead affordance, persistence semantics explicit (queued/synced/failed where applicable).
2. **UX:** intent + primary action obvious; minimum *necessary* steps; no unnecessary decisions/typing; the feature's state matrix and recovery model implemented.
3. **Feedback:** every meaningful action per TS-X-FB-001/002/003; success/failure/pending distinguishable; zero raw technical exposure.
4. **Forms:** structured where specified; validation inline and specific; input survives every failure; keyboard discipline per TS-X-FORM-002.
5. **Navigation:** no dead ends; predictable back; entry/exit per §6.x.
6. **Accessibility:** this spec's a11y items + TS-X-A11Y-001 (device items marked, not claimed).
7. **RTL/Persian:** doctrine intact; Persian digits/dates via canonical helpers; labels Persian.
8. **Responsive:** behavioral requirements met at code level; device items marked.
9. **Design System:** canonical primitives/tokens only; gap-promotions (if consumed) land canonically; guardrails 0 violations; exceptions registered.
10. **Visual:** hierarchy/clarity per feature's visual target; Phase-3 language preserved; zero decoration-for-decoration.
11. **Emotional:** calm/trustworthy/human — reviewed against the feature's Target Experience paragraph.
12. **Invariants:** §9 list intact (explicit check).
13. **Validation cadence:** tsc 0 · lint 0 errors/no new warnings · lint:ui 0 · scoped jest + full suite green · honest report incl. DEVICE VALIDATION REQUIRED leftovers.

## 17. Unknowns / Open Questions

**17.1 Genuinely unknown (tracked, not guessed):** real network error shapes vs translation tables · clinical rules behind PD-05/06/08/13 · caregiver product intent (PD-07) · commerce/HealthConnect roadmaps (PD-09/10) · SR/dynamic-type/keyboard rendered behavior (§11) · bootstrap-failure runtime behavior.

**17.2 Deferred to implementation prompts (by design):** pixel-level layout, exact new copy strings (communication requirements defined instead), test-case lists, migration steps for PD resolutions.

**17.3 Documentation↔source discrepancies log (code wins; history preserved):**
- Phase-2 DS §9 calls SearchField a "Phase-3 candidate"; it is canonical since Phase 3 — per UX-Principles §14 precedence, this spec treats it as canonical; older doc gets a pointer in its next revision (not edited here).
- Audit UX-001 recorded handlers as log-only during Phase 4; at authoring they are empty functions — spec targets the verified current state (empty handlers), and PD-01 superseding behavior.
- App scheme `patienntapp` vs message-metadata scheme `salamat://` — coexist today (internal parsing only); PD-12 decides future.

## 18. Final Validation

| Check | Result |
|---|---|
| Entire navigation tree covered (9 navigators, 66 screens, all tabs/stacks) | ✅ §5–§6 |
| All discovered features represented (15 + hygiene) | ✅ §6.1–§6.16 |
| All major journeys represented (40 mapped; target states for the 20 significant ones; others preservation-locked) | ✅ §6.x |
| Eight layers assessed per feature, honest mix (5 features at preservation) | ✅ §5 matrix + per-feature tables |
| States, actions/feedback, forms, navigation defined for majors | ✅ state + action matrices in §6.2–§6.6 |
| A11y / RTL / responsive / visual / emotional targets per feature | ✅ embedded per feature + §7 constitution |
| UX-PRINCIPLES used as standard; audit findings referenced | ✅ traceability §15 |
| No mock treated as real; no backend invented; no PD resolved silently | ✅ PD register §10 |
| Release blockers separated (R-5/R-6 remain infra; R-2/R-3 handled as PD-02/03) | ✅ §10/§13 |
| Invariants preserved (§9) and per-feature (§6.x) | ✅ |
| Evidence-based; unknowns marked (PD/BACKEND/DEVICE/UNKNOWN) | ✅ throughout |
| Not generic/superficial/redesign/code-review | ✅ per-feature target + DoD structure |
| Implementation prompts NOT written | ✅ (§42 respected — this doc is their source) |
| Production code untouched this step | ✅ `git status`: docs only |

**End of Target-State Specification v1.0.0.**
