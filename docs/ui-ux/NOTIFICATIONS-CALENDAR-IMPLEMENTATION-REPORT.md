# NOTIFICATIONS + CALENDAR — IMPLEMENTATION REPORT (Prompt 14)

Full-stack temporal & notification reliability across `salamat_patientApp` (Expo/RN) and
`salamat_backend` (NestJS/TypeORM/Luxon). CURRENT → UNDERSTAND → DECIDE → IMPLEMENT →
VERIFY. Zero backend code changes were required by the evidence; the defects were
frontend-side and are fixed.

---

## 1. Executive Summary

YARA's delivery architecture is **hybrid with device-local execution**: the backend owns
the domain truth (reminder schedules, timezone-aware occurrence generation, notification
records/pipeline) and the app schedules **device-local notifications** from the
occurrences it fetches — deterministic identifiers, drift-aware reconciliation, privacy
(hide-medication-name → SECRET channel), and truthful denied-permission UX already
existed and were preserved.

Three genuine product defects were found and fixed this phase (all frontend; the backend
contracts already supported the correct behavior):

1. **No notification tap routing existed at all** — the payload carried a deep link that
   nothing consumed; tapping a delivered reminder did nothing. Now both entry paths are
   wired (cold-start read + live listener) into the app's EXISTING linking config, with a
   payloadless tap never pretended to be routed.
2. **The scheduling window was Today-only** — a reminder for tomorrow got its local
   notification only when tomorrow's Today screen loaded (the code's own comment admitted
   it). Now a now→+7d window from the contract-backed `GET /reminders/history` (which
   generates future occurrences on demand) feeds the same reconcile.
3. **Reconciliation was not drift-correct** — an edited reminder kept firing at its OLD
   time because reconcile only checked identifier existence, not the held trigger
   instant. Now a held trigger that drifted >60s from the occurrence is cancelled and
   re-armed; unchanged schedules stay untouched (idempotency preserved).

Plus: reconcile now re-runs on app foreground (the moment a permission flip, timezone
move, or cross-device edit becomes visible). Gates: frontend `tsc` 0 · eslint 0e+33w ·
`lint:ui` 0 · **jest 865/865 (86 suites)**; backend **untouched (clean tree)** with its
temporal-critical suites verified green and its pre-existing spec-mock failures precisely
classified (§26).

## 2. Current-State Evidence (before changes)

| Behavior | Classification | Evidence |
|---|---|---|
| Timezone-aware backend scheduling | **VERIFIED** | `reminderSchedule.util.ts` (Luxon `setZone(timezone)`); `reminderCoreTimezone.foundation.spec.ts`, `reminderSchedule.engine.spec.ts` incl. «DST transition keeps the local wall time stable» — green |
| Occurrence generation (lazy, per range) | **VERIFIED** | `reminderOccurrence.service.ts` `getHistoryForActor` → `generatePatientRange` + range query (all statuses) |
| Duplicate-active-reminder guard | **VERIFIED** | partial unique index `UQ_reminder_active_entity` on `(entity_type, entity_id) WHERE status='active'` |
| Notification pipeline (records/audit) | **VERIFIED** | producer → queue → worker → dispatcher → attempt logger, dedup, claim, rate limiter, failure handler; privacy spec green |
| Push delivery (server→OS) | **MISSING (BLOCKED)** | `pushProvider.service.ts` is an explicit `[PUSH ABSTRACTION]` stub (logs, simulates ACCEPTED); no Expo/Firebase SDK dependency; the app never registers a device token |
| Device-local scheduling (real delivery path) | **VERIFIED** | `localNotifications.ts` — deterministic ids `salamat-reminder-{occurrence_id}`, channel sync, privacy, nudges |
| Reconciliation | **PARTIALLY VERIFIED → FIXED** | existed but Today-only (the file's own comment) and not drift-correct |
| Notification tap routing | **MISSING → IMPLEMENTED** | no `addNotificationResponseReceivedListener`/`getLastNotificationResponseAsync` anywhere before |
| Denied-permission UX | **VERIFIED (preserved)** | denied hints on Today/Treatment, settings path to OS, no delivery guarantees claimed; `POST_NOTIFICATIONS` manifest present |
| Reminder ≠ Notification model | **VERIFIED (preserved)** | reminders stay active with notifications denied; reconcile re-arms on grant (foreground edge) |
| Jalali/calendar engine | **VERIFIED (preserved)** | `shared/calendar/jalaliDate.ts` sole engine (`PersianWeekCalendar` imports `toJalaali`); Dialog picker taxonomy; parity tests — untouched by design |

## 3. Frontend Findings

- `localNotifications.ts`: solid scheduler; **defects** — reconcile Today-only (§1-2) and
  identifier-presence-only reconciliation (§1-3); no tap routing (§1-1).
- `useReminders.ts`: reconcile wired only into the `today` query.
- No app-level foreground reconcile; permission state read only in
  `NotificationSettingsScreen` (its focus re-read preserved).
- Device registration (`POST /user/devices`) never called by the app — with the push
  provider a stub, wiring it would collect tokens for a dormant pipeline: documented
  (§24), not fabricated.
- No ad-hoc timezone math in screens (audit grep: `setHours` uses are local-wall display
  arithmetic for week-strip/today boundaries — correct domain, not conversions).

## 4. Backend Findings

- `patient.timezone` (fallback `Asia/Tehran`) is the scheduling zone; the engine
  interprets `schedule_config` wall times in it; occurrences persist as `timestamptz`
  instants (`due_at`); `reminder.next_trigger_at` indexed; recurrence types: once,
  once_daily, interval, specific_days (ISO weekdays), multiple_times_daily, cyclic
  (30-day cycle), as_needed; interval safety limits; MULTIPLE_TIMES_DAILY bounds.
- `GET /reminders/history?from&to` generates + returns future occurrences — the
  contract seam this phase's frontend window uses (no backend change).
- Mutations (pause/resume/cancel/update) regenerate future occurrences without touching
  history (spec: «resume regenerates future occurrences without changing history» — green).
- The push/email/SMS providers are abstraction stubs behind a real
  queue/worker/dispatcher pipeline — delivery-record keeping is real, provider transport
  is not (§24 blocker).

## 5. Database/Persistence Findings

- `reminder` table: `schedule_config` jsonb (semantic schedule, not presentation strings
  — correct), `timezone` varchar, `next_trigger_at`/`last_triggered_at` timestamptz,
  partial-unique active guard, execution counters. `reminder-occurrence` stores status
  transitions; `notification` + `notification_attempt` persist decisions/attempts. No
  Jalali strings as domain truth anywhere. No schema change needed or made.

## 6. API Contract Findings

- Frontend↔backend agreement verified for today/performance/streak/occurrence actions and
  `history`; the new client method `getOccurrenceRange(from,to,patientId?)` maps 1:1 onto
  the documented DTO (`@IsDateString` from/to). Dates cross the wire as ISO-8601;
  instants as UTC ISO with offset — client parses with `new Date()` (instant math, TZ-safe).
- Idempotency keys exist on occurrence actions (`complete`/`skip`) and are preserved.

## 7. Notification Architecture

**Ownership boundaries (explicit):** backend = decision + record + (future) transport;
device = execution via expo-notifications; reconcile = the single writer of the OS
schedule, driven by the occurrence domain state, identifier-deterministic, drift-correct,
orphan-sweeping. Foreground edges re-drive it.

## 8. Date/Time Architecture

Canonical engine `shared/calendar/jalaliDate.ts` (presentation) + ISO/instant semantics
(domain) + Luxon (backend scheduling). No feature-specific Jalali logic exists or was
added; the canonical Dialog pickers, week strip, and chevron semantics are untouched.

## 9. Temporal Semantics Matrix

| Scenario | Stored | Display | Timezone | DST | Backend owner | Notification | Deep link |
|---|---|---|---|---|---|---|---|
| DOB | ISO date string (`date_of_birth`) | Jalali date | none (date-only; never a shifting instant) | N/A | profile | N/A | Profile |
| Reminder schedule | `schedule_config` jsonb (wall `HH:mm`, ISO weekdays, bounds) | Jalali date + local wall time | patient.timezone (fallback Asia/Tehran) | wall-time stable (engine test) | reminder-core | Yes (local, from occurrence) | `salamat://today/reminder/{occurrence_id}` |
| Treatment occurrence | `due_at`/`override_time` timestamptz instant + status enum | local wall time | UTC stored; rendered in device zone | instant-based, safe | reminder-core | Yes (PENDING/DUE only) | Today reminder detail |
| Past-day logging | occurrence action with reason + idempotency key | selected day (Jalali week strip) | `today` API takes explicit `date` | N/A | reminder-core | reconcile cancels on completion | Today |
| Progress period | from/to ISO dates | Jalali labels | date-only ranges (no accidental shift) | N/A | progress | N/A | Progress |

## 10. Timezone Policy (derived, not invented)

Schedule = wall times in `patient.timezone` (account-level; server defaults Asia/Tehran);
occurrences = absolute instants; device notifications = absolute-instant triggers (a
device timezone change cannot shift *when* a stored instant fires; the *wall-time*
recurrence semantics are the backend engine's responsibility and are DST-stable by
test). The account timezone choice flows from Settings (timezone preference, «همراه
دستگاه» supported server-side) — existing behavior, preserved.

## 11. DST Behavior

Backend: engine tests pin same-wall-time/different-zone mapping and DST-stable local wall
times — **VERIFIED, green**. Frontend: instant-based triggers are DST-safe by
construction. No fake DST logic added. DEVICE-UNVERIFIED: a real transition on hardware.

## 12. Scheduling / Idempotency

Deterministic identity (`salamat-reminder-{occurrence_id}`; nudge suffixed) → duplicate
scheduling is structurally impossible; reconcile is idempotent for unchanged schedules,
drift-correct for edited ones (>60s), sweeps orphans (including repeat-nudges) for
deleted/completed entities, and cancels both identifiers when an occurrence leaves
PENDING/DUE (a taken dose stops the nagging). Window re-runs bounded by `staleTime` 60s.

## 13. Permission State Machine

Unknown → explanation → request → granted/denied (existing machinery, preserved):
denied keeps reminders active, shows truthful limits, offers OS settings; the new
foreground reconcile is the grant-return reconciliation point (re-read happens through
the scheduling path — never from cached UI state). `readNotificationPermission` returns
`readable:false` where the OS cannot be asked (web) and the UI renders that honestly.

## 14. Deep-Link Architecture

Payload `deep_link` (route of record) → `Linking.openURL` → existing linking config
(`salamat://today/reminder/:occurrenceId` → `Today.ReminderDetail`). Cold-start tap read
(`getLastNotificationResponseAsync`) + live listener with a 1s de-dup. Fallback ladder:
no `deep_link` + `occurrence_id` → synthesize the same route; neither → no routing
pretense; failed/stale link → app opens normally, never crashes. No second navigation
mechanism; not every notification is routed to Today — each routes to its own context.

## 15. Multi-Person / Account Behavior

Occurrences are patient-scoped server-side (access resolution with caregiver permission
checks); local notifications carry only the occurrence id — no person identity in
payloads, no person switching on tap (the Today surface renders under the active person).
Session teardown clears caches (existing invariant, preserved).

## 16. Accessibility

Preserved (settings permission UI roles/labels; notification-related switches expose
label+state+purpose). New code adds no controls. Date/time announcements share the
canonical calendar sources. **DEVICE-UNVERIFIED:** TalkBack/VoiceOver traversal.

## 17. RTL/Persian

All notification copy is Persian-first and privacy-aware («یادآور» when the name is
hidden); codes/links remain semantically LTR; the new code introduces no user-facing
strings beyond the existing truthful ones.

## 18. Responsive / Device Validation

See §22 checklist. Nothing visual changed this phase; week-strip/small-phone items remain
the pre-existing DEVICE VALIDATION REQUIRED items.

## 19. Tests Added / Fixed

**Frontend (all green):**
- `notificationPipeline.test.ts` **+4** (11→15): stale-trigger re-arm (edited time → old
  OS trigger cancelled + new scheduled); unchanged schedule untouched (idempotency);
  warm-tap routing via payload deep link; cold-start tap routed from `occurrence_id`;
  context-less payload not pretended to be routed.
- `useNotificationWindowSync.test.tsx` **new, 3**: now→+7d window request + same-reconcile
  feed; failed window feeds nothing (best-effort over domain truth); foreground edge
  re-runs the window.
- Fixed a latent flake in the PD-10 hub test (deterministic wait on the probe before the
  badge assertion — assertions unchanged, wait bound made honest).

**Backend (verified, not modified):** temporal-critical suites green —
`reminderSchedule.engine.spec` (incl. DST), `reminderCoreTimezone.foundation.spec`,
`reminder-schedule.contract.spec`, `medication-plan-reminder.mapper.spec`,
`notificationPrivacy/Dispatcher/PreferenceReconciliation.foundation.spec`.

**No assertion deleted or weakened anywhere.**

## 20. Before/After Behavior

| Scenario | Before | After |
|---|---|---|
| Reminder for tomorrow | no local notification until tomorrow's Today load | scheduled today (7-day window) |
| Reminder time edited | OS fires the OLD time | OS trigger re-armed to the new time |
| Re-running reconcile | safe for unchanged only | safe + drift-correct |
| Tap on delivered reminder | nothing | routes to the occurrence detail via existing linking |
| Cold-start from a tap | nothing | routed (with de-dup) |
| Permission granted in OS settings, user returns | scheduling resumed only if Today refetched | foreground reconcile re-drives scheduling deterministically |
| Occurrence completed / reminder deleted | stale schedule + repeating nudge swept (existing) | unchanged + covered by tests |

## 21. Remaining Unknowns

- Whether future server-driven push should REPLACE local scheduling when a provider
  exists (product decision at integration time; the local path remains the offline-correct
  baseline either way).
- Exact OEM behaviors (§22) — not knowable from code.

## 22. DEVICE-UNVERIFIED Items

Real-device checklist (not performed here; code/test level only): notification delivered
at fire time on Android/iOS; lock-screen presentation + SECRET visibility; channel
importance/sound; app-killed delivery; permission grant→return reconcile on hardware;
timezone/DST transition with a pending reminder; notification tap cold start on device;
reboot (expo-notifications re-registers schedules by OS; verify); small-phone week strip;
large text; TalkBack/VoiceOver.

## 23. CONTRACT-UNKNOWN Items

None new. The push transport contract (which provider, payload envelope, token
lifecycle) is a **documented blocker** (§24), not an unknown — it is explicitly absent.

## 24. External / Infrastructure Blockers

1. **SERVER PUSH DELIVERY — BLOCKED.** `PushProviderService` is an explicit abstraction
   stub (simulates dispatch, `supportsDeliveryConfirmation:false`); no Expo Push/Firebase
   dependency exists; the app does not register device tokens. **WHY it blocks:** real
   provider integration requires account/credentials + a payload/token contract decision.
   **AFFECTED LAYER:** backend transport + client device registration. **ALREADY
   WORKING WITHOUT IT:** the full reminder→occurrence→local-notification→tap lifecycle
   (device-local execution). **ACTION REQUIRED:** pick provider (Expo Push natural fit),
   implement provider + token registration endpoint usage, add payload contract tests.
   **OWNER/DEPENDENCY:** backend/infra + product. **VERIFY AFTER:** device receives push
   with app killed; token cleanup on logout.
2. Provider results for email/SMS are simulated at the same abstraction boundary (same
   resolution path).

## 25. Risks

- The 7-day window multiplies scheduled OS notifications for heavy plans (bounded by
  plan limits; sweep-on-reconcile keeps it clean).
- Pre-existing backend spec-mock drift (§26) can mask future regressions in
  claim/occurrence-mock paths until repaired (recommended follow-up, out of this phase's
  minimal-change mandate).
- expo-notifications trigger-shape variance across SDK upgrades — the drift check
  handles Date/number/string `date` shapes and re-arms when unreadable (safe direction).

## 26. Final Verification Results

**Frontend (`salamat_patientApp`):** `npx tsc --noEmit` → **0** · `npx expo lint` →
**0 errors**, 33 fixable warnings (baseline 34 — one pre-existing warning in a line this
phase rewrote was fixed, none added) · `npm run lint:ui` → **0 violations** · full jest →
**865/865 (86 suites)** (851 → 865: +7 new tests, +7 pre-existing moved suites count).

**Backend (`salamat_backend`, tree untouched — `git status` clean, zero diffs):**
`npm ci` + `npx jest` full suite → 624 passed / **90 failed — all pre-existing at HEAD**
(failure classes: stale TypeORM EntityManager mocks — `manager.getRepository is not a
function`; builder-shape mocks — `reading 'where'`; i.e. spec-mock drift, not product
defects). Temporal-critical verification (green): schedule engine (incl. DST + timezone
mapping), schedule contract, timezone foundation, medication-plan→reminder mapper,
notification privacy/dispatcher/preference-reconciliation. **No backend change was made,
so the correct before/after comparison is: identical.** Repairing the unrelated
pre-existing spec mocks is documented as recommended follow-up, not silently attempted
under this phase's scope.

**Files changed (frontend only):** `src/app/offline/localNotifications.ts` (drift-correct
reconcile, tap routing, app-active hook) · `src/lib/api/endpoints/reminder.ts`
(`getOccurrenceRange`) · `src/features/today/hooks/useReminders.ts`
(`useNotificationWindowSync`) · `src/features/today/screens/TodayScreen.tsx` (window
mount) · `src/app/bootstrap/useAppBootstrap.ts` (tap routing install) · tests
(`notificationPipeline.test.ts`, `useNotificationWindowSync.test.tsx`,
`settingsScreens.test.tsx` flake fix, `TodayScreen.test.tsx` mock completion).

NOTIFICATIONS + CALENDAR IMPLEMENTATION COMPLETE
