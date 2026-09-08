# ONBOARDING & PROFILE CREATION — پیاده‌سازی و گزارش راستی‌آزمایی

**Phase 8 · Date: 2026-09-08 · Method: CURRENT → UNDERSTAND → DECIDE → TARGET → IMPLEMENT → VERIFY**

---

## 1. Executive Summary

YARA's first-run experience was rebuilt around one principle: **authenticate first, personalize only if useful, connect only if desired, get to value fast.**

- **Three-screen intro** (new, Root phase `intro`, device-scoped): calm, Persian-first, skippable, never repeated — not after logout, not after account switch, not for upgraded installs with an existing session.
- **Account creation is phone + OTP only** — this already *was* the verified backend contract (`POST /auth/phone/request-otp` → `verify-otp → LoginResponse` creates the account); the phase formalized it as the product front door and removed everything that stood between OTP success and Today.
- **Role-routed onboarding is REMOVED** (§1.1): the old `OnboardingScreen` branched patient/caregiver by backend role. It is now an «حساب شما ساخته شد» welcome with two exits: optional personalization or «فعلاً نه». Backend roles survive only where they are real data (Profile hub completion flows).
- **Optional personalization**: nickname question first, optional name (the real backend profile contract requires first+last to create a profile), optional birth date via the canonical Jalali `CalendarPickerModal` with ISO conversion at one boundary. **Gender is not asked — PD-11 (value set) is BLOCKED**; inventing a value set was not allowed.
- **Draft persistence** (TS-ONB-STATE-001): an explicit storage adapter, account-scoped by `user_id`, survives process death, cleared on completion/skip/logout; never presented as "saved".
- **Optional connection**: one question screen that enters the REAL connection system (code / QR → lookup → permission-aware approval). No parallel flow, no invented permissions, no auto-connect.
- **Copy defects fixed**: «بعدن ثبت میکنم» → «بعداً ثبت می‌کنم»; raw `err.message` on profile save and on connection accept/reject replaced with classified Persian copy.
- **No fake OTP, no production bypass, no invented backend behavior.** SMS delivery remains backend-owned and UNVERIFIED (provider not purchased).

**Gates (all from repo root):** `tsc --noEmit` **0 errors** · `expo lint` **0 errors / 34 fixable warnings (= Phase-7 baseline)** · `lint:ui` **0 violations / 367 files** · `jest` **768/768, 73/73 suites** (Phase-7 baseline 727 + 41 new = 768 exact).

## 2. Before → After

| Moment | Before (verified) | After (implemented) |
|---|---|---|
| First launch | Auth loading → Login (no intro) | Loading → **Intro ×3** (skip/next/back) → Login |
| Registration | `Account.Onboarding` branched by `role` → CreatePatient/CreateCaregiver forms | «حساب شما ساخته شد» → optional personalization → optional connection → Today; «فعلاً نه» at every step |
| Birth date | Free-text `Input` «سال-ماه-روز» (UX-004) | Canonical Jalali `CalendarPickerModal`; wire = ISO at one boundary; Persian-digit display «۱۲ مرداد ۱۳۷۳»; clearable |
| Gender | Free-text `Input` «مثال: مرد / زن / سایر» (UX-005) | Not asked in onboarding — **PD-11 BLOCKED** (no derivable value set); hub keeps legacy field, documented debt |
| Interruption | Input lost on process death (UX-021) | Draft restored on mount (account-scoped), cleared on completion/skip/logout |
| Skip copy | «بعدن ثبت میکنم» (UX-040) | «بعداً ثبت می‌کنم» — and skipping actually skips |
| Save failure | Raw `err.message` in banner | Classified Persian banner + «تلاش دوباره», values preserved |
| Loading | Button title + spinner double indication (UX-041) | Single canonical Button `loading`; duplicate submit prevented |
| Typed-data-without-name | Silently behaved as skip (data discarded) | Honest inline notice, no API call, nothing discarded until the user chooses |
| Connection | Not part of onboarding at all | Optional final step into the existing CareNetwork flows (code/QR); approval still belongs to the other user |
| Returning user | — | Straight to Today: intro flag device-scoped; bootstrap marks seen on restored session; auth→pin→onboarding→main gates unchanged |

## 3. Intro Experience

- **Three slides** (`src/features/onboarding/screens/IntroScreen.tsx`):
  1. «سلامتِ شما، منظم و روشن» — everyday tracking made simple (HeartPulse)
  2. «درمان و یادآورها، زیر کنترل» — real, shipped capabilities only (BellRing)
  3. «دانش و همراهی، هر وقت بخواهید» — education + optional care connection (Users)
- **Copy direction**: existing product language («سلامت» as in LoginScreen), minimal, no feature encyclopedia, **no personalization/recommendation claims** (test-locked).
- **Visual implementation**: canonical DS only — icon-in-soft-circle (`action.primaryFaint` + `action.primary`), `displayMd` typography, spacing rhythm, dots indicator with Persian-digit a11y announcement «صفحه ۱ از ۳». No bitmaps (repo has none), no second visual language, no animation stack.
- **Skip**: real, on every slide, zero guilt («رد کردن») — completes via the device flag; no confirmation dialog.
- **Back**: slides 2–3, RTL-correct affordance (`ChevronRight`), labeled «اسلاید قبلی».
- **Persistence**: `introStore` (AsyncStorage `salamat.intro_seen`), hydrated inside `useAppBootstrap` **before** the first phase decision (no first-frame flash); `markSeen` is idempotent; any restored session also marks seen (upgraded installs never see the intro); final CTA «شروع کنید» completes into the auth phase (store-driven, no manual navigation).

## 4. Authentication

- **Phone + OTP only (VERIFIED, unchanged):** `LoginScreen` already implements request-otp / verify-otp / masked destination / resend / «ویرایش شماره» / CodeInput autofill wiring / per-code Persian error classes. Phase 8 added the `markSeen` call on session establishment (idempotent; covers any future non-intro entry into auth).
- **Provider readiness:** boundary unchanged — the app speaks exactly two backend calls; SMS delivery is backend-owned. **No hardcoded OTP, no fake success, no production bypass** (dev-login remains `__DEV__`-gated, test-locked). Real delivery: **UNVERIFIED — SMS PROVIDER REQUIRED** (carried, not claimed).
- **Session restoration:** `bootstrapAuth` → `setSessionUser` → `hydrateAccountFromUser` unchanged; intro flag hydration inserted ahead of the first render decision.
- **Legacy register route:** the email+password `Auth.Register` screen is untouched and still reachable — its fate is PD-04 (Phase-6 report §27), a product/backend decision this phase does not have authority to make. Phone+OTP remains the primary creation path and requires nothing else.

## 5. Profile

- **Nickname (optional):** the headline question («دوست دارید سلامت شما را با چه نامی صدا کند؟») with example placeholders; **no invented validation** — no min/max length, no script restriction (backend contract governs).
- **Name (optional, contract-honest):** the backend profile contract requires `first_name` + `last_name` to create a profile (`POST /patient/profile/me`). The screen states this plainly: typed data without a full name produces an inline notice and **no API call** — the old silent-discard behavior is gone (test-locked).
- **Birth date (optional):** canonical Jalali `CalendarPickerModal`; display via `formatJalaliDayFa` (Persian digits, single source); wire format = **ISO Gregorian** (evidence: `formatJalaliDayFa`'s contract parses `YYYY-MM-DD`, and `AccountDetailsScreen` already renders `date_of_birth` through it) converted by `calendarDateToIsoDate` at this single boundary; clearable with a labeled X.
- **Gender: BLOCKED (PD-11).** The repository contains no canonical value set — `gender?: string`, free text everywhere, test fixtures use `"female"` (test data, not contract). Per §14/§56 the value set was not invented; gender is absent from onboarding and its selector is deferred until the product decision lands (canonical single-select ready pattern: Card-selected rows per TS-ONB-FORM-002).
- **Optionality:** nothing in personalization can block Today; skipping is always available and completes onboarding honestly (no «saved» claim — the only backend write is the real create call).
- **Persistence:** draft via `onboardingDraft` service (§16 below); the Profile hub's existing create/edit flows are unchanged (`CreatePatientProfileScreen` serves both moments; hub mode shows no skip and returns via `goBack`).

## 6. Connection

- **Real system reused, nothing invented:** `connection-requests` create / lookup (`code` | `qr_ref`) / accept / reject; `ConnectionPermission` enum is the backend's own (13 permissions with Persian labels, `DEFAULT_CONNECTION_PERMISSIONS`, 10-minute TTL constant) — no fictional scopes.
- **PATH B (request → approval):** exists end-to-end in the app — requester creates request + code/QR (`ConnectionPermissionsScreen` → `ConnectionCodeScreen`), recipient looks up (`EnterConnectionCodeScreen` / `ScanConnectionQRScreen`) → `ConnectionConfirmationScreen` shows requester identity + requested permissions + accept/reject. **A connection never activates on the requester's tap alone** — accept requires the recipient's explicit review (test-locked that the onboarding entry only navigates, never completes).
- **Onboarding integration:** `ConnectOptionalScreen` («آیا می‌خواهید به حساب شخص دیگری در سلامت متصل شوید؟») → «اتصال با کد» / «اسکن کد QR» navigate into the real `Root.CareNetwork` routes (mounted in the onboarding phase), or «فعلاً نه» completes onboarding. If an active connection already exists (`useConnections({status:"active"})`), the screen truthfully shows «اتصال برقرار شد» + «ادامه».
- **Invitation deep links (PATH A):** **BLOCKED — BACKEND CONTRACT REQUIRED.** The repository has no invitation-token model (the referral config explicitly documents that the backend has no who-invited-whom table), and the only configured deep link is `today/reminder/:occurrenceId`. Building an invitation deep link would require inventing backend semantics (§56.6/56.7). The supported invitation mechanisms are the code and the QR — both wired. No parallel deep-link system was created.
- **Error copy:** accept/reject now use `connectionErrorToMessage` (classified Persian per real API code — NOT_FOUND/CONFLICT/FORBIDDEN/RATE_LIMITED/SERVICE_UNAVAILABLE/UNAUTHORIZED/connectivity), replacing raw `err.message`. The two code/QR screens keep their own context-specific copy (unchanged wording).

## 7. Navigation

- **Bootstrap (deterministic, store-driven — preserved):** `useAppBootstrap` → settings hydrate → **intro flag hydrate (new)** → fonts → `bootstrapAuth` → account hydrate. `resolveRootPhase` (extracted, unit-tested) decides: `loading → intro? → auth → pin → onboarding → main`. The PIN lock still outranks onboarding and main (§27 regression-tested).
- **Route gates unchanged:** phase routes are mounted only in their phase (stronger-than-guard architecture); no `navigate(Root.Main)` calls were added anywhere — every exit flips stores.
- **Deep links:** config untouched; a cold link into `Root.Main` still cannot resolve while unauthenticated/onboarding (fail-closed preserved). Intro adds no deep-link surface.
- **New routes:** `Root.Intro` (phase screen) and `Account.ConnectOptional` (Account stack; reachable only during the onboarding phase — the connection question cannot be visited post-onboarding, keeping the main-phase account stack unchanged).
- **Logout/account switch:** `useLogout` now also clears the onboarding draft (§16 lifecycle); `clearAccount` unchanged; session cache isolation untouched (Phase-6 suite still green).

## 8. State Matrix

| Flow | States implemented |
|---|---|
| Intro | loading(boot) · slide 1–3 (initial/editing) · skipped (flag → auth) · completed (flag → auth) · storage-failure (fail-open to first-run, never wedged) |
| Phone | initial · editing · invalid (inline Persian) · submitting (button loading, dup-submit blocked) · network/offline (canonical Toast, stays) · success (→ OTP) |
| OTP | initial · editing · incomplete (inline) · verifying (frozen input) · invalid/expired (banner, retry) · rate-limited (wait copy) · resend (in-place confirmation) · success (session → gates) |
| Personalization | initial · draft-restored (silent) · editing · needs-name notice (no fake save) · submitting (single button loading) · success (profile + draft cleared → connection question) · failure (classified banner + retry + values preserved) · skipped (no write, no claim → connection question) · hub-mode (no skip, back on success) |
| Connection question | loading (list) · no-connection (question + 3 exits) · connected (truthful «اتصال برقرار شد» + ادامه) · entered-flow (real CareNetwork) · skipped (→ main) |
| Onboarding completion | PATCH best-effort (non-fatal, retried next login) · local flags flip → store-driven phase switch · no manual navigation |

## 9. Accessibility

- **Implemented (code-verified):** roles + Persian labels on every tappable control — skip, back, dots («صفحه ۱ از ۳» progressbar), CTA buttons, DOB field + clear, OTP/CodeInput (canonical), inputs (canonical labels), connection actions. Error banners announce via canonical `ErrorBanner`. Loading = canonical Button loading semantics. Icon-only controls (clear-date, back) carry explicit labels.
- **UNVERIFIED — DEVICE REQUIRED:** TalkBack/VoiceOver focus order and gestures; touch-target feel; dynamic-type reflow on device; OTP autofill invocation.

## 10. RTL / Persian

- Persian-first copy everywhere; no forceRTL; back = `ChevronRight` (correct logical direction); Jalali presentation via the parity-pinned `shared/calendar` engine (1900–2100, 14,279 fixtures); Persian digits in all user-facing numerals (dots, DOB display). Layout is logical (no absolute directional hacks). Device visual pass: **UNVERIFIED — DEVICE REQUIRED**.

## 11. Responsive

- Intro/welcome/connect screens: flex-centered heroes, no fixed heights, content breathes on small viewports; personalization is `scrollable` + `keyboardAvoiding` with canonical Input (52h) fields; CTA rows remain reachable (no bottom-absolute elements); nickname supports long Persian strings (no max-length invented). Real-device keyboard/large-font verification: **UNVERIFIED — DEVICE REQUIRED**.

## 12. Design System

- Canonical only: `Screen`, `Header`, `Button`, `TextButton`, `IconButton`, `Input`, `CodeInput` (existing OTP), `Card` (existing flows), `AppText`, `AppIcon`, `Spacer`, `ErrorBanner`, `LoadingState`, `CalendarPickerModal`, theme tokens throughout. **Zero new primitives**; the DOB field is a composition of canonical parts (same idiom as the reminder `DatePickerField`). `lint:ui`: 0 violations / 367 files — no hardcoded colors/spacing/radius, no raw Pressable CTAs, no `Alert.alert`, no safe-area imports outside the shell (guardrail-enforced).

## 13. Tests

**Added — 41 tests in 7 new suites (nothing deleted, nothing weakened):**

| Suite | # | Locks |
|---|---|---|
| `src/navigation/navigators/rootPhase.test.ts` | 7 | Gate order: intro-first-run · seen→auth · authenticated-never-intro · boot-first · PIN outranks · onboarding gates main · no main-leak |
| `src/features/onboarding/state/introStore.test.ts` | 4 | hydrate fresh/returning · fail-open · idempotent markSeen |
| `src/features/onboarding/services/onboardingDraft.test.ts` | 5 | round-trip · cross-account discard+removal · corrupt→null · canonical key · explicit clear |
| `src/features/onboarding/screens/IntroScreen.test.tsx` | 5 | 3 slides · next/back · skip-any-slide completes · «شروع کنید» completes · no role/personalization claims · Persian-digit progress |
| `src/features/account/screens/OnboardingScreen.test.tsx` | 4 | account-ready copy · **no role question** · شروع→CreatePatient · «فعلاً نه» completes · phase flag on mount |
| `src/features/account/screens/CreatePatientProfileScreen.test.tsx` | 11 | draft restore · cross-account ignore · draft save · Jalali picker→ISO + Persian display · no-silent-discard notice (no API) · empty→honest skip · skip (no write, draft cleared) · failure banner classified + values kept + retry · NetworkError→offline class · success→draft cleared→connection step · hub mode |
| `src/features/onboarding/screens/ConnectOptionalScreen.test.tsx` | 5 | question (no jargon) · «فعلاً نه» completes · code→real EnterCode · QR→real scanner (entry never auto-completes) · active-connection truthful state |

**Modified (environment only):** `LoginScreen.test.tsx`, `accountDetailsScreen.test.tsx` — AsyncStorage module mock added because their import chains now reach the new storage-backed stores; **zero assertion changes** (17/17 identical tests pass).

**Results:** full `jest` **768/768 (73 suites)** · targeted onboarding+account **56/56** · auth+account **109/109**.

## 14. Device Verification

**VERIFIED (in-environment):** types (tsc 0) · guardrails (lint:ui 0/367) · lint baseline held (34w) · full suite 768/768 · phase-machine gate order (unit-tested) · draft isolation and lifecycle (unit-tested) · no role gate (test-locked) · no fake OTP paths (pre-existing test-locked dev gate untouched).

**UNVERIFIED — requires device/emulator/native infrastructure:**
first-launch intro flow on hardware · phone/OTP keyboards & SMS autofill · small screens/large fonts/long nicknames · Jalali picker ergonomics in onboarding · keyboard-avoidance over CTAs · screen-reader walkthrough · deep link on cold start · app-kill during onboarding (draft restore on real storage) · connection request/notification/approval between two devices · PIN/app-lock feel after the routing change (logic regression-tested; hardware not exercised) · real SMS delivery (SMS PROVIDER REQUIRED).

## 15. Product Decisions (derived from repository evidence)

1. **Intro = device-scoped, once ever.** Evidence: the flag must survive logout (§26 "returning users do not repeat"); a restored session proves a returning device → bootstrap marks seen (upgraded installs never get pulled back).
2. **Personalization = optional patient profile creation, nickname-first.** Evidence: the only real profile-write contract is `POST /patient/profile/me` requiring `first_name`+`last_name`; nickname alone has no endpoint (PATCH of a nonexistent profile unverifiable → not relied upon).
3. **DOB wire format = ISO Gregorian.** Evidence: `formatJalaliDayFa` contract (`YYYY-MM-DD` input), `AccountDetailsScreen` usage, `calendarDateToIsoDate` "wire format used by the API".
4. **Onboarding completion point = the connection question's exits.** Evidence: phase-switch unmounts the Account stack, so completion must happen while the question is still mounted; PATCH stays best-effort (Phase-2 semantics preserved).
5. **Connection entry = the existing code/QR pair.** Evidence: `connection-requests` API, mounted `CareNetwork` stack in the onboarding phase, real permission checklist + approval screen.
6. **Account creation stays phone+OTP; legacy email+password register untouched.** Evidence: verified endpoints; removal would be a PD-04 backend/product decision outside this phase's authority.

## 16. Blockers

- **PD-11 — gender value set: BLOCKED (PRODUCT/BACKEND DECISION REQUIRED).** No derivable canonical value set in the repository. Nothing was invented; the onboarding simply does not ask, and the hub keeps the pre-existing free-text field as documented legacy debt. Everything else in personalization is complete.
- **Invitation deep link: BLOCKED (BACKEND CONTRACT REQUIRED).** No invitation-token/deep-link model exists; code/QR paths are the supported invitation mechanisms and are wired. No parallel system invented.

Both blockers are scoped so that resolving them requires no rework of this implementation (a value-set constant + selector row; a linking config entry + context carrier).

## 17. Remaining UX Debt (intentionally deferred)

- `EditPatientProfileScreen` / `EditCaregiverProfileScreen` still use free-text DOB/gender and (caregiver) one raw-error line — pre-existing screens outside the onboarding path; the Jalali field pattern from this phase is ready to drop in once PD-11 lands.
- `RegisterScreen` password-acquisition tension = PD-04 (carried).
- OTP resend countdown requires a real cooldown contract (carried, Phase-6 §28).
- AuthLoadingScreen remains a plain spinner (per Phase-6 §23 no-decorative-redesign).
- SupportStackNavigator pre-existing unused-import warnings remain (baseline, untouched).

## 18. Files Changed

**New — feature:** `src/features/onboarding/screens/IntroScreen.tsx` · `src/features/onboarding/screens/ConnectOptionalScreen.tsx` · `src/features/onboarding/state/introStore.ts` · `src/features/onboarding/services/onboardingDraft.ts` · `src/features/account/hooks/useCompleteOnboarding.ts` · `src/features/connection/utils/connectionErrors.ts`
**Rewritten:** `src/features/account/screens/OnboardingScreen.tsx` (welcome, role-free) · `src/features/account/screens/CreatePatientProfileScreen.tsx` (optional personalization + draft + Jalali picker + classified errors + fixed copy)
**Modified:** `src/navigation/routes.ts` (+`Root.Intro`, `Account.ConnectOptional`) · `src/navigation/types.ts` · `src/navigation/navigators/RootNavigator.tsx` (intro phase; resolver extracted) · `src/navigation/navigators/rootPhase.ts` (new, pure) · `src/navigation/navigators/AccountStackNavigator.tsx` (registers ConnectOptional) · `src/app/bootstrap/useAppBootstrap.ts` (intro hydrate + returning-device markSeen) · `src/app/state` untouched · `src/features/auth/screens/LoginScreen.tsx` (markSeen on session) · `src/features/account/hooks/useLogout.ts` (draft clear) · `src/features/account/screens/CreateCaregiverProfileScreen.tsx` (copy + classified error) · `src/features/connection/screens/ConnectionConfirmationScreen.tsx` (classified errors) · `src/lib/storage/keys.ts` (+`INTRO_SEEN`, `ONBOARDING_DRAFT`)
**Tests:** the 7 new suites in §13 + AsyncStorage env-mocks in 2 existing suites.

## 19. Final Status

All applicable Definition-of-Done items are satisfied (§55 checklist); the two genuine contract gaps (PD-11 gender values; invitation deep-link token model) are documented as BLOCKED with exact missing evidence, implemented around truthfully, and require no rework to resolve. No tests were deleted or weakened; no fake OTP/SMS/provider behavior; no invented permissions or backend semantics; PIN/app-lock and session gates regression-verified.

ONBOARDING IMPLEMENTATION COMPLETE
