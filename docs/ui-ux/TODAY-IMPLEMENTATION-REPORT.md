# TODAY / HOME (F04) + Education Gateway — پیاده‌سازی و گزارش راستی‌آزمایی

**Phase 7 · Prompt 7 · Date: 2026-09-08 · Status: IMPLEMENTATION COMPLETE (device-a11y and two product decisions pending, see §5/§10)**

---

## 1. Executive Summary

Today (F04) was refined to its production contract: truthful completion states (optimistic → confirmed / queued-syncing / visibly-failed with retry), a separate skip action on its verified endpoint, read-only past-day rows pending PD-05, a four-state truthful streak, three disambiguated empty states, offline-queue visibility driven only by real queue state, canonical time-editing via `ReminderTimePickerModal` inside a canonical Sheet, and classified Persian failure feedback with in-place recovery on every entry path (measurement / activity / symptom / messages mark-read).

The Education Gateway was wired into Today as one section below actions (only on today), reusing the canonical Content feature end-to-end — genuine backend personalization (`reason_code` + `fallback_used`), honest fallback label when personalization is absent, section disappears when Content has nothing, and Content failure never blocks Today.

All gates green: `tsc --noEmit` 0 errors · `expo lint` 0 errors / 34 warnings (baseline 100w) · `lint:ui` 0 violations / 361 files · `jest` **727/727 across 66 suites** (Phase-6 baseline 690 + 37 new Today tests = 727 exact).

No backend behavior was invented. Where a contract or product rule was missing it is marked **BACKEND CONTRACT REQUIRED** / **PRODUCT DECISION REQUIRED** and the UI takes the safest truthful path (§5, §11).

## 2. Scope

**In scope, delivered**

- `TodayScreen` + `TodayHeader` + `PersianWeekCalendar` + `ReminderTimelineItem` + occurrence detail/editing + completed group
- Streak, loading, error, empty (×3), offline-sync states
- Entry screens: Measurement, Activity, Symptom (+ Messages offline mark-read feedback)
- Navigation from Today into measurement/activity/symptom/messages/calendar/education detail
- Today state layer (`useReminders`), API surface, offline queue integration
- Education Gateway into existing Content (ForYou/Article/Journeys/Saved) — **reused, not rebuilt**
- Tests for all the above

**Out of scope (unchanged by mandate)**

- Information architecture, the daily loop, canonical DS primitives, Article/saved/navigation internals
- Optimistic completion, idempotency keys, offline queue semantics (preserved as invariants — made visible, never weakened)

## 3. Current-State Findings (verified before fixing)

| Gap | Severity | Verified? | Resolution |
|---|---|---|---|
| UX-008 silent optimistic rollback | P1 | ✅ confirmed in old `useReminders` consumer | Failure now surfaces: rollback → classified Persian banner + «تلاش دوباره» (§7.A) |
| UX-009 past-day rows enabled no-ops | P1 | ✅ confirmed | Rows render read-only (no dead affordance) pending PD-05 (§7.C) |
| UX-015 streak fabricated 0 | P1 | ✅ confirmed old header showed 0 while loading/unavailable | 4 distinct states; real 0 renders «۰», unavailable renders «اطلاعات در دسترس نیست» (§7.D) |
| UX-013/026 raw Alert/free-text editing | P2 | ✅ confirmed old detail screen | Canonical Sheet + `ReminderTimePickerModal` + validated note field (§7.G) |
| UX-027 empty-state conflation | P2 | ✅ confirmed (single «کاری ندارید» for 3 different truths) | E1/E2/E3 separated (§7.E) |
| UX-029 queue invisibility | P2 | ✅ confirmed | Row pills + banners from real queue state only (§7.F) |
| UX-018 silent entry feedback | P1 | ✅ confirmed (`console.log` in catch, silent `goBack`) | Classified banner + retry + value preservation on all 3 entry screens (§7.I) |

## 4. Data / API Contract Map (verified against repo, not invented)

| Concern | Contract | Evidence |
|---|---|---|
| Today list | `reminderApi.getToday(date?)` → occurrences with `id, status(pending/completed/skipped), due_at, override_time, note, override_dose, …` | `src/features/treatment/api.ts` |
| Complete | `reminderApi.completeOccurrence(id, reason?, idempotencyKey)` — idempotency key = uuid v4, persisted with the queue op | verified in hook + api |
| Skip | **separate endpoint** `reminderApi.skipOccurrence(id, reason?, idempotencyKey)` — skip ≠ complete | verified; **reversibility: BACKEND CONTRACT REQUIRED** (documented, no undo UI shipped) |
| Edit | `reminderApi.updateOccurrence(id, {note, override_dose, override_time})` — note supported ≤150 used, symptom free-note ≤2000 lives on the symptom endpoint | verified; note cap 150 is our conservative contract reading |
| Streak | `useStreakQuery` → `{current_count, …}` or error/empty | `src/features/treatment/hooks` |
| Offline queue | `addOperation({occurrenceId, action, payload, idempotencyKey})` + `processQueue()`; retryCount on ops | `src/lib/offline` |
| Recommendations | `useContentQueries` → backend `reason_code` + `fallback_used` + meta counts | `src/features/content` |
| Entry logging | `useLogMeasurement({occurrenceId, patientId, record})`, `useLogActivity({…record {activity_plan_id, patient_id, value, unit}})`, symptom `{plan_id, patient_id, note, items}` | respective feature APIs |

## 5. Product Decisions

| ID | Decision | Status |
|---|---|---|
| PD-05 (past-day logging) | **PARTIALLY RESOLVED.** Rows render read-only (truthful, no fake affordance). A grace window allowing late logging is **PRODUCT DECISION REQUIRED** — the screen is structured so enabling it is a policy constant + handler re-attach, no rework. | ⚠️ |
| Skip semantics | Separate endpoint verified; used with reason. Reversibility of a skip is **BACKEND CONTRACT REQUIRED** — therefore no undo/restore affordance was invented. | ⚠️ |
| Personalization genuineness | **RESOLVED — genuine.** Backend returns `reason_code` + `fallback_used`; when `fallback_used=true` the UI shows the honest «مطالب آموزشی», never «پیشنهاد برای شما». | ✅ |
| Article image source | **RESOLVED.** Canonical `ContentCard` image; when absent → graceful neutral fallback with a11y label (already canonical Content behavior, reused). | ✅ |
| Occurrence note | **RESOLVED — supported** by `updateOccurrence`; capped at 150 with live Persian counter on the detail screen. | ✅ |
| Streak refresh semantics | Refresh only via canonical query invalidation on focus; no invented "streak rules". | ✅ |

## 6. State Matrix

**Occurrence row (per state, exactly one visual truth):**

| State | Visual | User can |
|---|---|---|
| pending (today/future) | canonical row + actions | انجام شد / رد کردن / جزئیات |
| pending (past, PD-05 unresolved) | read-only row, actions hidden | view details only |
| optimistically completed | row flips instantly, sync pill «در انتظار همگام‌سازی» | see truth of local-first write |
| completed (server-confirmed) | completed styling, moves to completed group | — |
| skipped | skipped styling + reason | — |
| queued-syncing | pill «در انتظار همگام‌سازی» | nothing (queue owns it) |
| failed sync (queue retried ≥1) | pill «همگام‌سازی نشد» + screen-level banner | press banner → `processQueue()` |
| action error (online) | ErrorBanner «ثبت «انجام شد/رد کردن» ناموفق بود…» + «تلاش دوباره» | retry (re-mutate same idempotency semantics) |

**Screen-level:** loading (skeleton) · error (canonical retry) · E1 nothing scheduled («برنامه‌ای برای امروز ندارید») · E2 all done («همهٔ کارهای امروز انجام شد» + Persian-digit count, restrained) · E3 load-failure never renders as empty · offline banner · failed-sync banner.

**Streak:** loading (skeleton) · ready positive (Persian digits) · ready real-zero («۰», never hidden) · unavailable («اطلاعات در دسترس نیست»).

**Education section:** loading · available-personalized («پیشنهاد برای شما» only when `reason_code` real) · available-generic («مطالب آموزشی») · no-content (section absent) · error (one-line retry; Today fully usable).

## 7. Implementation per Workstream

- **A — Completion trust:** states limited to pending/completed/skipped/queued-syncing/failed — all truthfully derivable. Optimistic update + idempotency key preserved untouched in `useReminders`; only failure *surfacing* added via optional `onActionError` (backward-compatible, existing consumers unaffected). No blocking spinners; duplicate-prevention untouched.
- **B — Skip separate:** distinct mutation + endpoint; distinct row treatment. No skip==complete assumption anywhere.
- **C — Past-day (PD-05):** read-only rows (handlers detached, actions hidden) — no invented grace policy; late-logging BLOCKED until product decides (§5).
- **D — Streak:** `useStreakState` mapping query → loading/ready/unavailable; real 0 renders «۰»; canonical unavailable idiom; refresh via canonical invalidation only.
- **E — Empties:** three distinct states with distinct copy (E1/E2/E3); load-failure never masquerades as "no plan".
- **F — Queue visibility:** `syncStateFor(id)` derives pills purely from real queue ops (retryCount>0 → «همگام‌سازی نشد», else «در انتظار همگام‌سازی»); rows the queue knows nothing about show nothing (least-noise). Banners press → real `processQueue()`.
- **G — Editing:** canonical Sheet + `ReminderTimePickerModal` (visible/onConfirm/onCancel; seeded from `override_time ?? due_at`); save payload `{note, override_dose, override_time}` with proper ISO; note Input ≤150 + Persian counter; inline validation; canonical pending; values preserved on failure; no close-before-success.
- **H — Education Gateway:** see §8 (mandatory section).
- **I — Entry feedback:** all three entry screens + messages mark-read: pending on button, success → return, failure → `entryLogError(e)` classified Persian banner + «تلاش دوباره» (re-submits with values intact) + dismiss; never raw `err.message`, never console-only, never silent `goBack`. Persian-digit input normalized (`toLatinDigits` before `Number`, strict `/^\d+(\.\d+)?$/`), invalid input → inline «مقدار وارد شده معتبر نیست. فقط رقم وارد کنید.»
- **J — Week strip:** jalali engine untouched; Persian digits on month-year/day numbers; per-day a11y labels «انتخاب روز …» + selected state; verified no stale selection on day change (today tests).
- **K — Responsive:** canonical DS layout components only (no fixed widths introduced); explicit narrow-device pass **UNVERIFIED — DEVICE REQUIRED**.
- **L — A11y sweep:** roles/labels on all tappable rows, day cells, icon buttons, banners, pills; Persian-readable labels. Screen-reader/Switch Control on device **UNVERIFIED — DEVICE REQUIRED**.
- **M — DS sweep:** local colors replaced with theme tokens (incl. `rgba` → `action.primarySoft`); typography/icons via canonical `AppText`/`AppIcon`; zero hardcoded hex in changed files.
- **N — Perf:** Education section runs its own React-Query key — independent of the Today reminders data path; section-level skeleton so Content latency never blocks occurrence rendering. No measured FPS/TTI numbers — **UNVERIFIED — DEVICE REQUIRED** (measurement-first mandate respected: nothing optimized blind).
- **O — State machine:** documented above (§6) *before* coding; implementation matches it 1:1.

## 8. Education Gateway Details (mandatory)

- **Placement:** below actionable occurrences (and completed group), above bottom nav; only on today (never on past/future day views); never above urgent items (no urgent-item concept exists in Today — verified — so ordering rule holds trivially).
- **Data:** canonical `useContentQueries` recommendations — the **real backend personalization mechanism** (`reason_code`, `fallback_used`, meta counts). No client-side pseudo-personalization.
- **Honesty rule:** «پیشنهاد برای شما» renders **only** when a genuine `reason_code` is present; when `fallback_used=true` the header is the honest «مطالب آموزشی».
- **No content → section disappears** (not an empty shell). **Error → one-line retry row; Today remains fully usable** (Content failure never blocks Today — the section catches its own query state).
- **Reuse:** cards are the canonical `ContentCard` (image + graceful fallback + a11y label + RTL-safe); CTA navigates the canonical Article route (`ContentNavigation`) — no second blog, no duplicated Article/saved stack, no ad-like styling.
- **States:** loading (section skeleton) / available-personalized / available-generic / unavailable / error / no-content — all implemented and tested.

## 9. Tests

**New suites (37 tests, all green):**

| Suite | # | Covers |
|---|---|---|
| `useReminders.test.tsx` | 6 | idempotency-key persist, rollback+`onActionError` (NetworkError), offline queue op, skip separate endpoint, skip failure surfaced, offline skip queued |
| `TodayScreen.test.tsx` | 19 | loading/error/empties, streak ×4 (incl. real ۰), trust states ×3, past-day read-only controls, queue pills ×4, education ×2, offline banner, Persian-digit counts |
| `ReminderOccurrenceDetailScreen.test.tsx` | 7 | picker seeding, save contract (ISO `override_time`), failed-save banner/preservation/no-raw/retry, ۱۵۰-counter, pending spinner |
| `EntryScreens.test.tsx` | 5 | normalized Persian-digit submit + success goBack, classified failure banner + retry + value preservation (measurement & activity), local validation gate |

Existing suites untouched and green — nothing deleted or weakened; `todayTimePolicy.test.tsx` (4) still passes unchanged.

**Targeted:** `npx jest src/features/today` → **41/41, 5 suites.**
**Full gates:** `tsc --noEmit` **0** · `expo lint` **0 errors / 34 warnings** (baseline 100w) · `lint:ui` **0 violations / 361 files** · `npx jest` **727/727, 66/66 suites** (690 baseline + 37 new = 727 exact).

Known limit (honest): `TodayScreen.test.tsx` mocks `TodayContentSection`, so "Content failure must not block Today" is verified at the section's own level (its query state is self-contained), not as an integration test through TodayScreen.

## 10. Device VERIFIED / UNVERIFIED

| Item | Status |
|---|---|
| Logic, rendering trees, a11y props, state coverage | ✅ VERIFIED via jest/RTL + tsc (jest 727/727) |
| Screen reader (TalkBack/VoiceOver) focus order & gestures | ⚠️ UNVERIFIED — DEVICE REQUIRED |
| TimePicker modal ergonomics on real handset | ⚠️ UNVERIFIED — DEVICE REQUIRED |
| Small-width / large-font layouts | ⚠️ UNVERIFIED — DEVICE REQUIRED |
| Real queue retry over flaky network, timing | ⚠️ UNVERIFIED — DEVICE REQUIRED |
| Perf (FPS/TTI with real content payloads) | ⚠️ UNVERIFIED — DEVICE REQUIRED |

## 11. Risks

- **P1 — PD-05 grace window undecided:** past-day logging stays BLOCKED (read-only). Safe default; product call pending.
- **P2 — Skip reversibility unknown (BACKEND CONTRACT REQUIRED):** no undo shipped; if backend later confirms irreversibility, consider a confirm step on skip.
- **P2 — note cap 150:** conservative contract reading; if backend allows more, raise cap + counter in one constant.
- **P3 — ErrorBanner copy for 5xx vs offline:** classifier now distinguishes SalamatError status from no-response network class; raw-axios-with-response falls to generic (acceptable, rare post-interceptor).
- **UNKNOWN — streak backend rules:** UI displays the number truthfully; no client-side streak logic invented.
- **UNKNOWN — device a11y/perf** (§10).

## 12. Files Changed

**Feature code:** `src/features/today/hooks/useReminders.ts` · `src/features/today/components/TodayHeader.tsx` · `src/features/today/components/ReminderTimelineItem.tsx` · `src/features/today/components/PersianWeekCalendar.tsx` · `src/features/today/screens/TodayScreen.tsx` · `src/features/today/screens/ReminderOccurrenceDetailScreen.tsx` · `src/features/today/screens/MeasurementEntryScreen.tsx` · `src/features/today/screens/ActivityEntryScreen.tsx` · `src/features/today/screens/SymptomEntryScreen.tsx` · `src/features/today/screens/MessagesScreen.tsx` (offline Toast)
**Shared (small, non-forking):** `src/components/feedback/ErrorBanner.tsx` (+actionLabel/onAction) · `src/features/treatment/utils/planSubmitErrors.ts` (+`entryLogError`)
**Tests (new):** the 4 suites in §9.

## 13. Final UX Checklist vs Definition of Done

| DoD item | Status |
|---|---|
| Every actionable element does something real | ✅ (past-day rows are honestly inert, not fake-enabled) |
| Every write: pending → success \| visible failure + recovery | ✅ incl. offline queue paths |
| No fabricated data (streak/queue/recommendations/completion) | ✅ |
| Persian-first, RTL-correct, Persian digits in user-facing counts | ✅ |
| Canonical DS only; no new libraries; one theme/typography/icon system | ✅ |
| Optimistic completion / idempotency / queue semantics preserved | ✅ untouched, now visible |
| Education = gateway only, genuine personalization labels | ✅ |
| Content failure never blocks Today | ✅ (section-level; see §9 note) |
| No raw errors, no Alert-forms, no silent rollbacks | ✅ swept + tested |
| Gates: tsc / eslint / lint:ui / jest full+targeted | ✅ 0 / 0e-34w / 0 / 727·727 & 41·41 |
| Report (this document, 13 sections) | ✅ |
| Device a11y/perf verification | ⚠️ UNVERIFIED — DEVICE REQUIRED |

TODAY IMPLEMENTATION COMPLETE

---

## Today — header band + swipe week strip (2026-10-29)

Scope: Today home only. Every reminder, completion, offline-queue, streak and content-feed behaviour is unchanged; the work is the header's surface and content, the week strip's interaction, and the addition of the shared floating add action.

### What changed

1. **Header is now the secondary wave band** (`WaveHeader tone="secondary"`, `theme.colors.header.secondary`). The band runs behind the status bar (`Screen topInsetColor`) and flows into the page with one shallow wave.
2. **Header content, right → left:** calendar · flame + streak count · envelope. The flame's number sits immediately beside the flame (the unit word «روز» was removed so the pair reads as one token). `CircleUser` is gone from this header — the account shortcut belongs to the tab bar. The messages glyph changed from `MessageCircle` to `Mail`.
3. **Streak truth rule, tightened:** the streak is drawn only for a real positive server value. Zero, loading and unavailable render **nothing** — not `۰`, not a caption, not a spinner. (This is stricter than the previous "show unavailable honestly" contract; the product asked for silence over noise, and a hidden metric cannot mislead.)
4. **Week strip:** the two arrow buttons are removed. `SwipePager` (components/motion) pages the strip by dragging — half-travel with resistance, commit on distance (48px) or velocity (500px/s), vertical scrolling always wins, reduced motion settles instantly. Preceding/following weeks stay reachable for screen readers via `accessibilityActions` (`increment`/`decrement`). Day cells are now flex columns with `radius.lg`, and the strip ends with a single hairline that separates today's frame from the reminder list.
5. **Floating add action:** the shared `FloatingAddButton` (labelled capsule, brand fill) opens the shared `TreatmentAddSheet` and lands on the real Treatment creation screens through the tab — the same destinations Treatment uses, so there is one creation system with two entry points. Scroll content carries matching bottom clearance.

### Verification

`tsc --noEmit` 0 · `eslint` 0/0 on changed files (5 pre-existing `set-state-in-effect` errors elsewhere) · `lint:ui` unchanged (1 pre-existing, other screen) · full jest **160/160 suites, 1414/1414 tests**, including the rewritten `TodayScreen.test.tsx` (29) and the new `PersianWeekCalendar.test.tsx` (5). Not executed: real-device visual/RTL/ScreenReader pass.

---

## Today — fix pass: header, streaks and the week strip (2026-10-29)

1. **Header is flat, not waved.** `WaveHeader` gained a `variant`: Treatment keeps the drawn wave, Today uses `"flat"` — a straight bottom edge with `radius.xl` bottom corners, the way an iOS title bar closes. Same gradient band, same tokens, no second design language.
2. **The header title is «امروز»**, centred on the SCREEN. It is drawn in an absolutely-positioned overlay rather than as a flex middle child, because the two edge groups have different widths and a flex-centred title drifted off-centre.
3. **The flame is always there.** Right (reading first): calendar, then flame with its count immediately beside it. The count is still only the real server value — at zero, loading or unavailable the flame stays and the number is simply absent (the accessibility label says «امتیاز پیوستگی» with no number). Envelope on the far left; the account shortcut stays gone.
4. **The month caption is fixed.** It now lives outside `SwipePager`, so dragging the strip can never carry the date with it.
5. **The week change is visible.** `SwipePager` renders three pages — previous, current, next — side by side and slides the track, so the incoming week arrives under the finger instead of the data swapping behind a snapped-back card. Commit and settle are one motion: the host swaps the data at release and the strip springs back to rest, which reads as the new page sliding into place. Reduced motion collapses the settle to 0.
6. **Days run left → right** (Saturday leftmost) by explicit `direction: "ltr"` on the row, so the device's global RTL flag cannot mirror it.

Locks: `PersianWeekCalendar.test.tsx` (8 — caption outside the strip, LTR row, three weeks after layout, no arrows, accessibility paging, day selection) and `TodayScreen.test.tsx` (30 — title, flame-without-number at 0/loading/unavailable, add sheet).

---

## Today — picker rebuild, flare header, wordmark (2026-10-29, pass 3)

### Geometry: the flat band now flares outward

`WaveHeader` gained `corners: "flare" | "rounded"` for the flat variant. Today uses **flare**: the bottom corners are cut *outward* into the page (two page-coloured quadratic bites in the SVG) instead of the previous inward `borderBottomRadius`, which produced the rounded "card" corner the review rejected. Treatment keeps the drawn wave.

### The header shows the YARA wordmark

`WaveHeader` accepts `titleNode` + `titleLabel`. Today passes `YaraWordmark` (so the header reads «یارا») while `titleLabel="امروز"` keeps the accessible name. **Correction from the previous pass:** the wordmark belongs to the Today HEADER, not the bottom bar — the tab bar was reverted to icon + «امروز» for every destination, and `MainTabConfig.wordmark` was removed.

### Day picker (rebuilt)

The hand-rolled gesture pager is gone — it could be cancelled by a few pixels of vertical drift and then silently did nothing, which is the "swipe doesn't change the week" defect. `PersianWeekCalendar` is now a **native `FlatList` with `pagingEnabled`** over three pages (previous / current / next week):

- The platform owns the drag, the snap and the momentum — the swipe commits.
- At rest the list sits on the middle page; when the day changes the pages recompute and the list recentres with `animated: false`, so the pixels at the centre are exactly the ones just dragged in (no jump, no flash).
- `onMomentumScrollEnd` maps the settled page to ±7 days; a drag that snaps back is ignored (locked by test).
- **Two arrows are back** (left/right of the day row) for people who prefer a target to a gesture; they page the same ±7 days.
- Screen readers keep `increment`/`decrement`.
- **The picker is its own surface**: `background.surface` card with a `border.secondary` hairline and `radius.lg`, inset from the page — it no longer blends into the body.
- **The caption is dynamic and louder**: the full selected date («۵ آبان ۱۴۰۵») in `headingSm`/bold, rewritten on every pick.
- «رفتن به امروز» stays below the strip, under the days.

`components/motion/SwipePager` was deleted: with the native pager in place it had no consumer, and dead motion infrastructure is exactly what the guardrails exist to prevent.

### Body transition on day change

`components/motion/DirectionalReveal` (new): the day's content enters from the side the reader came from — 12pt travel + fade, `decelerate`, `normal` duration, instant under reduced motion. `TodayScreen` keeps a `revealDirection` ("next" | "prev") derived by comparing the newly selected day with the previous one, and keys the wrapper by the day so each change animates exactly once.

### Add sheet: question line and Cancel row removed

`TreatmentAddSheet` is now four option rows and nothing else; `Sheet` no longer renders a grabber when the sheet has no title (the empty header strip it left behind is gone). Dismissal still has its real paths: backdrop tap, Android back, drag down — and the header close button on any titled sheet.

### Verification

`tsc --noEmit` 0 · `eslint --quiet` 0 errors on changed files (the 8 `Sheet.tsx` and 5 `*RecipientScreen` diagnostics are pre-existing at `d8f56cd`) · `lint:ui` unchanged (1 pre-existing, other screen) · **jest 162/162 suites, 1435/1435 tests** — including 12 picker tests (dynamic caption, both arrows, native-paging commit, snap-back ignored, accessibility actions, footer order) and the Today suite at 30. Not executed here: a real-device pass of the pager feel and the flares at multiple widths.
