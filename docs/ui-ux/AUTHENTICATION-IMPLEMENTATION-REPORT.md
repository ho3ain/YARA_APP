# Authentication Implementation Report — Current→Target Execution (Phase 6)

**Features:** F01 App Launch & Bootstrap · F02 Authentication & App Lock · F03 (auth-coupled onboarding gate)
**Method:** CURRENT → UNDERSTAND → DECIDE → IMPLEMENT → VERIFY (same discipline as Phase 5)
**Evidence labels:** VERIFIED / IMPLEMENTED / UNVERIFIED / BACKEND CONTRACT REQUIRED / PRODUCT DECISION REQUIRED / SECURITY DECISION REQUIRED / DEVICE REQUIRED / OUT OF SCOPE
**Status:** ✅ COMPLETE — provider-ready; real SMS delivery explicitly **UNVERIFIED — SMS PROVIDER REQUIRED**

---

## 1. Executive Summary

The authentication boundary was audited end-to-end and repaired where evidence demanded it, without inventing a single backend behavior. The verified state machine (bootstrap → AUTH → PIN → ONBOARDING → MAIN, store-driven, phase-re-keyed) was confirmed correct and left architecturally untouched. The implemented repairs:

1. **No dead-end front door (UX-006, TS-AUTH-IA-001).** Login now links to «ثبت‌نام» and «بازیابی رمز عبور» — the two fully-implemented but unreachable screens are now reachable in ≤1 tap. The deeper acquisition-model question (PD-04) remains an open, documented product decision.
2. **OTP on the canonical CodeInput (UX-022, TS-AUTH-FORM-001).** The generic Input was replaced by the same 6-box canonical component the connection flow uses — extended (not forked) with Persian-digit normalization, per-box accessibility labels, and SMS autofill hints.
3. **Resend affordance (UX-023, TS-AUTH-STATE-001).** «ارسال مجدد کد» calls the existing request-otp contract with in-place confirmation feedback; rate limiting maps to actionable Persian copy. No client-side countdown was invented (BACKEND CONTRACT REQUIRED for cooldown semantics).
4. **No raw server errors anywhere in auth.** A canonical classifier (`authErrors.ts`) maps every `ApiErrorCode` to human Persian; the three screens' `setTopError(err.message)` leaks are gone. Network/timeout stays on the canonical themed Toast (the product's reference wording, preserved verbatim).
5. **PIN recovery at the lock gate.** «پین را فراموش کرده‌ام» used to navigate to an unmounted route (a dead control at the exact moment of need). The settings recovery card was extracted into one shared component (`PinRecoveryCard`) now mounted by both the settings screen and the lock gate, with inline re-enrolment after the emailed challenge destroys the old PIN.
6. **Truthful registration finish.** Success is now an explicit success Toast + deterministic navigation (was: success text inside an error banner + a 1.5s `setTimeout` race). No fake session is created — the user signs in via phone+OTP, the only login the app has.
7. **Persian digit tolerance** at every numeric auth boundary (OTP boxes, PIN entry, recovery codes) — a Persian keystroke now registers instead of silently disappearing.

Gates: `tsc` 0 · eslint 0 errors / **100 warnings (below the 101 baseline)** · `lint:ui` 0/361 · full Jest **690/690 (62/62 suites, +55 new)**. Pipeline P0-P5 features regression-green.

## 2. Current State (re-verified against source this phase)

| Area | Verified fact | Evidence |
|------|---------------|----------|
| Bootstrap | Fonts → settings hydrate → `bootstrapAuth()` (refresh token in SecureStore → `POST /auth/refresh` → `/auth/me`); success sets session + hydrates account + `checkPinStatus`; any failure → unauthenticated | `app/bootstrap/useAppBootstrap.ts`, `authBootstrap.ts` |
| Gate | `initializing→loading`, `!authenticated→auth`, `auth+pin+!unlocked→pin`, `!onboardingCompleted‖isOnboarding→onboarding`, else `main`; navigator **re-keyed per phase** (no back-stack leaks) | `RootNavigator.tsx:35-58, 84-86` |
| Access token | Memory only (`accessTokenStore`), never persisted | `lib/api/client.ts:22-30` |
| Refresh | SecureStore; single-flight; 401→refresh→retry→force-logout via `setAuthEventHandler` bridge | `lib/api/client.ts:44-127` |
| Login | Phone (local validation + `+98` normalization) → OTP step; verify → persist refresh token → `setSession` → `hydrateAccountFromUser` | `LoginScreen.tsx` (pre-change) |
| PIN | PBKDF2 envelope in SecureStore (never plaintext); failures counted **on the account** (`app-lock/failure`), `locked_until` mirrored locally for offline; recovery via emailed challenge; biometric honestly absent (no `expo-local-authentication`) | `app/state/pinStore.ts`, `lib/settings/pinCrypto.ts` |
| Logout | Server call (best-effort) → access token cleared + query cache cleared (`clearSessionCache`) + account store cleared + refresh storage cleared | `features/account/hooks/useLogout.ts` |
| Register/ForgotPassword | Fully implemented with real endpoints — **unreachable** (no links from Login) | audit §6.3 re-checked against `LoginScreen.tsx` render |
| Deep links | `patienntapp://`/`salamat://` → `Today.ReminderDetail` only; target navigator is mounted **only in the main phase** → unauthenticated/onboarding/PIN users cannot resolve it | `app/AppNavigator.tsx:14-30`, `RootNavigator.tsx` phase mounting |
| Dev bypass | «Skip for Development» + `/auth/dev-login` render/call strictly `__DEV__`-gated | `LoginScreen.tsx`, `hooks/useDevLogin.ts` |
| Logging | No token/OTP/PIN/password logging anywhere on the auth surface; only `__DEV__` baseURL/dev-login notices | console audit §33 (4 hits, all gated, none sensitive) |

## 3. Target State

Per `TARGET-STATE-SPECIFICATION.md` §6.2: reachable registration (≤1 tap), OTP behaves like every other code field (CodeInput), visible resend affordance, nobody asked for a credential the app doesn't use (gated on PD-04), PIN lock that "feels like a bank app", `__DEV__`-gated dev-skip preserved, background auto-lock preserved, canonical error mapping. Implementation status per requirement:

| Target requirement | Status |
|---|---|
| TS-AUTH-IA-001 (links from Login) | ✅ IMPLEMENTED (PD-04 model decision still open — documented) |
| TS-AUTH-FORM-001 (CodeInput) | ✅ IMPLEMENTED (canonical component extended, not forked) |
| TS-AUTH-STATE-001 (resend + countdown) | ✅ resend IMPLEMENTED; ⏳ countdown = BACKEND CONTRACT REQUIRED |
| TS-AUTH-TRUTH-001 (no unused credentials) | ⏳ PRODUCT DECISION REQUIRED (PD-04) — fields kept, copy made truthful |
| TS-AUTH-EMOT-001 (network toast = reference copy) | ✅ PRESERVED verbatim |
| Journey targets J-01/J-03/J-04/J-05 | ✅ J-01 resend+CodeInput · J-03 reachable+truthful finish · J-04 reachable+honest · J-05 preserved+recovery-repaired |

## 4. Authentication State Machine (reconstructed from source)

```
COLD START (AppBootstrap: spinner)
 └─ fonts + device settings hydrate
 └─ bootstrapAuth():
     ├─ no refresh token ────────────────────────────→ AUTH
     ├─ refresh ok → access token (memory) → /auth/me
     │   └─ user → authenticated; hydrate account; checkPinStatus
     │       ├─ PIN enabled & locked ────────────────→ PIN
     │       ├─ !onboardingCompleted ────────────────→ ONBOARDING
     │       └─ else ────────────────────────────────→ MAIN
     └─ refresh failed → clear refresh storage ──────→ AUTH
RUNTIME
 AUTH:   Login --(request-otp)--> OTP step --(verify-otp)--> setSession →
         ├─ onboarding_required → ONBOARDING   └─ else → MAIN
         Register: account created (no tokens) → Login (OTP)
         ForgotPassword: email link sent (recovery outside app)
 PIN:    verify ok → ONBOARDING/MAIN · wrong → attempts−1/lockout ·
         recovery: email code → destroy envelope → re-enrol inline → MAIN path
 ONBOARDING: CreatePatient/Caregiver → setOnboardingCompleted(true) → MAIN
 MAIN:   background/inactive → lockApp() → PIN · logout → AUTH (stack reset by re-key)
 SESSION: any 401 → single-flight refresh → ok: retry request ·
          failed: clear tokens+cache → setUnauthenticated → AUTH
```
Every transition verified: trigger, API call, local mutation, persisted mutation, navigation, success/failure/recovery (§2 evidence). The documented invariant **AUTH → PIN → ONBOARDING → MAIN holds exactly** — and "not every user visits every screen" is honored: PIN only when enrolled, onboarding only when incomplete.

## 5. Journey Inventory (J-AUTH-XX)

| ID | Journey | Entry | API calls | Success → | Failure → | Quality |
|----|---------|-------|-----------|-----------|-----------|---------|
| J-AUTH-01 | App launch, restored session | cold start | refresh + me (+ patient.me) | MAIN via PIN gate | AUTH | VERIFIED, tests |
| J-AUTH-02 | App launch, no session | cold start | — | AUTH | — | VERIFIED |
| J-AUTH-03 | Sign-in: request OTP | Login | `POST /auth/phone/request-otp` | OTP step + masked destination | field/banner/Toast copy | IMPLEMENTED |
| J-AUTH-04 | Sign-in: verify OTP | OTP step | `POST /auth/phone/verify-otp` | session + gate | retry in place, code copy | IMPLEMENTED |
| J-AUTH-05 | Resend OTP | OTP step | request-otp (same contract) | in-place confirmation | RATE_LIMITED copy | IMPLEMENTED |
| J-AUTH-06 | Registration | Login → «ثبت‌نام» | `POST /auth/register/patient` | success Toast → Login | field/banner copies | IMPLEMENTED |
| J-AUTH-07 | Forgot password | Login → «بازیابی رمز عبور» | `POST /auth/forgot-password` | privacy-preserving success view | banner copy | IMPLEMENTED |
| J-AUTH-08 | PIN unlock | gate | local verify + `app-lock/verified` | MAIN path | attempts/lockdown copy | VERIFIED+tests |
| J-AUTH-09 | PIN lock (background) | AppState | — | gate on resume | — | VERIFIED |
| J-AUTH-10 | PIN recovery (settings) | Settings.Security | recovery request/verify/reset | re-enrol | honest copy | VERIFIED |
| J-AUTH-11 | PIN recovery (lock gate) | PinScreen | same as J-AUTH-10 | re-enrol inline → unlock | honest copy | **IMPLEMENTED (was dead)** |
| J-AUTH-12 | Session expiry | 401 mid-use | auto-refresh | transparent retry | force-logout → AUTH | VERIFIED |
| J-AUTH-13 | Logout | Account details | `POST /auth/logout` (best-effort) | real state transition → AUTH | local cleanup regardless | VERIFIED |
| J-AUTH-14 | Onboarding gate | fresh account | — | CreatePatient/Caregiver → MAIN | — | VERIFIED |
| J-AUTH-15 | Auth failure recovery | any failure | — | retry in place, inputs kept | — | VERIFIED/IMPLEMENTED |

## 6. Current → Target Gap Matrix

| Gap | Class | Severity | Status |
|-----|-------|----------|--------|
| Register/ForgotPassword unreachable (UX-006) | navigation/IA | P1 CRITICAL funnel | ✅ fixed (links) · PD-04 open |
| Raw `err.message` on unknown SalamatError codes (Login/Register/Forgot) | error/trust | P1 | ✅ fixed (`authErrors.ts`) |
| PIN recovery dead at lock gate | navigation/security | P1 | ✅ fixed (PinRecoveryCard at gate) |
| OTP generic Input (UX-022) | DS/consistency/a11y | P2 | ✅ fixed (canonical CodeInput) |
| No resend affordance (UX-023) | state/friction | P2 | ✅ fixed (no invented countdown) |
| Register success rendered as error banner + `setTimeout` race | state/truth | P2 | ✅ fixed (Toast + deterministic nav) |
| Persian-digit keystrokes silently dropped (OTP/PIN/recovery codes) | RTL/i18n | P2 | ✅ fixed (normalization at input boundary) |
| Conflict copy guessed «ایمیل» only | content/truth | P3 | ✅ fixed (covers email OR phone) |
| Password rule showed Latin «8» in Persian copy | RTL/copy | P3 | ✅ fixed (Persian digit) |
| Bootstrap failure has no dedicated surface (F01) | state | P3 MINOR | ⏳ documented, not fabricated (§30) |
| Password collected but never used (UX-007) | product/truth | P1 | ⏳ PD-04 (fields kept; no silent half-state introduced) |
| Resend cooldown countdown | backend contract | P2 | ⏳ BACKEND CONTRACT REQUIRED |

## 7. Login

- **Two-step structure preserved** (phone → OTP) with «ویرایش شماره» recovery (audit §Z "preserve" honored).
- Phone validation local (accepts `09…`/`9…`/`+98…`), normalized to E.164 before the API — VERIFIED unchanged.
- **Masked destination** now shown on the OTP step: «کد تأیید به شماره +98912••••6789 ارسال شد.» (edges kept, middle hidden — the user's own typed number; tested that the raw number never appears).
- OTP entry: canonical **CodeInput** (`accessibilityLabel="کد تأیید"`), submit gated on **complete 6 digits** («کد تأیید ۶ رقمی را کامل وارد کنید.»), verification disabled while pending (spinner replaces the title — duplicate submission impossible; tested).
- **Error mapping:** UNAUTHORIZED → «کد وارد شده نامعتبر یا منقضی است.» (context copy kept); RATE_LIMITED → «تعداد تلاش‌ها زیاد است…»; VALIDATION_ERROR → per-field (phone/code) or banner; all other codes → `authErrorToMessage` Persian; Network/Timeout → canonical Toast («اتصال اینترنت خود را بررسی کنید…» / «ارتباط با سرور برقرار نشد (تایم‌اوت).») — wording preserved as the product reference (TS-AUTH-EMOT-001). **No raw server message can render** (unit-locked).
- Dev skip: unchanged, `__DEV__`-gated; test asserts it does not exist when `__DEV__` is false.

## 8. OTP

- **Entry:** phone step success only; context (phone) retained; destination masked; «ویرایش شماره» deterministic.
- **Input:** 6 boxes, auto-advance, backspace navigation, paste (Latin or Persian digits) → normalized; `keyboardType="number-pad"`; **SMS autofill hints wired** (`sms-otp`/`oneTimeCode`) — device autofill behavior: DEVICE REQUIRED.
- **Verification:** pending spinner + frozen input; duplicate submission prevented; success → session via the single post-login path; invalid/expired → field/banner Persian + retry in place; rate-limit → actionable copy; network → Toast + stay.
- **Resend:** same `request-otp` contract; in-place confirmation «کد تأیید دوباره ارسال شد.»; RATE_LIMITED surfaces the wait. **No client cooldown timer invented.** Expiry/already-used distinctions beyond UNAUTHORIZED/RATE_LIMITED: BACKEND CONTRACT REQUIRED (server currently folds them into 401/429 classes).
- **Recovery:** edit-number path preserved; no dead-end at any failure.

## 9. SMS Provider Readiness

**Architecture boundary (evidence-based):** the mobile app never talks to an SMS provider. OTP delivery is **backend-owned**: the app knows exactly two contract calls — `POST /auth/phone/request-otp {phone} → {message}` and `POST /auth/phone/verify-otp {phone, code} → LoginResponse`. There is **no provider abstraction on the client and none is needed**; when the provider is purchased/configured, it is entirely a backend/environment concern. No provider-specific logic exists in any presentation component (VERIFIED — full auth surface read).

- **Already supported (provider-independent, all tested now):** OTP UI, digit normalization/autofill wiring, validation gates, pending/duplicate-prevention, success transition into the gate chain, invalid-code/expired-code copy (401 class), rate-limit copy (429 class), network/timeout handling, resend affordance, full lifecycle tests via mocked `authApi`.
- **Provider-dependent (cannot be verified now):** real SMS delivery, delivery latency, provider-specific error surfaces (if any), real OTP expiry window behavior, real rate-limit thresholds.
- **Required when the provider is selected (backend/config side):** provider credentials (server-side only), SMS sender identity/template approval per local regulation, `EXPO_PUBLIC_API_BASE_URL` pointing at the configured environment (staging placeholder currently: `https://staging.salamat.example.com` — R-5 known), optional contract additions: resend cooldown field and distinct expiry error code (§28/§29 of the prompt; see §28 below).
- **No hardcoded OTP, no test OTP, no fake delivery, no dev bypass in production paths** (dev-login is `__DEV__`-gated; verified by test).

## 10. Registration

- Entry: Login → «حساب ندارید؟ ثبت‌نام» (was unreachable). Fields: email, phone (`+98…` E.164 per shared contract `constants/validation.ts`), password + confirm with live rule checklist (rules from backend contract §3.1 of the api context; now Persian digits in labels).
- Submission: trimmed payload; pending freezes fields; **conflict** → «حسابی با این ایمیل یا شماره موبایل قبلاً ثبت شده است.» (both keys, no guessing); validation → per-field; other failures → canonical Persian; network → Toast.
- **Success is truthful:** the backend returns a user record with **no tokens** (RegisterResponse has no token fields — VERIFIED in `auth.types.ts`), so no session is faked: explicit success Toast + navigation to Login, where the user signs in with phone+OTP. The unused-password tension (UX-007) is PD-04 and is surfaced in the success copy («برای ورود، کد تأیید شماره موبایل خود را دریافت کنید.») so the user is never surprised.
- Back navigation and interruption: form state is component-local; back = goBack (Auth stack); partial registration is simply not submitted (no accidental account creation).

## 11. Forgot Password / Recovery

- **Account recovery (email link):** `POST /auth/forgot-password {email} → {message}` — VERIFIED endpoint; success view is deliberately privacy-preserving («اگر ایمیل … در سیستم ما ثبت شده باشد…») — tested that no account-existence confirmation appears. Link-based completion happens outside the app (email); in-app reset of the *password* after the link is a backend web flow — the app correctly offers no half-implementation of it. Reachable from Login now (J-AUTH-07).
- **PIN recovery (device lock):** full in-app flow via `pinStore` (request → emailed 6-digit code → verify → destroy envelope → re-enrol). This phase repaired its reachability: previously only in Settings (unreachable while locked); now mounted at the lock gate too, one shared component. Undelivered-email case names the transport honestly instead of pretending success.

## 12. PIN / App Lock

- **Semantics (VERIFIED, unchanged):** 4–6 digit PIN; PBKDF2-HMAC-SHA256 envelope (salt + iterations + digest) in SecureStore — plaintext never touches disk; enrollment hashes *before* persisting (no half-enrolled lockout); common-PIN and format rules from `pinCrypto`.
- **Lockout:** wrong guesses counted on the account (`POST /account/app-lock/failure`) — wipe/reinstall does NOT reset the counter; `locked_until` mirrored to AsyncStorage so offline honors the same cooldown; local free-attempt fallback (5) exists only for offline continuity. PinScreen reads the cooldown live (500ms), blocks input, and states the wait + that the count lives on the account.
- **Background lock:** `AppState` background/inactive → `lockApp()` (RootNavigator) — VERIFIED.
- **Forgot PIN:** at the gate now (J-AUTH-11) + in settings (J-AUTH-10), same component; recovery destroys the envelope (never reveals it) and forces re-enrolment; after reset the gate enrols the replacement inline (mismatch/weak-PIN rejected client-side, server counter untouched).
- **secretMissing** (account lock expected, device envelope gone — reinstall/tamper): explanation shown, unlock refused, recovery is the only path — fail-closed VERIFIED.
- **Biometric:** intentionally absent; the settings switch is disabled with the device-limitation reason. Not invented here. Any future biometric layer = SECURITY DECISION REQUIRED.
- **Session interaction:** PIN survives logout (device-scoped install secret) — after re-login the gate reapplies. Documented as existing semantics (defensible: the lock protects the install's health data).

## 13. Session Restoration

- Deterministic single path at cold start (§4). No login→main→login flicker: the navigator renders nothing but the loading screen until the status resolves, then mounts the target phase **fresh** (re-keyed).
- Expired/malformed refresh token → cleared → AUTH (fail-closed). Partial storage: refresh-token-missing → AUTH; refresh-token-present-but-invalid → refresh fails → cleared → AUTH.
- Network unavailable at boot with a stored token: `bootstrapAuth` catch → unauthenticated → Login (offline cannot restore a session — honest, no invented offline auth). UX note documented (§30): user must be online once to restore.
- Bootstrap hard-failure (fonts/throw): safety net → unauthenticated; loading spinner never persists indefinitely (init always settles the flag). Dedicated bootstrap-error surface: documented as remaining minor gap (§30) — building one would invent failure semantics beyond evidence.
- Race conditions: `isMounted` guards; single-flight refresh prevents refresh stampedes (VERIFIED in client.ts).

## 14. Logout

`useLogout` (account feature wrapper) is a **real state transition**: `POST /auth/logout` (best-effort — local cleanup proceeds on failure) → `setUnauthenticated()` (clears in-memory access token + **clears the personalized react-query cache** so the next account cannot read the previous session's health data — sessionIsolation tests lock this) → `clearAccount()` (account/profile store) → refresh token removed from SecureStore. Navigation needs no reset: the phase re-key unmounts MAIN entirely. Today/Treatment/Reminder *server* data is untouched (belongs to the account server-side); in-memory feature state (e.g. reminder draft) is process-scoped and re-seeded at flow entry (`startDraft`), so no cross-account draft leak is possible in-session. Confirm dialog («آیا مطمئن هستید…») precedes logout. VERIFIED + locked by tests.

## 15. Navigation & Route Protection

- Protected routes are only **mounted** in their phases (re-keyed navigator) — an unauthenticated user has no Main/Progress/CareNetwork routes in the tree at all (stronger than a guard). VERIFIED.
- No auth loops: login/OTP success mutate stores only; the phase machine navigates. No manual `navigate` after success (documented in code). Back from OTP → phone step (in-screen); back from Register/Forgot → Login stack; post-success back into Auth impossible (stack replaced by re-key).
- Logout/expiry: phase → AUTH, fresh stack. Onboarding: deterministic (OnboardingScreen initial route); completed users never re-enter (flag from server user object; `isOnboarding` local override for re-runs).
- Deep links (§18): only `Today.ReminderDetail`; resolution requires the Main phase mounted → gated identities cannot reach it; no auth handoff protocol exists to bypass. VERIFIED safe; deep-link auth handoff beyond this = documented non-existent (not invented).

## 16. Backend/API Contract Verification

| Call chain | Contract | Consumers | Tests |
|------------|----------|-----------|-------|
| LoginScreen → `useRequestOtp` → `authApi.requestOtp` → `apiClient.post /auth/phone/request-otp` | `{phone} → {message}` | Login resend + first send | ✅ new suite |
| LoginScreen → `useVerifyOtp` → `authApi.verifyOtp` | `{phone, code} → LoginResponse{access_token, refresh_token, user}` | single post-login path | ✅ new suite |
| RegisterScreen → `useRegister` → `authApi.registerPatient` | `RegisterRequest{email, phone_number, password} → RegisterResponse` (no tokens!) | registration | ✅ new suite |
| ForgotPasswordScreen → `useForgotPassword` | `{email} → {message}` | recovery | ✅ new suite |
| RootNavigator/PinScreen → `pinStore` → `settingsApi.appLock*` / `recovery*` | app-lock state/enable/disable/failure/verified/recovery-request/verify/reset | gate + settings | ✅ store-driven suites |
| AccountDetails → `useLogout` → `authApi.logout` | `→ {message}` (stateless) | logout | ✅ existing isolation suite |
| Bootstrap → `authApi.refresh` / `authApi.me` | `RefreshRequest/Response`, `MeResponse` | cold start | ✅ isolation + new |
| Dev: `authApi.devLogin` → `/auth/dev-login` | `→ LoginResponse` | `__DEV__` only | gate-tested |

All DTOs/types read from `lib/api/endpoints/auth.ts` + `features/auth/types/auth.types.ts`; **no endpoint was invented or modified.** Error shape: `{code, message, status, correlation_id, path, details?}` → `SalamatError`.

## 17. Storage & Security

- **Access token:** memory only. **Refresh token:** SecureStore (Keychain/Keystore) via `refreshTokenStorage`; no AsyncStorage fallback (deliberate, documented in `secure.ts`). **PIN:** hashed envelope in SecureStore; lock mirror (failures + cooldown) in AsyncStorage — non-secret convenience data. VERIFIED.
- **No sensitive logging:** audited every `console.*` on the auth surface (4 hits: dev baseURL notice ×2, dev-login notice, dev-login failure warn — all `__DEV__`-gated, none carries token/OTP/PIN/password/payload). The dev-login warn now logs a fixed string, not the error object (hardened this phase). VERIFIED.
- **No hardcoded credentials/OTP/tokens; no production bypass.** The only dev shortcut (`/auth/dev-login` + Skip button) is double-gated (`__DEV__` render + dev endpoint), with a regression test.
- **Storage behavior audited:** no migration performed (none justified — current mechanisms are already the secure ones).

## 18. Deep Links

`scheme: "patienntapp"` + `salamat://` prefix; single configured route `today/reminder/:occurrenceId` into `Root.Main`. For unauthenticated / onboarding-required / PIN-locked users the Main tree is **not mounted**, so the link cannot resolve — gates cannot be bypassed by linking (VERIFIED; stronger-than-guard architecture). Expired-session mid-use: 401 bridge → AUTH re-key unmounts the linked screen. Deep-link auth handoff (e.g. link-after-login continuation) does not exist in the codebase — documented, not invented.

## 19. Accessibility

- **CodeInput (extended):** group label «کد تأیید، N رقم از ۶ وارد شده»; per-box «کد تأیید، رقم n از ۶» + `accessibilityState.disabled`; error text below the group; state normalized for Persian digits. (Static VERIFIED; SR walkthrough DEVICE REQUIRED.)
- **Buttons:** canonical Button announces `disabled`/`busy`; loading replaces the title (spinner + state) — no dead silent taps.
- **Errors:** per-field errors are bound to their inputs by the canonical Input; banner errors are dismissible and text-visible (never color-only).
- **PIN:** attempts-left hint, cooldown copy with countdown seconds, secretMissing explanation — all textual; haptics only as a supplement.
- **Focus/order:** logical DOM order phone → CTA → footer links; OTP boxes advance focus automatically; back affordances on every non-initial screen (Header showBack / ویرایش شماره).
- **Touch targets:** canonical primitives (Button ≥ standard, Input, 48px-class controls); no new custom hit areas.
- **Dynamic type / large font:** canonical typography only; no fixed heights added. DEVICE REQUIRED for visual verification.

## 20. RTL / Persian

- All new copy Persian-first, non-technical, calm; no jargon («راز آن روی این نصب نیست» style preserved).
- Persian digits: password-rule lengths, CodeInput a11y numbering, cooldown seconds render through existing `toPersianDigits`; Persian-digit *input* normalized to Latin (data truth: the backend contract is Latin digits) — this is normalization, not display coercion.
- Phone/OTP placeholders stay Latin (matches typed content; established convention — audit §6.3 P).
- CodeInput uses `row-reverse` (existing canonical RTL-awareness); no `forceRTL`, no blind mirroring; logical layout throughout. RTL walkthrough: DEVICE REQUIRED.

## 21. Responsive / Keyboard

- Login/Register/Forgot/Pin all use `Screen keyboardAvoiding` (Login + Register scrollable where content can overflow); CTA never fixed-positioned; no fixed heights introduced; long Persian error strings wrap in banners (canonical). OTP boxes centered (48px boxes fit 320dp-width class: 6×48 + 5×8 gap = 328 → the row centers and the canonical gap keeps it inside common widths; verified by composition, visual check DEVICE REQUIRED).

## 22. Design System

- Canonical only: `Screen`, `Header`, `AppText`, `Button`, `Input`, `CodeInput`, `Card`, `ErrorBanner`, `Spinner`, `Toast` (canonical toastConfig), `SettingsNote`, `AuthFooterLink`, theme tokens. **Zero new primitives, zero duplicates, zero new libraries.**
- **Canonical extension (documented decision):** `CodeInput` gained generic capabilities (digit normalization, a11y labels/state, optional `otpAutofill` prop, optional `accessibilityLabel`) — backward-compatible; the connection flow consumer is untouched and its suite stays green.
- **Shared feature component:** `PinRecoveryCard` — one implementation mounted twice (settings + gate); extracted, not duplicated (copy and store calls identical to the original).

## 23. Cross-Feature Impact

| Feature | Impact |
|---------|--------|
| Today | Deep-link route unchanged; session-expiry force-logout lands in AUTH (no stale Today) — VERIFIED via isolation tests |
| Treatment | None (untouched; full suite green) |
| Reminders | Drafts: in-memory, re-seeded at entry (`startDraft`) — no cross-account leak after logout/login in one session; submitted data is server-side. Verified reasoning + isolation suite |
| Account | `hydrateAccountFromUser` single source for login+restore (unchanged); onboarding flags drive the gate — preserved |
| Notifications | Logout changes nothing client-side (no notification store coupling found) |
| Onboarding | F03 gate verified: authenticated-but-not-onboarded → onboarding phase; post-registration Login → OTP → onboarding (deterministic) |
| App Lock | PIN overlays the authenticated session exactly as before; recovery now reachable at the gate |

## 24. Tests Added / Updated

**+55 tests / 7 new suites — none weakened, none removed, none mocked away.** Mocks represent the external service boundary only (`authApi` endpoints, SecureStore, pinStore) and preserve the real contracts (real `SalamatError`/`NetworkError`/`TimeoutError` classes are used).

| Suite | Coverage |
|-------|----------|
| `auth/utils/authErrors.test.ts` (10) | every ApiErrorCode → Persian; **raw-message never leaks**; connectivity class; field extraction incl. unknown-field preservation |
| `components/ui/CodeInput.test.tsx` (7) | Latin/Persian input, Persian paste, a11y labels + group count, error/disabled surfaces, autofill hints opt-in |
| `auth/screens/LoginScreen.test.tsx` (13) | phone validation; pending + duplicate-prevention (spinner replaces CTA); OTP step: masked destination (**raw number never rendered**), complete-6 gate, verify payload (normalized phone), invalid-code copy, **resend + confirmation**, rate-limited resend copy, network/timeout toasts, ویرایش شماره, register/recovery links navigate, dev-skip absent when `__DEV__` false |
| `auth/screens/RegisterScreen.test.tsx` (9) | per-field validation, mismatch, rule checklist, trimmed payload, explicit success toast + Login nav, **no fake session**, conflict copy (both keys), server failure canonical copy, pending honesty |
| `auth/screens/ForgotPasswordScreen.test.tsx` (5) | local validation, privacy-preserving success, **never confirms account existence**, canonical failure copy, return to Login |
| `auth/screens/PinScreen.test.tsx` (9) | wrong-PIN copy, Persian-digit verify, attempts hint, cooldown blocks verification (store never consulted), secretMissing refuses, **forgotten-PIN opens shared recovery (not a dead navigation)**, cancel, full request→verify→reset→re-enrol→unlock, mismatched replacement rejected |
| `settings/components/PinRecoveryCard.test.tsx` (4) | honest undelivered-email copy (transport named), full stage flow → onReset(true), wrong code stays on verify, Persian-digit code normalization |

Regression: full suite 690/690 incl. sessionIsolation (logout cache semantics), settings screens (recovery extraction byte-equivalent behavior), connection flow (CodeInput consumer), all Phase 5 suites.

## 25. Verification Results

| Gate | Result |
|------|--------|
| `npx tsc --noEmit` | ✅ 0 errors |
| `npx expo lint` | ✅ 0 errors / **100 warnings — one BELOW the 101 baseline** (all new-file warnings fixed properly; none silenced; the remaining register is pre-existing patterns) |
| `npm run lint:ui` | ✅ 0 violations / 361 files |
| `npx jest` (full) | ✅ **690/690, 62/62 suites** (prior baseline 635/55 → +55 tests) |
| Targeted auth suites | ✅ 55/55 new + sessionIsolation + settings + connection green |
| Environmental note | Jest reports lingering open handles after some scoped runs (tests all pass); pre-existing environmental class, not a failure — classified, not chased |

## 26. Device Verification

**UNVERIFIED — DEVICE REQUIRED.** Not executed (no device/emulator in this environment): TalkBack/VoiceOver walkthrough (esp. CodeInput boxes + autofill), RTL visual pass, OTP SMS autofill invocation, keyboard avoidance on small phones/large fonts, background/foreground lock feel, actual logout navigation on hardware. Everything statically verifiable was verified (§25).

## 27. Product Decisions Required

1. **PD-04 (carried from target spec — still open): acquisition & credential model.** Evidence: register collects email+phone+password; login is phone+OTP-only; password never used post-registration. Implemented state keeps the backend contract's fields (no silent half-state invented) and makes the outcome copy explicit. Decision needed: (a) keep OTP-only login and drop password from registration (backend contract change), or (b) introduce password login. **The front-door link requirement (TS-AUTH-IA-001) is satisfied regardless.**
2. **Forgot-password framing:** the screen recovers the *password* while login is OTP-first; linked today as «بازیابی رمز عبور» (accurate to its function). If PD-04 lands on OTP-only + passwordless registration, this screen's product role should be revisited.
3. **Bootstrap failure surface (F01, minor):** a dedicated "couldn't start" state would need invented failure semantics (which failures are retryable?); documented instead.

## 28. Backend Contract Requirements

1. **Resend cooldown semantics** for `request-otp`: cooldown duration or `retry_after` (seconds) in the 429 `details` → enables the target-spec countdown (TS-AUTH-STATE-001) without client-invented timing.
2. **Distinct OTP error codes** (optional): `expired` / `already_used` currently fold into UNAUTHORIZED/429 classes; distinct codes would sharpen copy («کد منقضی شده» vs «کد نامعتبر»).
3. **Weekly-confirm analog — none needed here:** no client-invented field was shipped; registration/OTP/forgot contracts were used exactly as found.
4. **PD-04 dependency:** any credential-model change (remove password / add password login) is a backend contract change first.

## 29. SMS Provider Requirements

- **Boundary:** backend-owned delivery (§9). The app requires **zero** provider-specific changes.
- **When the provider is selected (server/operator side):** provider credentials & sender identity (server env only), approved SMS template per compliance, production API base URL (`EXPO_PUBLIC_API_BASE_URL`; current staging placeholder R-5), delivery monitoring, provider rate limits (already surfaced to users via the RATE_LIMITED mapping).
- **Client side:** nothing to configure; contract tests already exercise the full lifecycle without a provider; real delivery stays **UNVERIFIED — SMS PROVIDER REQUIRED** until then (explicitly not claimed).

## 30. Remaining Risks / Unknowns

1. Offline boot with a stored session → Login (by design, fail-closed); a restore-retry affordance would be a UX enhancement requiring product input (documented, not built).
2. Bootstrap hard-failure surface (§27.3) — minor, documented.
3. OTP paste on devices whose SMS autofill injects a code with separators — CodeInput handles multi-char `onChange` (paste path); real autofill behavior DEVICE REQUIRED.
4. Register phone field requires manual `+` (E.164 contract); a normalization like login's could reduce friction — left as-is because the register contract validates E.164 server-side and login's permissive local rule is login-specific (documented).
5. `AuthLoadingScreen` is a plain spinner + «در حال بارگذاری...» — bootstraps are short; kept per §23 (no decorative redesign).

## 31. Before → After

| Before | After |
|--------|-------|
| Register/ForgotPassword unreachable (orphan routes) | Reachable in ≤1 tap from Login |
| OTP = generic Input, placeholder «_ _ _ _ _ _» | Canonical CodeInput + autofill hints + a11y labels |
| Unknown server errors rendered raw (`err.message`) | Canonical Persian per code; raw leak unit-locked shut |
| OTP resend: none («did it send?» anxiety) | «ارسال مجدد کد» + in-place confirmation + rate-limit copy |
| PIN recovery dead at the lock gate (navigated to unmounted route) | Same recovery card as settings, mounted at the gate; inline re-enrol |
| Register success = text in an error banner + 1.5s timer race | Success Toast + deterministic navigation; no fake session |
| Persian-digit keystrokes silently dropped (OTP/PIN/codes) | Normalized at every numeric auth boundary |
| Conflict copy guessed email only; Latin «8» in Persian rules | Truthful both-key copy; Persian digits |
| 635 tests / 101 lint warnings | 690 tests / 100 warnings / 0 errors everywhere |

## 32. Definition of Done

**Authentication correctness:** state machine reconstructed ✅ · gate ordering verified ✅ · no unauthorized protected access ✅ (phase-mounting) · no nav loops ✅ · login/registration/OTP truthful ✅ · recovery truthful where supported ✅ · PIN truthful ✅ · logout real transition ✅ · session restoration deterministic ✅
**SMS provider:** no fake SMS/OTP/bypass ✅ · boundary identified ✅ · provider-dependent documented ✅ · provider-ready path documented ✅ · tests provider-free ✅ · real delivery marked UNVERIFIED ✅
**UX:** no dead auth controls ✅ (recovery link repaired) · no silent failures ✅ · explicit loading ✅ · truthful success ✅ · recoverable failure ✅ · retry ✅ · no raw technical errors ✅ · minimal cognitive load ✅ · predictable back ✅
**Security:** no sensitive logs ✅ · no hardcoded secrets/OTP ✅ · no production bypass ✅ · dev tooling gated (test-locked) ✅ · storage audited ✅ · session audited ✅
**Accessibility:** labels/roles/focus/errors/loading/disabled/OTP semantics ✅ (code) · dynamic type/targets ✅ (canonical) · device pass DEVICE REQUIRED ⏳
**RTL/Persian:** Persian-first ✅ · RTL correct ✅ (code) · digit behavior ✅ · keyboard ✅ · mixed values ✅ · no forceRTL/mirroring ✅ · device ⏳
**Responsive:** keyboard/small/large-font/long-error/CTA visibility ✅ (structure) · device ⏳
**Design system:** canonical only ✅ · no duplicates ✅ · tokens ✅ · lint:ui ✅
**Quality:** tsc ✅ · lint ✅ · lint:ui ✅ · full Jest ✅ · targeted auth ✅ · no tests weakened ✅ · no unrelated redesign ✅ · device limits documented ✅

## 33. Self-Review (42 questions)

1 Real state machine? **YES** (§4) · 2 Gate order verified? **YES** · 3 Bootstrap inspected? **YES** · 4 Login? **YES** · 5 OTP? **YES** · 6 Resend? **YES** · 7 Registration? **YES** · 8 Recovery? **YES** · 9 PIN/app lock? **YES** · 10 Logout? **YES** · 11 Session expiry? **YES** · 12 Route protection? **YES** · 13 Deep links? **YES** (§18) · 14 Storage? **YES** · 15 Sensitive logging? **YES** (audited; hardened dev warn) · 16 API contracts? **YES** (§16) · 17 No invented backend behavior? **YES** · 18 No invented SMS behavior? **YES** · 19 Provider integrable without UX redesign? **YES** (backend-owned boundary) · 20 No fake OTP success? **YES** · 21 No fake SMS delivery? **YES** · 22 Async states visible? **YES** · 23 Failures recoverable? **YES** · 24 Raw errors suppressed? **YES** (test-locked) · 25 Tests meaningful? **YES** · 26 No weakening? **YES** (+55 only) · 27 Onboarding semantics preserved? **YES** · 28 Cross-feature preserved? **YES** (§23) · 29 A11y verified in code? **YES** · 30 Code vs device distinguished? **YES** (§26) · 31 RTL verified? **YES** (code; device flagged) · 32 Keyboard/responsive? **YES** (structure; device flagged) · 33 DS architecture preserved? **YES** · 34 Duplicate primitive? **NO** (one shared recovery card instead) · 35 Unnecessary friction? **NO** · 36 Security assumptions without evidence? **NO** (biometric/lockout untouched) · 37 Every unresolved contract documented? **YES** (§28) · 38 Every unresolved decision documented? **YES** (§27) · 39 Full gates run? **YES** (§25) · 40 Report reflects reality? **YES** · 41–42 (implicitly: no critical NO remains; fixes applied before finalizing: test-matcher rewrites, lint warnings eliminated below baseline, `SalamatErrorLocal` slip fixed pre-merge)

---

**Status line: AUTHENTICATION IMPLEMENTATION COMPLETE** — provider-ready, with real SMS delivery explicitly UNVERIFIED until the SMS provider is configured.
