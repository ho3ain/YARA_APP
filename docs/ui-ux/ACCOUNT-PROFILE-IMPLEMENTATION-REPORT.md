# ACCOUNT / PROFILE — IMPLEMENTATION REPORT (Prompt 10)

Scope: transformation audit + implementation of the Account/Profile surface as a Personal
Health Control Center. Discovery-first: every claim below is grounded in the source tree
(`src/lib/api/endpoints/*`, `src/features/account/*`, `src/features/settings/*`,
`src/features/connection/*`); source code wins over docs wherever they disagree.

---

## 1. Executive Summary

- The Account/Profile surface was audited end-to-end: UI → hook → service → API → DTO for
  every capability (identity, profile forms, care network/connections, consents, data
  export/erasure, app-lock/PIN, logout, notifications, appearance, health connectors).
- **Implemented this phase (P0 trust/correctness):**
  1. **Identity load-failure state (TS-ACCOUNT-STATE-001)** — the caregiver name query is the
     only identity fetch that can fail; the hub now renders skeleton →
     «بارگذاری اطلاعات حساب ناموفق بود. دوباره تلاش کنید.» + «تلاش دوباره» → recovery, and
     never falls back to the email as a fake name. A **404 is not an error**: no caregiver
     record keeps the honest «تکمیل پروفایل» surface.
  2. **Truthful logout** — the confirmation now states exactly what happens: the device
     session ends, records remain in «سلامت», re-entry requires the phone OTP code. The
     false «رمز» (password) claim was removed.
  3. **Privacy & Data first-class in Account details** — «داده‌ها و حریم خصوصی» doors reuse
     the existing Settings routes (`Settings.Consents`, `Settings.Data`); nothing was moved
     or duplicated.
- Everything else was verified, classified (capability matrix, §3), and left untouched where
  it was already correct — PersonPicker stays canonical, Health Connections stays in its
  Settings surface, no new nav model, no invented contracts.
- Gates: `tsc` 0 · eslint 0 errors + 34 baseline warnings · `lint:ui` 0 violations ·
  jest **790/790** (75 suites), including 4 new tests added this phase. No test was weakened
  or deleted.

## 2. Current Architecture

- **Feature:** `src/features/account/`
  - Screens: `ProfileHomeScreen` (tab-root hub; also pushed from `Account.Onboarding`),
    `AccountDetailsScreen`, `Create/EditPatientProfileScreen`, `Create/EditCaregiverProfileScreen`,
    `OnboardingScreen`.
  - Components: `ProfileIdentityCard`, `ProfileProgressCard`, `ProfileProCard`, `ProfileEntryRow`,
    `ProfileCardParts`, `ProfileSkeleton`.
  - Hooks: `useProfileIdentity`, `useProfileProgressSummary`, `useAccount`, `useLogout`,
    `useCompleteOnboarding`.
- **Identity sources (evidence):** display identity is store-hydrated (`auth/me` bootstrap);
  `useProfileIdentity` composes stores + `caregiverApi.me` (role caregiver) +
  `patientApi.meWithCompletion` (role patient with a self patient record). The caregiver name
  query is the **only** identity request that can fail; the patient path has no failing fetch.
- **Backend modules:** `auth.ts` (OTP request/verify, registerPatient, refresh, forgotPassword,
  me, logout), `account.ts` (me, updateOnboardingStatus), `patient.ts` (me, meWithCompletion,
  create, update), `caregiver.ts` (me, update), `connection.ts` (11 endpoints),
  `settings.ts` (preferences, notifications, consents, export/manifest, erase×3, app-lock×6,
  PIN recovery×3, health connectors×3), `notification.ts` (unread count, list, mark-as-read).
- **Contract discrepancy (documented, not fixed):** caregiver profile **creation has no
  dedicated endpoint** — `CreateCaregiverProfileScreen` performs `caregiverApi.update` +
  `updateOnboardingStatus({step:1, completed:true})`. Patient creation has a real
  `patientApi.create`. Backend labels the caregiver "create" as an update.

## 3. Capability Matrix

Classification keys: **BUILD NOW** · **BACKEND/CONTRACT REQUIRED** · **PRODUCT DECISION REQUIRED**
· **DEVICE-NATIVE DEPENDENCY** · **BUILD LATER** · **DO NOT BUILD**

| Capability | Current | Backend | Target | Classification | Evidence |
|---|---|---|---|---|---|
| Identity display (name, role, member-since, nickname-distinct) | Shipped; store-hydrated, no duplicate fetch | `auth/me`, `caregiver/me` | Same | BUILD NOW | `useProfileIdentity.ts`; hub test asserts `/auth/me` not re-requested |
| Identity failure + retry (non-404) | **Shipped this phase** (banner + «تلاش دوباره») | existing | Same | BUILD NOW | `ProfileHomeScreen` identity branch; 2 new tests |
| 404 caregiver = no record, not error | **Shipped this phase** | existing | Same | BUILD NOW | `identityLoadFailed` 404-exempt; new test |
| Profile completion meter | Server-computed `%` only; no client math | `patient/me-with-completion` | Same | BUILD NOW | `ProfileIdentityCard` (width clamped 4–100); zero ≠ missing |
| Patient profile create/edit, Jalali picker, unsaved-guard (Dialog) | Shipped | `patient/create`, `patient/update` | Same | BUILD NOW | `Create/EditPatientProfileScreen` |
| Caregiver profile create/edit | Shipped (create = update + onboarding step 1) | `caregiver/update` | Dedicated create endpoint would be cleaner | BACKEND/CONTRACT REQUIRED (cleanup, optional) | `CreateCaregiverProfileScreen.tsx:47–114` |
| Gender values | Only contract/PD-11 values | existing | Same | BUILD NOW | patient DTO enum |
| PersonPicker «اطلاعات چه کسی را می‌بینم؟» | Canonical, untouched | existing | Same | BUILD NOW (do not duplicate) | `src/features/progress/components/PersonPickerSheet.tsx`, `FlowPersonPicker.tsx` |
| Connection request / accept / reject / revoke / permissions | Shipped, truthful states only | `connection.ts` ×11 | Same | BUILD NOW | `ConnectionCodeScreen`, `ConnectionDetailScreen`, CareNetwork stack |
| Care network entry from Account details | Shipped (gated row) | existing | Same | BUILD NOW | `AccountDetailsScreen.tsx:100–171` → `Routes.Root.CareNetwork` |
| Consents management | Shipped in Settings; **new door** from Account details | `settings.consents/updateConsents` | Same | BUILD NOW | `ConsentSettingsScreen`; door test |
| Data export (CSV request + status + manifest) | Shipped, truthful status only | `exportStatus`, `requestExport(email)`, `dataManifest` | Same | BUILD NOW | `DataExportScreen` |
| Data erasure (challenge → verify → erase, phrase «حذف دائمی اطلاعات من», `audit_id`) | Shipped; labeled data-erasure, not account deletion | `eraseChallenge/Verify/Erase` → `{deleted, audit_id}` | Same | BUILD NOW | `settings.ts:172–187`; `DataExportScreen` stages |
| Account-entity deletion (full lifecycle) | Not built | **No contract** — erase erases *data* only | Needs erasure-vs-deletion policy, retention, reversibility | BACKEND/CONTRACT REQUIRED + PRODUCT DECISION REQUIRED | `settings.ts` erase returns deleted-record counts + `audit_id`; nothing deletes the account entity |
| Logout + session termination | **Shipped this phase** (truthful Alert; `authApi.logout` + `refreshTokenStorage.clear`) | `auth/logout` | Same | BUILD NOW | `AccountDetailsScreen`; details tests |
| Session list / remote sign-out of other devices | Not built | **No contract** | Same | BACKEND/CONTRACT REQUIRED | only `auth/logout` (own session) exists |
| App lock PIN (set/change/disable, failure/verified reporting) | Shipped | `appLock*` ×6 + device `pinStore` | Same | BUILD NOW | `SecuritySettingsScreen`, `src/app/state/pinStore.ts` |
| Biometric unlock | Truthfully reported unavailable; server flag endpoint exists | `PATCH biometric` | On-device biometric prompt | DEVICE-NATIVE DEPENDENCY | **no `expo-local-authentication`** in the app; `deviceState.ts:64`; UI shows `describeDeviceLimitation("biometricAvailable")` |
| PIN recovery (request/verify/reset) | Shipped | `recovery×3` | Same | BUILD NOW | `settings.ts:208–222` |
| Notification preferences | Shipped | `notificationPreferences(+update)` | Same | BUILD NOW | `NotificationSettingsScreen` |
| Appearance / theme | Shipped (single theme system) | `settings.read/patch` | Same | BUILD NOW | `AppearanceScreen`, `PreferencesScreen` |
| Health Connections | In Settings only; Account door reuses, never duplicates | `healthConnectors ×3` | Same | BUILD NOW | `HealthConnectScreen`; SettingsHub row «اتصال‌های سلامت» |
| Avatar upload | Display only (identity field) | **No upload contract** | Same | BACKEND/CONTRACT REQUIRED | endpoints inventory — no upload route |
| Email/phone change | Not built | **No contract** | Same | BACKEND/CONTRACT REQUIRED | endpoints inventory |
| Multi-account / account switching | Not built | **No contract** | Out of scope for a personal health app | DO NOT BUILD (until product asks) | endpoints inventory |
| Gamified identity/achievements on the hub | Not built | n/a | Rejected by Phase-3 language | DO NOT BUILD | Phase-3 calm/premium constraints |

## 4. Information Architecture (Before → After)

**Before:** My Profile tab = identity card + generic rows; account facts and Settings mixed;
privacy/data reachable only by knowing Settings hides them; logout copy claimed a «رمز» that
does not exist; identity failure had no surface (silent skeleton / fake fallback risk).

**After (target IA used as *classification*, nothing invented):**
- **Identity** — hub identity card (name/role/member-since, completion meter, truthful
  failure + retry, «تکمیل پروفایل» for a genuinely missing record).
- **People & Connections** — Account details «شبکه مراقبت» row → existing CareNetwork stack;
  PersonPicker untouched as the canonical «اطلاعات چه کسی را می‌بینم؟».
- **Privacy & Data** — new «داده‌ها و حریم خصوصی» group in Account details → existing
  `Settings.Consents` / `Settings.Data` (reuse, no duplication, no move).
- **Security** — Settings «امنیت و ورود» (app-lock/PIN/recovery); logout stays in Account
  details with a truthful consequence dialog.
- **Preferences** — unchanged Settings boundary: نمایش / یادآوری / معرفی.

The Account vs PROFILE distinction is now explicit in UI copy and code: **Account** = the
login/security/data entity; **پروفایل سلامت** = the person's clinical profile (facts tables in
`AccountDetailsScreen` are split accordingly).

## 5. Identity

- Premium top area: `ProfileIdentityCard` (avatar 64, name, role label from `ROLE_LABELS`
  patient→بیمار caregiver→مراقب pharmacist→داروساز doctor→پزشک admin→مدیر support→پشتیبانی,
  «عضو از» date, server completion meter).
- Truth states (all test-locked): resolving → skeleton matching final layout; failure →
  `ErrorBanner` + retry; 404 → not an error, «تکمیل پروفایل» (createTarget = caregiver);
  resolved → card. The email is never shown as a stand-in name.
- Completion is only shown when the server computes it; no client-invented percentage.

## 6. Profile

- Create/Edit patient + caregiver forms audited: persistence via canonical hooks, Jalali
  date picker canonical, gender values only from the contract, input survival through
  navigation, unsaved-changes protection through the canonical **Dialog** (not `Alert.alert`).
- Caregiver creation contract discrepancy documented (§2); no code "fix" invented client-side.
- Minimum-necessary information: no new fields added; no invented profile fields.

## 7. People & Connections

- Connection lifecycle is fully contract-backed (`createRequest → lookup → accept/reject →
  list/get → updatePermissions → revoke/regenerate/revokeRequest`); UI shows only real
  states (pending/connected/rejected/revoked) — no dead states.
- Invitations/requests communicate who is being connected and that the counterpart approves;
  no invented scopes or access levels.
- Health Connections remains exclusively in Settings (truthful connector states, no fake
  sync), reachable by reuse from Account details.

## 8. Privacy & Data

- First-class group in Account details with two doors: «حریم خصوصی و رضایت‌نامه‌ها» →
  `Settings.Consents`; «حساب و داده‌های من» → `Settings.Data` (subtitle «خروجی CSV، فهرست
  داده‌ها و حذف دائمی»).
- Export: request-by-email + status polling; success is claimed only when the contract says so.
- Erasure: email-code challenge → verifier → confirm phrase «حذف دائمی اطلاعات من» →
  `{deleted: Record<string,number>, audit_id}`. The UI labels this honestly as permanent
  **data** deletion; it does not claim account-entity deletion (see §3, §20).

## 9. Security

- Logout: confirmation Alert «خروج از حساب» with exact consequences; real termination
  (`authApi.logout` + refresh-token clear) and the auth gate re-arms; re-entry = phone OTP.
- App lock: PIN set/verify on device (`pinStore`), server state via `appLock*` endpoints,
  failure/verified reporting, PIN recovery flow.
- Biometric: honestly unavailable on this build (no native module); UI says so instead of
  pretending (§19).

## 10. Settings Boundary

Account = identity / data / relationships / security entry points; Settings = behavior
preferences (appearance, notifications, preferences, health connectors). All Account-side
privacy/data/security rows navigate to **existing** Settings routes; zero duplicated screens,
zero moved capabilities.

## 11. Navigation

- Hub is a tab root; its Header back button appears only when `navigation.getState().index > 0`
  (pushed from `Account.Onboarding`).
- New wiring this phase: two doors in Account details (`Routes.Settings.Consents`,
  `Routes.Settings.Data`) — both route names pre-existed. No new nav model; no route was
  invented.

## 12. State Matrix

| Surface | States |
|---|---|
| Identity | resolving (skeleton) → resolved / 404-no-record («تکمیل پروفایل») / failure (banner + retry → resolved) |
| Profile forms | pristine → saving → saved (calm confirmation) / failure (ErrorBanner, input preserved) / unsaved-guard Dialog on back |
| Connections | pending / connected / rejected / revoked — each contract-real; error via canonical overlay |
| Erase | idle → code requested → code confirmed (verifier) → confirm-phrase → done (`deleted` + `audit_id`) |
| Export | idle → requested → status polling → ready (manifest) — no premature success |
| Logout | idle → confirm Dialog/Alert → terminating → signed-out (auth gate) |
| App lock | off / pin-set / verify / locked-out / recovery / biometric-unavailable (truthful) |

No dead states, no skeleton-forever, no raw `err.message` or HTTP codes in any user-visible copy.

## 13. Accessibility

- Roles/labels/states on the new banner («تلاش دوباره» is a labelled button), the identity
  card, and the details doors; error is conveyed by text + component semantics, never by
  color alone; touch targets from DS primitives; screen-reader order follows visual order.

## 14. RTL / Persian

- Persian-first copy throughout; no `forceRTL`; layout is mirrored by the existing RTL
  foundation. All new strings are Persian, punctuation-correct («،» «.»), and test-locked
  verbatim.

## 15. Responsive / Keyboard

- Built on existing `Screen`/`ScrollView` + DS primitives that already adapt; forms keep the
  established keyboard-aware insets. **UNVERIFIED — DEVICE REQUIRED** for on-device keyboard
  and large-font behavior (§19).

## 16. Design System

- Zero new primitives; the phase consumed canonical `ErrorBanner`, `Button`, `Card`,
  `AppText`, skeleton components, and semantic tokens. No new UI library, no second overlay
  or date-picker architecture. Extensions were *reuse* (styles.group/table/hairline in
  Account details).

## 17. Backend / Contract Changes

- **None required by this phase's code.** All implemented behavior runs on existing
  contracts.
- Discrepancies/needs *documented for the backend* (not invented client-side): caregiver
  "create" is semantically an update (§2); account-entity deletion lifecycle absent (§3);
  no session-list/remote-sign-out, avatar-upload, or email/phone-change contracts (§3).

## 18. Tests

- New this phase (4): hub — failure+retry recovery with **no email fallback** and banner
  removal; 404-no-record keeps «تکمیل پروفایل» (both use real `Error`s with `status` — the
  hook's retry policy retries a 5xx twice, so assertions wait for settled states).
  Details — privacy doors navigate to the right routes; logout message contains «کد تأیید
  شماره موبایل» and «باقی می‌ماند» and no longer contains «مطمئن هستید».
- Full regression: **790/790 passed, 75/75 suites** (786 → 790). Pre-existing suites untouched;
  nothing deleted or weakened. Diagnosis note: the two initially-failing tests were test
  defects (non-`Error` rejection object; absence-assertion racing the unresolved query) —
  the production hook was correct and unchanged.

## 19. Device Verification

**UNVERIFIED — DEVICE REQUIRED:** biometric prompt (module absent; UI truthfully reports
unavailability), Health Connect integrations, on-device keyboard/insets on the profile forms,
RTL rendering and Persian typography on physical devices, PIN lock UX under app backgrounding.

## 20. Remaining Blockers

- **PRODUCT DECISION REQUIRED:** account-entity deletion lifecycle (vs current data-erasure
  contract with `audit_id`); whether invitations must surface expiration details beyond the
  contract's current fields.
- **BACKEND/CONTRACT REQUIRED:** dedicated caregiver-create endpoint (cleanup), session
  list/remote sign-out, avatar upload, email/phone change.
- **DEVICE-NATIVE DEPENDENCY:** biometric unlock (`expo-local-authentication` not installed).

## 21. Final DoD

- [x] Discovery: complete account surface + every backend contract traced (UI→hook→service→API→DTO)
- [x] Account vs Profile distinction explicit in UI and code
- [x] Identity: premium, truthful, failure+retry, 404-not-an-error, no fake completion
- [x] Privacy & Data first-class via reuse; PersonPicker + Health Connections untouched
- [x] Truthful logout with real session termination and OTP re-entry
- [x] Canonical components only; one overlay/date/theme system; no duplication
- [x] Persian-first copy; a11y roles/labels; no dead states; no raw error text
- [x] Capability matrix with classifications + evidence (§3)
- [x] tsc 0 · eslint 0e+34w (baseline) · lint:ui 0 · jest 790/790 (75 suites)
- [x] No test weakened/deleted; no lint silenced; nothing committed or pushed (awaiting instruction)
- [ ] Device validation — **UNVERIFIED — DEVICE REQUIRED** (§19)
