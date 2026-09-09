# CONNECTION NETWORK — IMPLEMENTATION REPORT (Prompt 11)

Universal Connection Network for YARA. Discovery-first: every claim is grounded in the
source tree (`src/features/connection/**`, `src/lib/api/endpoints/connection.ts`,
`src/app/AppNavigator.tsx`, `src/features/pro/**`). Source code wins over docs.

---

## 1. Executive Summary

**What existed.** A complete, working, *generic* Connection System from Phase 2 v3
("Phase 2 v3 Generic Connection System"), built against Backend OpenAPI v1.1.0: 8 screens
in the `Root.CareNetwork` stack, 11 endpoints, generic types for six connection types
(`caregiver` is the only one enabled in V1 — `V1_ENABLED_CONNECTION_TYPES`), QR + manual
code transports, an identity/access confirmation screen, connection management with
permission editing and revocation. It had **zero tests** and carried several
truthfulness/dead-end defects.

**What changed (this phase — all uncommitted, on top of phases 5–10 work):**

1. **Truthfulness (P0).** The accept-time access review is now *read-only* and truthful:
   the accept endpoint (`POST /connection-requests/{id}/accept`) takes no body, so the
   acceptor can never trim accesses — the previous editable checkboxes were a silent lie
   (their state was never sent). The fake «کد کپی شد» toast was removed (no clipboard
   capability exists in this build; sharing uses the real OS share sheet). Every mutation
   failure path now renders the classified Persian copy (`connectionErrorToMessage`) —
   no raw `err.message` anywhere. A dead `"GONE"` error case (never a real
   `ApiErrorCode`) was removed; expiry surfaces via `NOT_FOUND` whose copy already says
   «نامعتبر یا منقضی شده».
2. **No dead ends (P0 — TS-CARE-STATE-001/UX-048, TS-CARE-NAV-001/UX-049 closed).** The
   scanner now implements the full permission path: pre-permission explanation
   («برای اسکن کد اتصال، YARA به دوربین نیاز دارد.» → «اجازه دسترسی» / «ورود با کد»), a
   denied state with «تلاش دوباره» / «ورود با کد» / «رفتن به تنظیمات», one permission
   request per mount (no effect-loop re-prompting), and a failed QR lookup offers
   «اسکن دوباره» + the code crossover.
3. **Real progress, no fake percentages.** The creator's code screen polls
   `GET /connection-requests/{id}` (5 s while pending, **stops when settled**) and renders
   the actual request lifecycle: pending («در انتظار پاسخ طرف مقابل»), accepted (calm
   «اتصال انجام شد» — the code display is withdrawn because it is spent), rejected/revoked
   (honest status + way back), expired (countdown + «بازسازی کد»).
4. **The accept side is now generic for the patient.** A patient can enter a code received
   from a caregiver *or doctor/pharmacy* (`Home` → «ورود با کد») — fully contract-backed
   (`lookup` + `acceptRequest` are role-generic; `RequesterIdentity.account_type` includes
   `doctor`/`pharmacy`). Role-neutral entry copy; the confirmation screen names the
   counterpart and relationship from the lookup response.
5. **`ConnectionVisual`** — the mandated replaceable-visual architecture: a per-type
   registry (all six contract types), a state system, an `override` asset seam, and the
   single source of Persian state labels. No animation dependency; correctness never
   depends on it.

**Final status: COMPLETE** for everything the real contracts support. Major limitations
(no counterpart names in lists, no link/deep-link transport, no in-app/SMS/email
invitation delivery, no invitation limits, no data-import payload) are contract
absences — documented in §17/§18, never faked.

## 2. Current Architecture

- **Stack:** `Root.CareNetwork` → `CareNetworkStackNavigator` (8 screens, `headerShown:false`,
  canonical `Header` inside each screen). Mounted in the RootNavigator in both the
  authed and main phases. Entry points: Account details («شبکه مراقبت» row), Support
  (add connection / enter code — offline-guarded), Onboarding (`ConnectOptionalScreen`).
- **Screens:** `CareNetworkHomeScreen` (list) · `ConnectionPermissionsScreen` (creator
  picks accesses → `createRequest`) · `ConnectionCodeScreen` (code + QR + countdown +
  **live request status**) · `EnterConnectionCodeScreen` (manual code) ·
  `ScanConnectionQRScreen` (camera) · `ConnectionConfirmationScreen` (identity + access
  review → accept/reject) · `ConnectionDetailScreen` (status/dates/access/revoke) ·
  `EditConnectionPermissionsScreen` (PATCH accesses).
- **API:** `connectionApi` — `createRequest`, `getRequest`, `lookup({code|qr_ref})`,
  `regenerateRequest`, `revokeRequest` (DELETE), `acceptRequest`, `rejectRequest`,
  `list({type,status,page,limit})`, `get`, `updatePermissions` (PATCH), `revoke` (DELETE).
- **Hooks:** `useCreateConnectionRequest`, `useConnectionRequest(±poll)`,
  `useConnectionRequestLookup`, `useRegenerateConnectionRequest`,
  `useRevokeConnectionRequest`, `useAcceptConnection`, `useRejectConnection`,
  `useConnections`, `useConnection`, `useUpdateConnectionPermissions`,
  `useRevokeConnection`, `useConnectionCountdown`.
- **Types:** `ConnectionType` = caregiver|doctor|pharmacy|family_member|clinic|treatment_team
  (shared with backend OpenAPI v1.1.0); `ConnectionStatus` = active|revoked;
  `ConnectionRequestStatus` = pending|accepted|rejected|expired|revoked;
  `ConnectionPermission` = VIEW_/EDIT_ × {ROUTINES, MEDICATIONS, SYMPTOMS, ACTIVITIES,
  MEASUREMENTS, REMINDERS} + VIEW_PRESCRIPTIONS (frontend MUST NOT invent — enforced by
  the constant's doc).
- **Camera:** `expo-camera` (`CameraView` + `useCameraPermissions`), payload parser accepts
  plain `qr_ref` or `{"ref": "…"}`. **QR rendering:** `react-native-qrcode-svg`.
- **Deep links:** the app's linking config carries exactly one route
  (`today/reminder/:occurrenceId`). **No connection deep link exists** — there is no link
  format in the contract to map.
- **Notifications:** in-app notification list is a generic endpoint
  (`notificationApi.listNotifications`) with no connection-specific type or deep-link
  mapping in the contract; local scheduled notifications are reminder-only.
- **Error handling:** `SalamatError` codes are the single switch axis;
  `connectionErrorToMessage` (shared classifier) + the code-path tables
  (`translateLookupError` ×2, wording preserved from Phase 2 — the audit calls them
  exemplary) + `isConnectivityError` → the canonical connectivity line.

## 3. Relationship Capability Matrix

| Relationship | Initiator in this app | Current | Backend Ready | UI Ready | Missing | Decision |
|---|---|---|---|---|---|---|
| Patient → Caregiver (invite) | patient (creates request, shares code/QR) | **VERIFIED** — create+share+regenerate+revoke | Yes | Yes | — | BUILD NOW (shipped, now with live status) |
| Caregiver → Patient (accept) | caregiver (enter code / scan QR → review → accept/reject) | **VERIFIED** | Yes | Yes | — | BUILD NOW (shipped) |
| Patient accepting Doctor request | patient (enter code / scan) | **VERIFIED contract path; UI reachable this phase** (Home → «ورود با کد»; confirmation names the doctor) | Yes (generic `lookup`/`accept`; `account_type: doctor` in DTO) | Yes (accept side) | doctor-side request creation lives in a non-patient app | BUILD NOW (accept side); creation surface = separate product |
| Patient accepting Pharmacy request | patient | Same as Doctor | Yes (same generic path; `account_type: pharmacy`) | Yes | pharmacy-side creation is external | BUILD NOW (accept side) |
| Doctor ↔ Patient (doctor-initiated), Pharmacy ↔ Patient (pharmacy-initiated) | — | NOT PRESENT in this app (no doctor/pharmacy client in repo) | Types exist in enum | n/a | the counterpart apps | OUT OF SCOPE for the patient app; architecture ready |
| family_member / clinic / treatment_team | — | Enum exists; `V1_ENABLED_CONNECTION_TYPES = ["caregiver"]` | Enum only | Intentionally not exposed | product rollout | BUILD LATER — one constants entry + one visual entry to add a type |

**Contract gap (documented, not faked):** `Connection` and `ConnectionListResponse` carry
**no counterpart display name** — the list and detail show relationship type + access +
status only. Showing a human name would require a backend field.
**BACKEND CONTRACT REQUIRED** (§18).

## 4. Connection Method Matrix

| Method | Current UI | Backend | Deep Link | Notification | Status |
|---|---|---|---|---|---|
| QR | ScanConnectionQRScreen → `lookup({qr_ref})`; creator shows QR (`react-native-qrcode-svg`) | `qr_ref` opaque base64url, returned only at creation/regeneration | None in contract | None | **VERIFIED** |
| Code | EnterConnectionCodeScreen → `lookup({code})`; creator shows 6-digit code | 6-digit plain code, only at creation; 10-minute TTL (`CONNECTION_CODE_TTL_SECONDS`) | None | None | **VERIFIED** |
| Link | None | **No link format exists in any DTO/endpoint** | linking config has no connection route | — | NOT PRESENT → **BACKEND CONTRACT REQUIRED** (do not invent URL shapes) |
| In-app invitation | None | No connection notification type / no "incoming requests" list endpoint (only `GET /connections`, not requests) | — | generic list only | NOT PRESENT → **BACKEND CONTRACT REQUIRED** |
| SMS | None (no provider) | None | — | — | NOT PRESENT — **PRODUCT DECISION REQUIRED** for a provider; the OS share sheet is the only real hand-off today |
| Email | None (no provider) | None | — | — | same as SMS |

The **share sheet** (`Share.share` with the real code) is the one shipped delivery
transport — it is OS-provided and truthful (the user sees exactly what happens).

## 5. Backend Contract Verification

For every supported flow — endpoint / request / response / state / authorization /
semantics / source of truth:

- **Create request** `POST /connection-requests` — body
  `{connection_type, target_type:"patient", requested_permissions}` →
  `ConnectionRequestResponse` (`id, connection_type, target_type, requested_permissions,
  code, qr_ref, expires_at, status:"pending", created_at`). UI: Permissions screen →
  replace → Code screen. Truth: `code`/`qr_ref` are plain **only here**.
- **Poll status** `GET /connection-requests/{id}` → same DTO. UI (new): 5 s interval while
  `pending`, stops on any terminal status. (No push contract exists for "your request was
  accepted" — polling the documented GET is the only truthful live surface.)
- **Lookup** `GET /connection-requests/lookup?code=X|qr_ref=Y` →
  `{connection_request:{id,connection_type,target_type,requested_permissions,expires_at,status},
  requester_identity:{display_name,avatar_url?,account_type}}`. Errors observed by the UI
  tables: `NOT_FOUND` (invalid/expired), `FORBIDDEN`, `RATE_LIMITED`; connectivity handled
  separately. (The old code also matched `"GONE"` — not a member of `ApiErrorCode`; dead
  case removed this phase.)
- **Accept** `POST /connection-requests/{id}/accept` → `Connection`. **No body** — hence
  the read-only access review (§1). Creates the connection with the *requested*
  permissions; states move pending→accepted; a connection appears with status `active`.
- **Reject** `POST /connection-requests/{id}/reject` → `{message}`; pending→rejected.
- **Regenerate** `POST /connection-requests/{id}/regenerate` → new DTO (new code/qr_ref/
  expires_at).
- **Revoke request** `DELETE /connection-requests/{id}` → `{message}`; pending→revoked.
- **List** `GET /connections` → paginated `ConnectionListResponse`
  (`items[{id, requester_person_id, acceptor_account_id, acceptor_person_id,
  target_person_id, connection_type, permissions, status, created_at, revoked_at}]`).
- **Detail / PATCH permissions / DELETE** `GET|PATCH /connections/{id}(/permissions)` /
  `DELETE /connections/{id}` — edit + revoke of an established connection.

Authorization is enforced server-side per role; the UI never assumes a role beyond what
the responses show (`accountStore.role` gates the create-vs-enter CTAs).

## 6. Data Preview / Review Architecture

**Contract reality first:** `acceptRequest` returns a `Connection` — **no health-data
payload exists anywhere in the connection contract**. Nothing can be silently imported
today because nothing is transferred at connection time; access is scope-based
(`VIEW_/EDIT_*` permissions) and is reviewed *before* acceptance on
`ConnectionConfirmationScreen` — which is the contract's real "review what this grants"
surface and is now explicitly read-only + consequential-copy.

**The canonical pattern for when a data contract arrives** (pharmacy → medication, etc.),
locked in this phase's architecture so wiring is additive:

```
Incoming data (contract-defined payload)
→ Review screen/section (canonical: ConnectionVisual + source identity + items
   rendered from the REAL payload fields only + destination line +
   «بعد از تأیید، اطلاعات در بخش مربوطه ثبت می‌شود.»)
→ Explicit «تأیید و افزودن» (context-specific label, never generic "Continue")
→ persist via the real endpoint → calm success → navigate to the REAL destination
```

Rules enforced in code today: no preview is rendered without real data (no mock items, no
placeholder medication fields — Rule 7/10 of the prompt); the only labels shipped are the
ones whose operations exist («تأیید اتصال», «پذیرش…», «رد کردن»). A medication-import
preview **without a payload contract would be fabricated UI and was therefore NOT built**
(§17, §18).

## 7. Loading / Progress Architecture

- **Truthful progress = the request lifecycle.** The code screen's progress is the polled
  server status (pending → accepted/rejected/expired/revoked) with live countdown —
  real state, never a decorative percentage.
- **Determinism:** single operations (lookup, create, accept, reject, regenerate, revoke)
  are indeterminate → canonical `Button loading` (spinner replaces label, disabled),
  `LoadingState` for page loads. No fabricated 0→100.
- **Visual architecture:** `ConnectionVisual {type, state}` — replaceable per-scenario
  assets via the `override` prop or the one-file registry; states share
  `connectionStateLabel` (single source of the Persian words). No animation library, no
  decorative motion; correctness is independent of the visual.
- **Status polling hygiene:** interval only while `status === "pending"` (or not yet
  fetched); stops forever on terminal states (no wasted requests).

## 8. Subscription / Pro

- The entitlement system is `useProStore` with `status:"not_configured"` **by design** —
  there is no subscription backend to query (documented in the store itself: no table, no
  endpoint, no payment provider).
- Therefore **invitation limits are not implementable truthfully**: no limit numbers, no
  entitlement names, no second billing system. **PRODUCT DECISION REQUIRED** (limits +
  Pro definition). The UI contains no upsell and no limit hints — nothing to fake.
- When a real entitlement lands, the seam is documented in `proStore` (billingApi →
  setEntitlement); connection-limit UX can then read the canonical entitlement like
  everything else.

## 9. Security / Trust

- The user always knows **who** (lookup `requester_identity.display_name`),
  **what relationship** (`CONNECTION_TYPE_LABELS[connection_type]`), **what access**
  (read-only requested-permission review with consequence copy: «با تأیید، دقیقاً این
  دسترسی‌ها به X اعطا می‌شود…»), and **what happens next**.
- No auth bypass: all connection calls ride the authenticated `apiClient`; session
  teardown (`queryClient.clear()`) wipes connection caches (logout invariant preserved).
- No automatic access: connection is created only by explicit accept; access changes only
  via explicit PATCH; revocation is an explicit destructive confirm (canonical `Alert`).
- The QR payload is an opaque server-issued `qr_ref` — no health data in transport.
- Camera permission is requested only from the scanner, once, with pre-context.

## 10. UX State Matrix

Only contract-real states are rendered:

| State | Where | Persian surface | Next action |
|---|---|---|---|
| pending | Code screen (polled) | «در انتظار پاسخ طرف مقابل» + countdown | share / regenerate / cancel |
| accepted | Code screen / Confirmation | «اتصال انجام شد» + «اکنون به X متصل هستید» (confirmation) | «مشاهده ارتباط‌ها» |
| rejected | Code screen / lookup identity | «این درخواست رد شده است.» | «بازگشت به ارتباط‌ها» |
| revoked | Code screen / Detail | «این درخواست لغو شده است.» / «لغو شده» chip | back / list |
| expired | CountdownTimer + lookup `NOT_FOUND` | «منقضی شده» / «…نامعتبر است یا منقضی شده» | «بازسازی کد» / retry |
| loading | all async surfaces | button spinner / `LoadingState` «در حال بارگذاری...» | — |
| failure (network) | everywhere | «اتصال به سرور برقرار نیست — دوباره تلاش کنید» | retry (input preserved) |
| failure (rate limit) | lookup + mutations | «تعداد تلاش‌ها زیاد است. لطفاً کمی صبر کنید.» | wait + retry |
| failure (conflict) | accept/reject | «این درخواست قبلاً پاسخ داده شده است.» | back to list |
| failure (forbidden) | lookup | «شما نمی‌توانید به این درخواست متصل شوید.» | back |
| empty | Home list | role-aware «هنوز ارتباطی ندارید» + path | create/enter |
| error-as-empty | Home list | prevented — error renders `ErrorState` + retry, never empty | retry |
| camera denied | Scanner | «دسترسی دوربین فعال نیست» + guidance | retry / «ورود با کد» / «رفتن به تنظیمات» |

## 11. Accessibility

- Read-only permission rows: `accessibilityRole="text"` with Persian labels; editor rows:
  `accessibilityRole="checkbox"` + `accessibilityState {checked, disabled}` + label.
- CodeInput in the entry screen now carries a Persian `accessibilityLabel`
  («کد اتصال، N رقم از ۶ وارد شده» / per-digit «رقم i از ۶») — an AC2 gap closed.
- Accept button: `accessibilityHint` naming the consequence; accept/reject mutually lock
  (disabled state announced).
- Status is never color-only: revoked chip = text; countdown = icon + word
  («منقضی شده»); connection states carry `connectionStateLabel` text.
- Scanner states are full-text alternatives (no reliance on the camera view).
- **DEVICE VALIDATION REQUIRED:** screen-reader traversal on device, dynamic type.

## 12. RTL / Persian

- Persian-first copy throughout; new strings test-locked verbatim. The hand-mirrored RTL
  foundation is untouched (no forceRTL). Digits/codes: `CodeDisplay`/`CodeInput` preserve
  code semantics (the input converts for display via the canonical component; the lookup
  receives the code unmodified — no normalizing that could change meaning).
- Countdown remains `MM:SS` (ASCII digits, semantically LTR time) inside a Persian label
  — pre-existing canonical behavior.

## 13. Responsive / Keyboard

- All screens remain on canonical `Screen`/`ScrollView` + DS primitives (no new layout
  systems). Scanner failure panel is height-capped (`maxHeight:220`) over the camera.
- **DEVICE VALIDATION REQUIRED:** small screens, keyboard on code entry, long names in
  Confirmation (wrapping `AppText`, `numberOfLines` only on single-line slots), large text.

## 14. Design System

- Zero new primitives; zero new dependencies. Consumed: `Screen`, `Header`, `Button`
  (primary/outline/secondary/destructive/ghost), `Card`, `AppText`, `AppIcon`,
  `CodeInput`, `ErrorBanner`, `EmptyState`, `ErrorState`, `LoadingState`, `Toast`(none
  needed), `Alert` (only for the two destructive confirms — canonical role), semantic
  tokens everywhere (the one spacing violation introduced mid-phase was caught by
  `lint:ui` and fixed to `theme.spacing.*`). `PermissionChecklist` was *extended*
  (readOnly mode) — not duplicated. `ConnectionVisual` is a feature component with a
  documented replace-contract, not a parallel system.

## 15. Tests

**Existing:** none for this feature before this phase (the whole Connection System was
untested).

**Added (36 tests, 7 suites, all green):**

- `utils/connectionErrors.test.ts` (4) — the classifier: every code → its Persian line;
  raw server text never leaks; connectivity (Network/Timeout) → canonical line; unknown →
  fallback.
- `components/ConnectionVisual.test.tsx` (3) — every contract type has a visual; all
  render; `override` replaces the placeholder (the asset seam); `connectionStateLabel`
  is the single source of state words.
- `screens/careNetworkHomeScreen.test.tsx` (6) — list renders real relationship/access/
  status (no invented names); role-aware empty; error ≠ fake-empty + retry; patient CTA
  pair (create + enter code); caregiver CTA; item → detail.
- `screens/enterConnectionCodeScreen.test.tsx` (5) — length gate before network; lookup →
  confirmation hand-off; unknown code keeps the typed input; connectivity copy; QR
  crossover; in-flight lock (busy+disabled, exactly one request).
- `screens/scanConnectionQRScreen.test.tsx` (4) — scan → lookup → confirmation; invalid QR
  → Persian + «اسکن دوباره» + code crossover; scanner's `onEnterCode` wiring; error-table
  pins.
- `screens/connectionConfirmationScreen.test.tsx` (6) — identity/relationship/access
  review (exactly the requested set, read-only, no checkboxes); consequence warning;
  accept → calm success → list; CONFLICT → classified copy, review stays usable; reject
  → back, never accept; mutual action lock.
- `screens/connectionCodeScreen.test.tsx` (7) — digits + pending state + status poll;
  real share (OS sheet with the actual code) and **no fake copy button**; accepted → calm
  success with the code withdrawn; rejected status; regenerate asks first then swaps the
  real new code; regenerate failure → classified copy; cancel → real revoke → list.

**Repaired:** n/a — nothing pre-existing to repair; **no test weakened or deleted.**

**Full gates (final):** `tsc` 0 · eslint 0 errors + baseline 34 fixable warnings ·
`lint:ui` 0 violations · **jest 826/826 (82 suites)** (790 → 826).

**Remaining:** device-level camera/deep-link/notification tests cannot run in this
environment (§16).

## 16. Device Validation

**VERIFIED (code/test level):** all flows above.

**UNVERIFIED — DEVICE VALIDATION REQUIRED:** native camera permission dialog sequencing
(pre-permission → OS dialog → denial → Settings hand-off), real QR scanning through the
camera, `Linking.openSettings()` hand-off, OS share sheet with the code text, QR display
on device, screen-reader traversal, dynamic-type layout, keyboard behavior on code entry,
share-sheet cancel path.

## 17. Remaining Product Decisions

1. **Counterpart naming** — where do list/detail names come from (backend field vs. a
   directory lookup)? Current UI shows relationship type honestly.
2. **Invitation limits / Free–Pro allowance** — numbers and entitlement semantics (§8).
3. **Link transport** — whether connection links should exist at all (URL shape, hosting,
   expiry relationship to the 10-minute request TTL).
4. **Incoming-request surface** — should patients see a "pending incoming requests"
   inbox? Requires a backend list endpoint (today only code/QR delivery exists).
5. **Data import UX** — which pharmacy/doctor data, if any, may ever be transferred, and
   the exact review/confirm semantics (§6 pattern awaits a contract).

## 18. Remaining Backend Blockers

1. **Counterpart display_name** in `Connection`/list DTO.
2. **Connection link / deep-link format** (none exists; nothing invented).
3. **In-app connection notifications** (type + deep-link target in the notification
   contract; the linking config would gain the matching route).
4. **Incoming request list** (`GET /connection-requests` for the recipient side).
5. **Data transfer payload** for pharmacy→patient / doctor→patient import (the review
   pattern is specified and awaiting a real schema).
6. (Optional cleanup) a dedicated caregiver-create endpoint — today creation is
   semantically an update+onboarding-step (documented in the Account report).

## 19. Known Limitations

- The creator learns of acceptance by polling only while the Code screen is open; with no
  push/inbox contract, leaving the screen means discovering the connection on the next
  Home visit (list query refetches on mount).
- No clipboard: sharing relies on the OS share sheet (the previous "copy" was fake and
  was removed rather than kept).
- SupportScreen's offline-guard Alerts (audit-flagged, pre-existing) were left untouched —
  outside this phase's minimal-change boundary; noted for a future pass.
- `EditConnectionPermissionsScreen` remains requester-side per Phase-2 product semantics;
  server-side authorization for PATCH could not be verified from the client repo.
- Scan-payload parser accepts plain refs and `{"ref":…}` only — any link-style QR payload
  would need the (nonexistent) link contract first.

## 20. Definition of Done

**Architecture** — one canonical connection architecture; QR/code are transports of one
model (shared lookup + confirmation); extensible via constants + visual registry. ✅
**Relationship** — supported types represented; unsupported not exposed. ✅
**QR** — pre-permission explanation, denial recovery (retry/settings/code), scan retry,
code fallback. ✅ (device behavior: DEVICE VALIDATION REQUIRED)
**Code** — valid/invalid/loading/retry + QR fallback. ✅
**Link** — no contract → documented blocker, nothing faked. ✅ (BLOCKED items listed)
**Invitations** — the one real channel (OS share) is real and truthful; no fake sends;
limits: decision documented, nothing invented. ✅
**Approval** — pending/accept/reject exactly per contract; access review read-only and
explicit. ✅
**Data Preview** — no data contract exists → nothing silently imports; the access review
gates scope; the canonical pattern is specified and locked; no fabricated preview. ✅
**Loading** — real request lifecycle as progress; indeterminate ops use canonical
spinners; no fake percentage; replaceable visual seam. ✅
**Trust** — who/why/what/consequence always visible. ✅
**UX** — no dead ends; actionable Persian errors; calm success; honest pending/empty/
unavailable. ✅
**Design System** — canonical primitives + semantic tokens only. ✅
**Accessibility** — roles/labels/states; no color-only meaning; a11y gap (code input
label) closed. ✅
**RTL** — Persian-first; mixed-script handling via canonical components. ✅
**Responsive** — canonical layout system; device items marked unverified. ✅
**Security** — no bypasses; no silent grants; auth/session invariants intact. ✅
**Testing** — 36 new tests; 826/826 green; nothing weakened. ✅
**Documentation** — this report; every gap classified. ✅
