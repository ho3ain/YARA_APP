# YARA UX Principles

**Document:** `docs/ui-ux/UX-PRINCIPLES.md` · Version **1.0.0** · Date: 2026-09-08
**Status:** Canonical. This is the product-experience constitution for YARA (`patiennt-app`).
**Scope:** Every future UI/UX decision — feature audits, redesigns, new screens, new components, copy changes — is evaluated against this document. It defines how YARA should *behave and feel as a product*, not how one screen should look.
**Companions (read together, do not duplicate):** `docs/ui-audit/PHASE-2-DESIGN-SYSTEM.md` (component/token contracts), `PHASE-2-EXCEPTIONS.md` (sanctioned deviations E1–E18), `PHASE-3-VISUAL-DIRECTION.md` (visual language), `PHASE-4-QA-MATRIX.md` (known defects/debt), `PHASE-4-RELEASE-READINESS-REPORT.md` (blockers R-1…R-6).

---

## 1. Purpose

Phase 1–4 built a truthful foundation: stable code (0 TS errors, 612/612 tests), one Design System, one overlay system, a defined visual language, and documented known debt. None of that, by itself, guarantees a good *product experience*.

This document closes that gap. It converts "good UX" from taste into **rules, reviewable criteria, and checklists** that:

- designers, engineers, PMs, QA and accessibility reviewers can apply identically;
- a feature-by-feature UX audit can score against (the next phase);
- future AI coding agents can execute without inventing product behavior from personal preference;
- a "Definition of Done" for any UI change can be derived from (see §12.1).

**This document contains no visual redesign directives.** Where it names components or tokens, it binds work to what already exists (Phase 2/3). Where it states an aspiration the current code does not meet, it says so explicitly — those become audit findings, not licenses to improvise.

## 2. Product Experience North Star

> **A YARA user managing their health should always know where they are, what matters right now, what they can do next, and what happened after they acted — with the least possible effort, in Persian, on their phone, without ever needing to understand the app's internals.**

YARA is a personal health companion for Persian-speaking users (patients and caregivers). The experience must feel: **trustworthy, calm, clear, friendly, premium, modern, sophisticated, clinically responsible, human, easy, low-friction.**

It must never feel: childish, gimmicky, visually noisy, decorative-for-its-own-sake, cold/overly clinical, complicated, intimidating, generic, or template-like.

North-star test for any change: *after this change, can a first-time user complete their task faster and with more confidence — and can a returning user do it almost without thinking?*

## 3. Core UX Philosophy

A user should not have to "figure out" how to use YARA. The interface must continuously answer six questions — every screen and state is a partial answer to them:

1. **Where am I?** — screen title, tab state, back affordance (`Header`, tab bar).
2. **What matters here?** — visual hierarchy: the most important information is the most visible (typography/spacing/color hierarchy, §5.14).
3. **What can I do?** — visible, labeled actions using canonical controls (`Button`, `IconButton` + label, `TextButton`).
4. **What should I do next?** — one clear primary action per context (§5.5), obvious next step in flows.
5. **What happened after I acted?** — feedback within one perceptual beat (§5.6): press state, loading, toast, state change.
6. **What if something goes wrong?** — errors that explain what happened, what to do, what happens next (§5.7); recovery without restarting.

The user spends cognitive effort on their **health task** — taking medication, logging a symptom, understanding progress — never on decoding the interface. Reducing unnecessary thinking, searching, remembering, navigating, and deciding is the constant duty of every screen.

**Explicit rule:** users must never need to understand the application's internal architecture (stores, query caches, API shapes, wizard draft state, sync queues) to accomplish a task. Internal structure may never leak into UI as terminology, ordering, empty sections, or unexplained states (see §5.19 for the data-truthfulness consequence).

## 4. UX Priority Hierarchy

When improvements conflict, decide by this order (1 wins over 2, 2 over 3, …):

| # | Priority | Meaning | Typical conflict |
|---|---|---|---|
| 1 | **Safety / correctness** | Right data, right person, right dose, right time; no fabrication | A "cleaner" empty state that hides a data problem |
| 2 | **Task completion** | The user can actually finish what they came to do | A pretty dead-end flow |
| 3 | **Clarity** | Understandable at first sight; unambiguous labels and states | A clever but vague icon |
| 4 | **Accessibility** | Usable with screen reader, low vision, motor limits, scaled text | Small elegant touch target |
| 5 | **Error prevention / recovery** | Hard to break, easy to recover | Removing a confirmation that prevents harm |
| 6 | **Cognitive load** | Minimal thinking, memory, searching | Extra "helpful" options competing for attention |
| 7 | **Consistency** | Same pattern for the same problem | A local "improvement" that forks the pattern |
| 8 | **Performance** | Fast perceived response; no jank | Heavy decorative effect |
| 9 | **Efficiency** | Fewer steps/taps for experts | Collapsing steps in ways that hurt clarity |
| 10 | **Visual polish** | Beauty, refinement | Everything above |

**Hard rule:** visual polish never overrides usability, accessibility, safety, correctness, or data truthfulness. If polish and a higher priority conflict, the higher priority wins — *by default, without needing a meeting*. See §10 (anti-patterns) and §11 (agent rules: never silently trade).

## 5. Core Principles

Twenty-one categories. Each rule is written to be checkable in review. "Enforced" = a mechanism already guards it (guardrail/test/component API); "Reviewed" = humans/agents must check it in feature audits.

### 5.1 User First

- **U1 — The screen serves the user's goal, not the data model.** WHAT: a screen's structure follows the user's mental model of the task (e.g. "my medicines today"), not internal entities (endpoints, stores, wizard steps). WHY: users think in tasks. RECOGNIZE: a user can say what the screen is *for* in one sentence. AVOID: screens titled or grouped after API resources; empty sections rendered "because the backend returns them". Reviewed.
- **U2 — No internal architecture leaks.** Users never see store names, API fields, IDs, cache states, dev concepts. (Phase-4 logging audit enforces the invisible half of this — `__DEV__`-gated logs; dev-login and dev tooling are `__DEV__`-gated.) AVOID: errors naming HTTP/routes; labels like "draft v2". Reviewed; errors are a lint target in audits.
- **U3 — Persian-first in every decision.** Copy, digits, dates, layout direction, reading order (§5.12). An English internal term reaching the UI is a bug. Enforced by review; helper `toPersianDigits` is the convention.
- **U4 — Respect the user's attention.** One screen does one job; interruptions (Sheet/Dialog/Toast) require justification (§5.10). RECOGNIZE: nothing on the screen is ignorable *and* competing for attention at once.

### 5.2 Cognitive Load

- **CL1 — Recognition over recall.** WHAT: options and context are visible or one tap away; the user never must remember information from a previous screen (selections are shown back on review steps, chosen person is visible where it matters, chosen date is echoed). RECOGNIZE: task completable with screen(s) in front of eyes only. AVOID: "as you selected earlier" without showing it. Reviewed.
- **CL2 — Progressive disclosure.** WHAT: default view = the common case; advanced/rare options are one deliberate step deeper (disclosure, secondary screen, or Sheet). RECOGNIZE: the 80% path shows ≤ the information it needs. AVOID: mega-forms; equally-weighted 10-option screens.
- **CL3 — Fewer, meaningful choices.** WHAT: every choice presented must be one the user benefits from making; otherwise use a sensible default (§5.3 CL-D) and hide the knob. AVOID: unnecessary terminology (§5.18), settings nobody asked for, redundant confirmations.
- **CL4 — Scannable importance.** WHAT: key facts (next dose, missed count, unread) are findable in ≤ 2 seconds: hierarchy via `AppText` variants, `metric` role for big health numbers, grouping, alignment — not via more color (§5.14). Reviewed.
- **CL5 — No overload.** WHAT: a view never demands more than ~5±2 simultaneous decisions. If it does, split by task stage (the wizard pattern: pattern → details → review). Reviewed.

### 5.3 Low Friction

- **F1 — Fewer meaningful steps wins — conditionally.** WHAT: if the same outcome is achievable with fewer steps *without reducing safety, clarity, or control*, prefer the simpler flow. WHY: effort is cost. BUT never blindly minimize taps: extra steps that improve safety (confirming a dose), understanding (review step before submit), or control (choosing the person) are *meaningful* and stay. RECOGNIZE: each step can justify itself in one sentence ("this prevents X" / "this clarifies Y"). Reviewed per feature audit.
- **F2 — Minimum typing.** WHAT: catalogs over free text (Select screens with `SearchField`), pickers over keyboards for structured values (time → `TimePickerClock`, date → Jalali `CalendarPickerModal`, unit → picker), numeric keyboards for numbers, `CodeInput` for OTP. AVOID: making users type what the system can offer or compute.
- **F3 — Preserve entered information.** WHAT: navigation back/forward, validation errors, and failed submits never clear user input; destructive loss requires explicit user intent. WHY: re-entry is the most frustrating failure. RECOGNIZE: back from any step keeps the draft (the reminder draft store pattern). Reviewed (add as test when flows are audited).
- **F4 — Sensible defaults & safe smart preselection.** WHAT: preselect the most probable safe option (today's date, the active person, a previously chosen value) when being wrong is cheap or visible before commit. Never preselect anything consequential without an visible, changeable default (§5.19 — no silent clinical defaults).
- **F5 — Remember appropriate choices.** WHAT: harmless preferences persist (theme mode, haptics — settings store pattern); one-time entries that recur (unit choice) may prefill. Personal data is never reused beyond its context (§5.20).
- **F6 — Confirmations only where consequences are destructive or hard to reverse.** WHAT: `Alert` confirmation exists to prevent real harm (delete treatment item, discard draft) — not to say "are you sure?" after trivial taps. AVOID: confirm-on-everything; missing confirm on true destruction (§5.10).
- **F7 — Frequent tasks are the fastest tasks.** WHAT: the daily loop (Today: see next dose → mark done) must be the shortest path in the app: primary action reachable without excessive scrolling, one-hand operable, in the lower 2/3 of the screen where reach expects it. Reviewed (measure in device pass).
- **F8 — No dead screens.** Every screen either completes the task or offers the next step/recovery. AVOID: informational dead-ends with only "back".

### 5.4 Information Architecture

- **IA1 — Every screen has one purpose.** WHAT: a screen exists to let the user accomplish something specific; its title states it. RECOGNIZE: can complete "What is the user supposed to accomplish here?" in one sentence. Reviewed at audit start.
- **IA2 — Group by meaning, separate by concern.** WHAT: related items sit together (proximity: section gap `spacing.xxl`, card internals `md`), unrelated items are visually separated (sections, Dividers, distinct cards). The Profile hub's grouped sections are the reference pattern.
- **IA3 — Stable, predictable placement.** WHAT: the same kind of information/action appears in the same place across features (primary CTA bottom/footer or end of content; back top-leading; settings top-trailing; search at top of lists). Once a placement convention exists, new features follow it. Reviewed.
- **IA4 — Shallow by default.** WHAT: high-value actions and information live ≤ 2 navigation levels from a tab root; deep nesting must justify itself. Prefer Sheets/detail states over new hierarchy levels when content is light.
- **IA5 — Predictable navigation graph.** WHAT: tabs are the stable top level (امروز / درمان / پشتیبانی / پروفایل); stacks own their flows; `Routes.*` constants are the single route registry (audit-verified: 81 references, 0 unresolved). No duplicate paths to the same place with different behavior.
- **IA6 — Naming matches the user's words.** WHAT: section/screen names use the users' Persian vocabulary (درمان، یادآور، پیشرفت، پیام‌ها) — consistent across entry points (tab label = screen title = deep-link destination concept). Reviewed against the terminology table (§5.18).

### 5.5 Actions & CTAs

- **A1 — One primary action per context.** WHAT: exactly one `Button variant="primary"` per view/step (per-row primaries in the Today list are the sanctioned exception — each row is its own context). Secondary = `secondary`/`outline`, tertiary = `ghost`, destructive = `destructive` (Phase-3 §8). Enforced by component usage + review.
- **A2 — Hierarchy is structural, not just chromatic.** WHAT: primary/secondary differ in fill, size, and placement — a color-blind user must still identify the primary action. RECOGNIZE: grayscale screenshot still shows the hierarchy. Reviewed.
- **A3 — Labels describe outcomes, in verbs.** WHAT: «ذخیره», «تلاش مجدد», «افزودن دارو», «شروع درمان» — never «تأیید»/«باشه» as a lazy default when a specific verb exists. AVOID: vague labels (انجام، OK), icon-only actions without `accessibilityLabel` (Phase-4 fixed 21; keep it that way — `IconButton` requires a label).
- **A4 — Destructive is visually and interactively distinct.** WHAT: `destructive` variant + confirmation `Alert` for real destruction; never destructive-looking for benign actions (dark patterns forbidden).
- **A5 — Disabled controls explain themselves.** WHAT: a disabled primary action is accompanied by *why* (helper text, or the missing requirement shown) when the reason is not obvious — e.g. Support actions disabled offline (Phase-3 fix: `disabled` state now real + exposed to a11y). WHY: unexplained disabled controls are dead ends.
- **A6 — Important actions are findable.** WHAT: no primary action below the fold on standard devices when it is *the* next step — use `Screen`'s `footer` slot for persistent actions (wizard pattern). Reviewed (device pass).

### 5.6 Feedback & System Status

The user must never wonder whether the app responded. Feedback is **timely** (perceived-instant for presses; ≤ 1 beat for state change), **understandable** (human Persian), **proportional** (smallest sufficient mechanism), and **non-disruptive** unless interruption is necessary.

Canonical mapping (Phase-2 §11 — reuse, do not fork):

| Situation | Mechanism | Notes |
|---|---|---|
| Touch | press feedback `motion.pressed.opacity` (0.7) on every pressable | the ONE press value |
| Short async on a control | `Button loading` | never a hand-rolled spinner in a button |
| Inline/row loading | `Spinner` | |
| Section/page loading | `LoadingState` (message) / geometry-matched skeleton | skeleton ≈ final layout (no layout jump) |
| Success (transient) | Toast `success` | e.g. «ثبت شد» |
| Error (transient, network/timeout) | Toast `error` (what + what-now, like the login network toast) | |
| Error (persistent, blocking content) | `ErrorState` with retry / `ErrorBanner` inline | not toast-only |
| Empty | `EmptyState` (icon-circle + title + message + optional CTA) | what/why/next |
| Disabled | token state + a11y `disabled` + explanation when needed | |
| Saving/submitting | button loading + disabled to prevent double-submit | |
| Offline | inline warning banner (Messages pattern) + disabled/guarded actions | `useNetInfo` |
| Partial data | render what exists; explain what is missing (§5.19) | never fake the rest |
| Background completion (sync) | visible state change when user returns; never a silent lie | offline queue |
| Long operation | progress indication proportional to wait; keep UI responsive (§5.21) | |

- **FB1 — Every meaningful action has feedback.** Reviewed: audit walks every button/tap and names its feedback. Missing feedback = finding.
- **FB2 — Loading is distinguishable from empty and from zero** (§5.19 T2 — the three-state rule). Skeleton/spinner while pending; `EmptyState` only after a definitive empty result.
- **FB3 — Feedback never blocks unnecessarily.** Toast over Alert for recoverable events; Alerts only for decisions.

### 5.7 Error Prevention & Recovery

- **E1 — Prevent before validating.** WHAT: constrain inputs structurally first (`keyboardType`, maxLength, pickers, `CodeInput` digits) so many errors cannot be typed at all; then validate inline on blur/submit with `Input`'s error state; then guard submit (disabled/loading).
- **E2 — Validation messages say what and how to fix.** WHAT: «شماره موبایل معتبر نیست.» + the field is highlighted; never just «خطا». Persian, human, specific. Reviewed.
- **E3 — Preserve input on error.** WHAT: failed submit never wipes the form (pairs with F3). Add as an explicit test in each flow audit.
- **E4 — The recovery model: what happened → what can I do → what happens next.** WHAT: every user-facing error follows the login pattern — title/message («خطای شبکه», «اتصال اینترنت خود را بررسی کنید…»), a retry affordance (`ErrorState` retryLabel default «تلاش مجدد»), and the consequence (stayed on screen, draft kept). RECOGNIZE: no dead-end error screens.
- **E5 — Distinguish user errors from system/network errors.** User errors: inline, next to the field, instructional tone. System/network: explicit that it is *our connection*, not their fault («ارتباط با سرور برقرار نشد»), with retry. Never blame the user for server faults.
- **E6 — Never expose internals.** WHAT: no stack traces, no English exception text, no endpoint names in UI (U2). Raw errors are logged (dev-gated), translated for humans. Reviewed; test-visible where errors are rendered.
- **E7 — Destructive flows allow reconsideration.** WHAT: irreversible actions are confirmed (Alert) and, where feasible, the pre-action state is recoverable (e.g. un-completing a dose is available; deleting asks first).

### 5.8 Forms & Data Entry

The form should help users complete it, not test their patience.

- **FO1 — Ordering follows the task and the Persian reading order.** WHAT: fields appear in the order a user would answer them (who → what → when), top-to-bottom; required-before-optional within reason. Reviewed.
- **FO2 — Every form field has a visible label** (`Input` label — heading-less forms forbidden); helper text explains format/constraints *before* the error appears; errors replace/complement helper in `Input`'s error slot (border.error + message).
- **FO3 — Required vs optional is communicated** (Persian convention: mark optional «اختیاری» rather than asterisking everything). Reviewed per form.
- **FO4 — Keyboards match content.** numeric pad for numbers, phone pad for phone, default for text; `autoCorrect={false}` on search/terms (SearchField pattern); RTL text input natural; digit display Persian while accepting both (§5.12).
- **FO5 — Focus & cursor behave.** WHAT: focusing a field scrolls it into view (keyboardAvoiding + scroll), the next logical field follows on submit where feasible, OTP auto-advances (`CodeInput` contract). Reviewed in device pass.
- **FO6 — Reduce typing aggressively** (pairs F2): catalogs, recents, defaults, pickers. Count free-typing fields per form; each must justify itself.
- **FO7 — Submit contract.** WHAT: submit = one primary button (footer or end of form); validates, shows field errors and/or error summary (ReminderErrorSummary pattern), keeps input (E3); button enters loading and disables double-submit; success confirms (toast or navigation with state) — never a silent success.
- **FO8 — Structured entry uses the canonical pickers.** time = `TimePickerClock`, date = Jalali `CalendarPickerModal`, number/unit = wheel/stepper/Dialog picker patterns, person = `PersonPicker`. No new picker mechanics per feature (§5.16).
- **FO9 — Long forms are staged, not endless.** Use the wizard pattern (steps with review) when a form exceeds one focused screen; each stage is saveable/returnable without loss (F3).

### 5.9 Navigation

- **N1 — The user always knows where they are.** WHAT: tab state visible; stacked screens carry a title (`Header` title or the screen's own title block); flows show progress where multi-step (wizard steps). RECOGNIZE: "Where am I?" answerable instantly (§3).
- **N2 — Back is predictable and non-destructive.** WHAT: back = up one logical level; form drafts survive back (F3); back never silently discards consequential work without confirm-or-keep semantics. Android hardware back and the on-screen back behave identically (`Screen`/`Sheet` `onRequestClose` contracts).
- **N3 — Context is preserved across navigation.** WHAT: returning from a detail keeps scroll position, selected tab, filters; entering a flow starts where the user's intent was (person preselected from context).
- **N4 — Depth is earned.** ≤ 2 levels from tab roots for high-value destinations (IA4); breadcrumbs are unnecessary at this depth if titles are correct.
- **N5 — No dead ends.** Every pushed screen offers a way forward (complete/retry/next) or a clean exit; error states include recovery (E4).
- **N6 — Tab behavior is stable.** WHAT: tabs never reorder or hide based on transient state; switching tabs preserves each tab's state (native-stack/tab defaults). Deep links (existing scheme) land on the same screens the UI paths do.
- **N7 — Route registry discipline.** Navigation changes use `Routes.*` and update `routes.ts`/types — no string literals (compiler-enforced; verified 0 unresolved refs).

### 5.10 Overlays

The canonical taxonomy (Phase-2 §7 — do not invent a new overlay architecture):

| Surface | Use for | Contract |
|---|---|---|
| `Sheet` | bottom-anchored options/pickers/people (context-adjacent) | `background.elevated`, grabber, backdrop token, explicit dismissal (backdrop/back/buttons) — **not drag-dismissable** (E2), `accessibilityViewIsModal` |
| `Dialog` | centered focused decisions/pickers | radius.lg, max 420, same dismissal contract, backdrop labeled «بستن» |
| `Alert` | true system-level confirmations (destructive/OS) | sparingly — 14 legitimate sites today; audit each |
| `Toast` | transient feedback only | success/error/info; never carries required actions or error detail that must persist |

- **O1 — Right surface for the job.** A full screen beats an overlay when content is large, scrollable, or a destination (compare entry flows). An overlay beats a screen when context must stay visible. If you can't say why it's an overlay, it's a screen.
- **O2 — No stacked overlays.** Never Sheet-on-Sheet/Dialog-on-Dialog; resolve or close before opening the next. Reviewed.
- **O3 — Overlays keep context.** An overlay supplements the screen; it never hides the information needed to use it (PersonPicker shows people, not a black box).
- **O4 — Dismissal is explicit and consistent.** Backdrop tap, Android back, and close/confirm buttons all work (canonical behavior); the grabber is decorative only. No overlay traps the user.
- **O5 — Destructive confirmations live in `Alert`.** Any flow that deletes/irreverses asks first (F6/A4); destructive button labeled by outcome («حذف درمان»), not «تأیید».
- **O6 — Specialized picker content (clock, Jalali grid, wheel, dose stepper) lives *inside* Sheet/Dialog** (E15) — content may be custom, chrome may not.
- **O7 — Raw `<Modal>` in features = bug.** Enforced by guardrails/`lint:ui` (gorhom ban; feature `<Modal` count = 0).

### 5.11 Accessibility

Accessibility is a **product-quality requirement**, not an enhancement. The experience must remain understandable when visual cues are unavailable.

- **AC1 — Touch targets ≥ 44** (`theme.accessibility.touchTarget`): canonical components enforce; small visuals extend via `hitSlop` (≥ 8). **No control shrinks for aesthetics** — ever (Phase-3/4 rule).
- **AC2 — Every interactive element has a role, label, and state.** `accessibilityRole` (button/selected rows), Persian `accessibilityLabel` describing outcome (PersonPicker: «انتخاب {name}»; the 21 labels Phase-4 added are the floor, not the ceiling), `accessibilityState` for disabled/selected. Reviewed: audit every interactive element per feature.
- **AC3 — Never color alone.** Status = icon + label + color (status pills); selection = border + surface + check + text; hierarchy = structure. Grayscale test passes.
- **AC4 — Contrast ≥ AA for text.** Use the `status.*Text` pairs for colored text (Phase-3 tokens); `text.primary` on light surfaces for body; soft-chip label pairs are pre-verified — do not improvise new pairs without checking.
- **AC5 — Screen reader order = logical order.** In this hand-mirrored RTL app, declaration order is the a11y/focus order (the tab-bar comment documents the doctrine: logical order = reading order, visual order = mirrored). Reviewed in audits.
- **AC6 — Dynamic text.** Layouts tolerate larger Persian text: headings wrap, `numberOfLines` only on single-line slots (titles), sheets/scroll content grows, `metric` values keep legibility; `minReadableFontSize` 12 respected. Reviewed in the device/text-scaling pass (still outstanding — Phase-4 §5).
- **AC7 — Overlays announce themselves.** `accessibilityViewIsModal`, labeled backdrop/close, focus into the overlay on open where testable.
- **AC8 — Status announcements are meaningful.** Loading/success/error changes must be perceivable non-visually (text changes, toasts carry text1 text2). Avoid "spinner only" states.
- **AC9 — Motion respects users.** Reduce-motion preset zeroes `pressed.scale` (existing token contract); no essential information may exist only in animation (§5.17).

### 5.12 Persian / RTL

Persian is the product's first language, not a translation target. This section preserves the Phase-2 RTL conventions verbatim; **ad-hoc RTL fixes are forbidden** — change the convention or follow it.

- **R1 — No `I18nManager.forceRTL`/`allowRTL`. Ever.** The app hand-mirrors: `row-reverse` layouts, logical leading/trailing slots in canonical components. The tab bar declares *logical* order (امروز → پروفایل) and renders visually mirrored — declaration order is also the screen-reader order. Enforced by convention + tests (profileHubRtl.test asserts no forceRTL).
- **R2 — Directional icons are audited per site, never globally mirrored.** Row-enter affordance = `ChevronLeft` (E4); the week calendar keeps carousel semantics (`ChevronRight`/`ChevronLeft` = previous/next). New directional glyphs must state which convention they follow.
- **R3 — Numerals are Persian** via the canonical digit helper (`toPersianDigits`) in user-facing numbers, counts, dates, times, badges — including inside larger strings («۹۹+»). Mixed-script lines (Persian + Latin/numbers) are checked for bidi correctness; codes/URLs/phones stay LTR-embedded without breaking the line.
- **R4 — Dates and times are Jalali & Persian.** `shared/calendar/jalaliDate.ts` is the only date engine (parity-pinned 1900–2100 by 14,279 fixtures); display uses Persian month names/digits; the week starts/reads per the existing `PersianWeekCalendar` conventions.
- **R5 — Typography is Persian-first.** The ramp's generous line-heights (body 16/28, heading 20/32) are kept because Persian script needs them; do not tighten line-height or pick a Latin-first font stack (R-1 font decision, E16, must keep Vazirmatn for Persian).
- **R6 — Truncation & wrapping respect Persian.** `numberOfLines` on single-line slots only; never truncate critical clinical text (dose, medication name) — wrap or let rows grow; check mixed Persian/Latin truncation in audits.
- **R7 — Medical terminology & English fragments.** Established Persian terms win; unavoidable Latin (units like mg, brand/URLs/codes) is embedded LTR with Persian surroundings intact; no half-translated terminology (terminology table, §5.18).
- **R8 — Input behavior is Persian-native.** Accept ASCII digits, normalize internally, *display* Persian digits; phone/code fields stay LTR-logical inside RTL layout.

### 5.13 Responsive Design

The UI **adapts, it does not merely shrink.**

- **RS1 — Support small phones through large phones.** Content reflows (wrapping text, flexible rows); no fixed screen-width assumptions; Sheet/Dialog max-widths keep overlays sane on large devices. Verified at code level today; **rendered device pass remains outstanding** (Phase-4 §5) and is a standing audit item.
- **RS2 — Keyboard is a layout state.** `Screen keyboardAvoiding` + `keyboardShouldPersistTaps: "handled"` are the canonical pairing; the focused field is never obscured; the submit stays reachable or scrolls to reachability. Reviewed per form.
- **RS3 — Safe areas are owned by `Screen`.** Default edges top+left+right; `footer` sits outside the scroll; no screen pads itself with hardcoded insets (guardrail: features may not import safe-area-context).
- **RS4 — Long content never clips.** Long Persian names/titles wrap or ellipsize deliberately (49 `numberOfLines` guards exist — each must be re-justified in audits); lists scroll; nothing overlaps at any text length.
- **RS5 — Text scaling tolerance.** System font-scale increases must not break rows (AC6) — heights grow, `minReadableFontSize` holds.
- **RS6 — No hardcoded dimensions where tokens/flow exist.** Widths derive from flex/percentages unless intrinsic (icon sizes, controls). Reviewed.
- **RS7 — Orientation:** the app is portrait (`app.json`); do not build layouts that assume another orientation.

### 5.14 Visual Hierarchy

The visual system must communicate importance. "Everything important" must not look equally important.

- **VH1 — One dominant element per view.** The eye lands on what matters first (next dose row, primary CTA, headline metric). If three things scream, none is heard. Reviewed.
- **VH2 — Typography carries hierarchy first.** `AppText` variant ramp is the hierarchy (Display → heading → body → label → caption; `metric` for large health values). Emphasis = `weight` (400/500/600/700) + variant — not ad-hoc sizes/colors.
- **VH3 — Spacing creates grouping.** The Phase-3 rhythm (gutter lg → section gap xxl → card md → title↔subtitle xs–sm → icon↔text sm) is the spatial grammar; equal spacing everywhere = no hierarchy.
- **VH4 — Color = meaning, not decoration.** Restraint rule (Phase-3 §1): color only for action/meaning/state/hierarchy/data; large surfaces stay calm; tint reserved for soft containers/selected/status (icon-in-soft-circle is *the* recurring container: 36 row / 72 hero).
- **VH5 — Elevation follows z-meaning.** L0 canvas → L1 cards (xs/sm or flat+hairline) → L2 interactive/elevated → L3 overlays (shadows.lg). Borders before shadows; not every card floats.
- **VH6 — Density serves content.** Health lists favor readable rows over cramming; compact variants (`sm` controls, tight paddings) only where scanning speed matters more than comfort.
- **VH7 — Emphasis budget.** Per view: bold/metric/color emphasis is finite (rule of thumb ≤ 3 emphasis moments); beyond that, restructure instead of decorating.

### 5.15 Design System

**The Design System (`docs/ui-audit/PHASE-2-DESIGN-SYSTEM.md` + Phase-3 direction) is the source of truth for shared visual decisions.** This section binds UX work to it; the DS docs own the contracts.

- **DS1 — Prefer canonical primitives, semantic tokens, shared variants, shared patterns** — over feature-local styling. Before writing any style: does a primitive/variant/token exist? (Button/Card/Input/Chip/Sheet/Dialog/EmptyState/ErrorState/LoadingState/Spinner/SearchField/PersonPicker/Header/Screen…)
- **DS2 — No arbitrary values.** No colors/spacing/radii/typography outside tokens (guardrails enforce hex/fontSize/spacing/radius rules; exceptions only via `PHASE-2-EXCEPTIONS.md` or `ui-audit:allow`). A new value is a *token proposal* (theme first, light+dark, completeness test), never an inline literal.
- **DS3 — No duplicated components.** A feature never forks a canonical component with a tweaked copy (the TreatmentHeader/PersonPickerSheet graves are the lesson). If a canonical component almost fits, extend the canonical one (props/variants) with its contract + test, register in the barrel, update the DS doc (Phase-2 §15 governance).
- **DS4 — Recurring need ⇒ reusable solution.** When a pattern appears in a third feature (search fields and status chips both began this way), promote it to a canonical primitive/pattern instead of a third copy. Audit-driven: the feature audits collect promotion candidates.
- **DS5 — Bypassing the kit is a defect, not a style.** Hand-rolled primary CTAs, raw `ActivityIndicator`, raw `<Modal>`, feature hexes: all guardrail violations; none may be introduced by feature work.
- **DS6 — Import layering holds:** `app/ → features/ → components/{ui,layout,feedback} → theme/ + constants/` (ESLint-enforced bans).

### 5.16 Consistency

- **C1 — Same problem → same interaction pattern.** Deleting a person and deleting a treatment item confirm the same way; search looks/behaves identically (`SearchField`) everywhere; pickers pick the same way.
- **C2 — Same meaning → same visuals.** All statuses use the Chip/status vocabulary; all selected states use the Card selected language; all empty moments use EmptyState.
- **C3 — Same action → same terminology.** One Persian verb per action app-wide (terminology table, §5.18).
- **C4 — Same component → same behavior.** Props/variants may specialize a component; they may not change its fundamental contract (a Sheet closes the same way everywhere).
- **C5 — Same state → same feedback.** Loading/empty/error look and sound the same across features (§5.6 table).
- **C6 — Consistency is not a museum.** **An existing pattern that is demonstrably poor must not be preserved for its own sake:** improve the *canonical* pattern and migrate its consumers (Phase-2's own history: 6 sheets → 1; 5 search bars → SearchField). One-off local "improvements" that fork the pattern are still forbidden — fix the system, not the screen.

### 5.17 Motion

Animation communicates cause-and-effect, continuity, hierarchy, state change, confirmation. **Never animate merely because animation is possible.**

- **M1 — Existing tokens only.** Durations fast(150)/normal(250)/slow(350); press = `motion.pressed.opacity` 0.7 (+ scale 0.98 in the reduce-motion-aware token pair). No new animation infrastructure/libraries (E9: LayoutAnimation is the sanctioned mechanism for structural list updates).
- **M2 — Motion hierarchy.** Feedback (press) > state change (expand/collapse) > transition (overlay entrance). Overlays currently enter with fade — uniform presentation language (E13); do not diversify entrance styles per feature.
- **M3 — No decorative animation.** No looping/shimmer-for-flair/idle animations. Skeletons are static ghosts (E8 alphas); shimmer was explicitly not adopted.
- **M4 — Motion must be removable.** With reduced motion, all meaning survives (AC9): scale-off press still dims; expands still change content.
- **M5 — Performance is part of the motion budget.** Animate opacity/transform only; never animate layout-thrashing properties; no per-frame JS work on lists (§5.21).

### 5.18 Content & UX Writing

UI text is part of the UX, not placeholder decoration.

- **W1 — Clear, concise, human Persian.** Write like a competent, kind clinic assistant — not like a system log, not like a marketing flyer. Short sentences; one idea per message.
- **W2 — Action-oriented labels.** Buttons = outcome verbs (§5.5 A3); links say where they go; toasts say what happened («یادآور ثبت شد»).
- **W3 — Consistent terminology.** One term per concept across the app (یادآور — not هشدار/الرمن/نوتیفیکیشن mixed; درمان, پیشرفت, تیم مراقبتی…). Maintain a terminology table from the audits; new features reuse it before coining terms.
- **W4 — No unnecessary jargon.** No technical/clinical jargon where plain Persian works; unavoidable medical terms match the user's vocabulary; Latin fragments follow R7.
- **W5 — Health language is respectful and calm.** Never alarming («شکست خوردید»), never falsely reassuring («همه‌چیز عالی است!» when data says otherwise), never blaming. Missed doses are stated factually with a path forward.
- **W6 — Errors/empties are written, not generated.** Empty states answer what/why/next («تیم مراقبتی خالی است — اضافه کنید تا پیشرفتشان را ببینید»); errors follow E4. Copy is reviewed like code.
- **W7 — Onboarding/guidance is minimal and in-place.** Teach at the moment of need (helper text, empty-state guidance); no forced tours, no upfront lectures.

### 5.19 Health / Trust / Safety

YARA handles medication adherence and health signals. Truthfulness is a *feature*; this section is the hardest constraint in the document.

- **H1 — Never fabricate.** No mock/fake/placeholder data presented as real — ever, for any visual or UX reason. This is the standing rule behind R-2 (Treatment's mock sections are a *known documented blocker*, not a pattern to copy).
- **H2 — Unavailable ≠ zero.** A missing value renders as "not available" («ثبت نشده»/placeholder state), never as 0/–/empty chart implying nothing happened. Distinguishing loading from empty from zero (FB2) is *clinically* material here.
- **H3 — Loading, empty, and error are visually distinct** and use the canonical trio (§5.6) — a user must never read "still loading" as "no medications today".
- **H4 — Communicate uncertainty honestly.** Partial sync, stale data, offline-collected entries: say so when it changes interpretation («آفلاین ثبت شد؛ بعداً همگام‌سازی می‌شود»).
- **H5 — No unnecessary alarm, no false reassurance** (pairs W5): status colors follow the canonical vocabulary (taken/upcoming/missed/pending); tone stays calm and actionable.
- **H6 — User control over their health data.** Destructive health actions are confirmed; data export/consent flows (settings) never hide options behind dark patterns; sensitive info (PIN, care links) is protected in visible UI (masked where established) without breaking usability.
- **H7 — Right person, right record.** Multi-person (patient/caregiver) surfaces must show *whose* data is on screen where confusion is possible (PersonPicker/identity header patterns); logging/completing happens for the visibly-selected person.

### 5.20 Personalization

- **P1 — Personalize when it reduces effort** (active person preselected, «امروز» scoped to the selected day, recents first) — never for its own sake.
- **P2 — Personalization is visible and reversible.** The user can always see which personal context is active (selected person/day) and change it in one step.
- **P3 — No core functionality hides behind personalization.** Features exist regardless of personalization state; defaults change, capabilities do not.
- **P4 — No surprising behavior from remembered data.** Prefills come from the user's own explicit past choices within the same context; never from unrelated signals; user settings (theme/haptics/notifications — Appearance/Preferences screens) persist and apply exactly as set.

### 5.21 Performance

A technically correct screen that feels slow is a poor UX. Performance is a UX requirement.

- **T1 — Perceived-instant interaction.** Press feedback is immediate (opacity token — cheap); taps acknowledge before async work resolves; optimistic update + rollback where the data layer already does it (Today completion pattern).
- **T2 — Never block the UI.** No synchronous heavy work on interaction; expensive work is async/cached (query hooks); lists are virtualized (`FlatList` + `keyExtractor` — all lists comply today).
- **T3 — Loading states make waits honest** (skeletons geometry-matched so content doesn't jump); long operations stay responsive and cancellable where feasible.
- **T4 — No expensive decoration.** Cheap shadows only (token ramp, lowest tier), opacity/transform animations only, no blur/gradient/glass ornaments (none exist; none may be added for looks).
- **T5 — Images/resources are sized deliberately** (expo-image usage, icon size scale); no full-res assets in rows.
- **T6 — Graceful network.** Offline: clear state + queue/retry semantics (offline queue exists); timeouts produce the standard network error treatment (E5); the app never freezes waiting for the network.

## 6. "Don't Make Users Think" — Operational Rules

A slogan is not a standard. During a feature audit, answer every question below **with evidence from the screen**; any "no"/"yes-but" is a finding with severity per §4.

1. Can the user identify the screen's purpose immediately (≤ 2 s), without exploratory tapping or reading long explanatory text?
2. Is the next action obvious — could a user point to it before touching anything?
3. Are all action labels unambiguous outcome verbs?
4. Can the user distinguish primary from secondary actions without relying on color alone?
5. Does completing the task require remembering anything from a previous screen? (must be no — CL1)
6. Does the user need to visually *search* for the primary action? (F7/A6)
7. Is any important information buried below less-important content or inside an overflow? (CL4)
8. Is the user asked to make a decision that has a correct default? (CL3/F4)
9. Is the user asked a confirmation that protects nothing? (F6)
10. Does the UI use terminology the target user may not understand? (W4/U2)
11. Does every error on this flow explain what happened, what to do, and what happens next? (E4)
12. After each meaningful action, is it clear what changed? (FB1)
13. Is the user required to understand any internal architecture to proceed? (U2 — must be no)
14. Could the task be explained to a colleague in one sentence without a demo? (IA1)

## 7. Minimum Friction — Operational Rules

Measured per task/flow during audits (count, then justify):

1. How many **meaningful** steps does the task require? List them; each step must justify itself (safety/clarity/control) or be removed (F1).
2. Which steps exist **only because of implementation structure** (wizard internals, store boundaries, historical screens)? Flag for flow redesign.
3. How many taps to the task's **moment of value** from app open? (F7 — the daily loop is the benchmark.)
4. What can be **prefilled safely** (visible, changeable defaults)? (F4)
5. What can the system **remember** (settings/last choices) to skip next time? (F5)
6. Where can **typing be replaced** by catalogs/pickers/scanning? (F2/FO6)
7. Where can **navigation be reduced** (Sheet/detail state instead of pushed screen)? (IA4)
8. Can the user **recover mid-flow without restarting** (back, edit-later, partial save)? (E7/N2)
9. Can the task be completed **one-handed** — primary action in the reachable zone? (F7)
10. Is the primary action reachable **without excessive scrolling** on a small device? (A6)
11. Does any **form field** duplicate information the system already has? (FO6)

Scoring stance: **LOW EFFORT + HIGH CLARITY + HIGH SAFETY + HIGH CONTROL.** Never optimize one at another's expense.

## 8. States Are Part of the UX

**A feature is NOT UX-complete when the happy path works.** Every feature audit evaluates the state matrix below — *where relevant to that feature's behavior* (judgment applies; a static content screen doesn't need a sync state):

| State | Requirement | Canonical mechanism |
|---|---|---|
| Initial / first-run | Purpose + guidance obvious; empty≠broken | EmptyState w/ guidance (W7) |
| Loading | Honest wait, geometry-stable | Skeleton / LoadingState / Spinner / Button loading |
| Success | Confirm without interrupting | Toast / visible state change |
| Empty | What · why · next | EmptyState (icon-circle) |
| Error (user) | Inline, specific, input preserved | Input error, error summary |
| Error (system/network) | what/what-now/next + retry | ErrorState (retryLabel) / ErrorBanner / Toast |
| Retry | One-tap recovery from the failed state | ErrorState retry |
| Disabled | State + reason when non-obvious | token + accessibilityState + helper |
| Partially complete | Progress visible, resumable | wizard steps, draft persistence |
| Completed | Clear final state, next steps | status vocabulary (taken ✓) |
| Stale / offline-synced | Age/sync status when it matters | H4 messaging |
| Offline / network | Banner + guarded actions; queue semantics | Messages pattern, offline queue |
| Permission-related | Pre-permission context, denied-state recovery | notification settings pattern (request w/ explanation; denied path to settings) |
| Validation | Before submit where possible; specific messages | E1/E2 |
| Destructive | Confirmation + labeled destructive action | Alert + destructive variant |
| Interrupted | App backgrounded/killed mid-flow: no silent loss | draft persistence (F3), queue (T6) |

Rule for audits: name the mechanism for **every relevant state**; "missing" and "non-canonical" are both findings. Features must not invent state UIs that already exist canonically.

## 9. Premium Quality Definition

**Premium is not more.** More gradients, shadows, animations, illustrations, colors, or components make YARA *worse*, not premium (they are listed in §10 as anti-patterns).

Premium is: **clarity · confidence · consistency · restraint · polish · responsiveness · speed · predictability · thoughtful defaults · excellent copy · excellent states · accessible interactions · low friction · visual hierarchy · a coherent design language · attention to edge cases.**

The expensive-feeling product is the one that never surprises you wrongly: it loads honestly, speaks human Persian, never loses your input, and looks calm doing it. Phase-3's visual language (restrained color, soft-circle iconography, disciplined elevation) is the *expression* of this; the stateful, copy, and friction disciplines above are the *substance*. Protect the product from visual overdesign: any proposal adding visual complexity must state which UX problem it solves (§11 agent rule 9) — "looks richer" is not a UX problem.

## 10. UX Anti-Patterns — Things We Must Not Do

Each item is a finding when observed in an audit. The list is concrete, not exhaustive:

**Flow & cognition**
1. Forcing users to guess (unlabeled actions, mysterious states, guess-the-icon).
2. Hiding primary actions behind scrolling/overflow/menus without cause.
3. Vague CTA labels («تأیید» for everything, «OK», «انجام»).
4. Excessive modal usage; overlays stacked on overlays (O1/O2).
5. Unnecessary confirmation dialogs (F6) — and their inverse: destructive actions without appropriate safeguards (A4/O5).
6. Long multi-step flows without a stated reason (F1 audit).
7. Duplicate navigation paths to the same place with inconsistent behavior (IA5).
8. Losing user input (back/validation/failed submit) (F3/E3).
9. Unnecessary onboarding friction (forced tours, gated setup for optional features).
10. Unnecessary permission requests without in-context why (permission state rule §8).
11. Making frequent actions difficult to reach (F7).
12. Requiring users to remember information across screens (CL1).

**Data & trust**
13. Showing an empty state while data is still loading (FB2/H3).
14. Showing zero when data is unavailable (H2).
15. Fake/mock data presented as real (H1) — copying Treatment's mock sections anywhere new.
16. Misleading precision or certainty the data doesn't have (H4).

**Accessibility & RTL**
17. Relying only on color (status/selection/hierarchy) (AC3).
18. Tiny touch targets (< 44 without hitSlop; *any* shrink-for-aesthetics) (AC1).
19. Unexplained disabled controls (A5).
20. Technical error messages / stack traces / English internals (E6/U2).
21. Inconsistent RTL behavior (global mirroring hacks, per-site Chevron conventions violated, Latin digits in user-facing numerals) (R1–R3).

**Design system & visuals**
22. Arbitrary one-off component styling; hardcoded values where tokens exist (DS2/DS5).
23. Feature-local copies of canonical components (DS3).
24. Decorative animation (M3); excessive motion.
25. Excessive cognitive load: option-soup, mega-forms (CL2/CL5).
26. Overusing cards (everything floating; flat idiom abandoned) or badges (chip spam) — emphasis budget VH7.
27. Too many competing CTAs (A1).
28. "Premium" via decoration: gradients/glass/heavy shadows/new palettes (§9).

## 11. Rules for Future AI Agents

Any agent (or human) changing UI/UX in YARA:

1. **Read this document first.** Then the relevant Phase-2 DS doc (`PHASE-2-DESIGN-SYSTEM.md`, `PHASE-2-EXCEPTIONS.md`) and Phase-3 direction. Then **inspect the existing implementation** before proposing changes — docs may lag code; verify against source.
2. **Do not invent product behavior.** No imagined features, flows, endpoints, or data. If a behavior is unknown, it is an open question for the product owner — not a guess.
3. **Do not invent data.** H1 applies to agents doubly: no fixtures leaking into production paths, no "sample" content to make a screen look alive.
4. **No new pattern when a canonical one solves the problem.** Search the DS doc and `components/ui|feedback` first.
5. **No feature-local visual systems.** No private palettes, type scales, spacing, shadows, press values.
6. **No change solely because it "looks nicer".** Every change states: (a) the UX problem (cite the principle + evidence), (b) the expected user benefit, (c) how it will be validated.
7. **Preserve business logic** unless the task explicitly authorizes behavior changes; UI work touches presentation and interaction, not data contracts.
8. **Accessibility, RTL/Persian, responsive, states, and error recovery are first-class deliverables** of any change — part of its validation, not "later" work.
9. **Prefer reusable improvements.** The third occurrence of a pattern is a promotion candidate (DS4). If a problem reveals a DS deficiency, improve the canonical primitive (+ tests + docs + consumer migration) instead of patching one screen.
10. **Never silently trade** usability, accessibility, RTL correctness, data truthfulness, or performance for aesthetics — or for "fewer lines of code". If a trade is *unavoidable*, surface it explicitly in the task report with severity (the §4 hierarchy decides, and reviewers are told).
11. **Never weaken guardrails, tests, or exceptions registers to pass.** Guardrail violations are fixed by conforming, or by a *documented* exception proposal — never by deleting the rule (the Phase-2/4 doctrine).
12. **Validate like the phases did:** `npx tsc --noEmit` · `npx expo lint` (no new warnings) · `npm run lint:ui` (0 violations) · scoped jest, full suite before finish. No new deps without necessity + verification (Phase-4 dep sweep is the precedent: usage verified incl. dynamic imports before any install/remove).
13. **Report honestly** (§43 doctrine of the phase specs): what was checked, what was found, what was fixed, what remains, what *cannot* be validated in the environment (device-only behaviors) — never inflate greenness.

## 12. Feature UX Review Checklist

Reusable per-screen/per-flow checklist for the feature-by-feature audits. Score each item ✅ / ⚠️ / ❌ with evidence; ❌/⚠️ items become findings with severity from §4.

### Purpose
- Is the screen's purpose immediately clear? Is the user's goal clear?

### Navigation
- Does the user know where they are? Is back behavior predictable (and non-destructive)?

### Actions
- Is the primary action obvious (and one)? Are secondary actions clearly secondary? Are action labels unambiguous outcome verbs? Do disabled controls explain themselves?

### Cognitive Load
- Is anything unnecessary? Confusing? Does the user need to remember something from elsewhere? Is any decision/confirmation unnecessary?

### Friction
- Are there unnecessary steps? Is typing minimized? Are sensible defaults/preselections used and visible? Could the flow be shorter *without* losing safety/clarity/control?

### States
- Loading? Empty? Error (user/system)? Retry? Success? Disabled? Partial/offline/permission/destructive/interrupted where relevant? Each canonical, each distinct?

### Accessibility
- Touch targets ≥44/hitSlop? Roles + Persian labels + states on everything interactive? Contrast (AA / *Text pairs)? Screen-reader semantics & order? Focus/overlay behavior? Dynamic text tolerance? Never color alone?

### RTL / Persian
- Natural hand-mirrored RTL? Correct directional-icon convention? Persian digits/dates/times (Jalali engine)? Persian typography (line-heights)? Mixed-script content handled? No forceRTL hacks?

### Responsive
- Small screens? Large screens? Keyboard behavior? Long Persian content (wrap/ellipsis deliberate)? Text scaling? Safe areas via Screen?

### Design System
- Canonical components only? Semantic tokens only? No hardcoded values? No duplicate/forked patterns? Layering intact?

### Performance
- Immediate press feedback? No unnecessary blocking? Honest loading (no layout jump)? Lists virtualized? No expensive decoration?

### Trust / Health
- Truthful data (no mock-as-real)? Unavailable ≠ zero? Loading ≠ empty? Uncertainty communicated? Calm, non-alarming, non-false-reassuring copy? Right-person clarity?

### Overall
- Does this feel calm? Confident? Premium without being overdesigned? Can the user complete the task without unnecessary thought? **Would you recommend your mother use this screen for her medication?**

### 12.1 Definition of Done (derive per change)

A UI/UX change is *done* when: purpose statement exists → checklist above passes for all relevant states → validation suite green (agent rule 12) → no new lint:ui violations/exceptions-without-register → copy reviewed (W1–W7) → a11y items verified → honest report written (what/why/evidence/validation/remaining risk).

## 13. Definition of Good UX for YARA

> **Good UX in YARA means:** the user understands what is happening, knows what they can do, completes their goal with minimal unnecessary effort, receives clear feedback, can recover from errors, and never needs to understand the application's internal complexity — in fluent Persian, on their phone, trusting that what they see about their health is true.

> **Premium quality is achieved through clarity, consistency, responsiveness, restraint, trust, and thoughtful details — not decoration.** If a screen feels calm, fast, honest, obvious, and kind, it is good UX — regardless of how many effects it lacks. If it stuns but confuses, it is bad UX.

## 14. Change Governance

These principles are **stable, intentional, versionable, and reviewed** — they change by decision, not by drift.

- **Ownership & versioning.** This document is versioned (SemVer: principle additions/changes = minor+; clarifications = patch). Every change appends a dated entry to the changelog below. Feature work **never edits principles casually**; a feature that needs a principle change opens that as a separate, reviewed change.
- **Conflict protocol.** When feature work appears to conflict with a principle: (1) identify the conflict explicitly (principle + evidence); (2) explain why the feature needs it; (3) determine whether the feature is a genuine *exception* → document it in the exceptions register (the E1–E18 pattern: what/where/why/enforcement); or (4) determine whether the principle is *incomplete* → propose the canonical amendment; (5) update the canonical principle **intentionally, with rationale** — never silently, never just to make an implementation easier. **Do not weaken a principle for convenience.**
- **Precedence.** Code and DS docs define *what exists*; this document defines *what is good*. Where this document and an older phase doc disagree on UX direction, this document wins (and the older doc gains a pointer in its next revision).
- **Known open items at publication (carried, not hidden):** R-1 font assets (Persian typography identity), R-2 Treatment mock data (violates H1 — sanctioned only as a documented blocker until replaced by real data), R-3 shared-reminder draft→form gap (an IA/flow incompleteness audits will score), R-4 flaky test, R-5/R-6 release config. Rendered-device verification (responsive/dynamic-text/motion) remains outstanding from Phase 3/4 and is a standing requirement of the upcoming audits' honesty sections.

### Changelog
- **1.0.0 — 2026-09-08.** Initial canonical version. Grounded in the verified Phase 1–4 architecture (Design System §1–§15, exceptions E1–E18, visual direction §1–§18, Phase-4 QA findings) and a fresh source-tree verification of components, tokens, navigation, RTL, state, and form patterns.
