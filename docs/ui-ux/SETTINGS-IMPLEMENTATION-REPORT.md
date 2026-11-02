# SETTINGS — IMPLEMENTATION REPORT (Prompt 13)

## Update — 2026-11-02 (current UI)

- Settings uses the compact profile surfaces and consistent rows throughout. Destination icons/controls are **physically left**, while Persian labels and right-pointing disclosures are **physically right**, including when the device layout is RTL. The settings-only fixed direction does not change the profile hub.
- The hub and all seven detail pages use `MedicationSelectionHeader`, the same header and back control as medication selection and the reminder wizard. Every settings switch reuses the wizard's `AnimatedSwitch`, including its checked/disabled semantics, haptics, reduced motion and minimum touch target.
- Decorative row subtitles are omitted. Selected values and device states remain visible beside their labels; important consent descriptions, biometric unavailability, notification delivery limits and other warnings remain visible as group notes, footers or state rows. Descriptions are also available to screen readers.
- The app tab bar is hidden on the settings hub and its detail screens when entered from either Profile or Treatment, and returns on leaving settings. Both stacks host the shared details so the treatment entry can navigate without changing tabs; screens retain the device's bottom safe area.
- Appearance preferences remain device-local and persisted. Senior mode still enables larger targets and reduced motion; its preview is non-interactive rather than a no-op button.
- The notification screen still reports the actual device state but does **not** request notification permission during development; reminder creation remains independent of permission. See `docs/TEMP_DISABLED_NOTIFICATIONS.md`.
- Layout and navigation are covered structurally in light/dark themes and simulated RTL/LTR, including real nested stack transitions. Real-device visual, screen-reader, dynamic-type and OS-notification checks are still required.

The historical descriptions and test counts below predate this update and do not override it.

Refinement of the existing (healthy) Settings surface. Mandate: preserve the architecture,
resolve **PD-10** (HealthConnect capability truth), improve clarity/hierarchy/truthfulness.
Discovery-first; every claim grounded in the source tree.

---

## 1. Executive Summary

Settings was audited end-to-end (hub + 7 sub-screens + `SettingsControls` + stores +
`deviceState` + `healthAdapter` + PIN crypto + backend endpoints) and confirmed **healthy**
— exactly as the audit and target-spec recorded. The refinement is deliberately small:

1. **PD-10 resolved** (not blocked): the health-connections entry now tells the truth at
   the hub itself — the row carries an honest «در این نسخه غیرفعال» badge because this
   build compiles no native health SDK (§8). The sub-screen's already-truthful
   state-reporting model is preserved unchanged.
2. **Semantic grouping**: the four-row «حساب و امنیت» catch-all was split into
   «حساب و امنیت» (security + data) and «دسترسی‌ها و اتصال‌ها» (privacy/consents +
   health connections) — the target IA's semantics, no new screens, no new navigation.
3. **Meaningful icons**: the placeholder icons that actively lied about their rows
   (a `ChevronLeft` on the data row, a `Sun` on health connections, a `Check` on
   security, a `Moon` on notifications, a generic `Settings` on privacy) became
   semantic ones (`LockKeyhole`, `Database`, `HeartPulse`, `ShieldCheck`, `Bell`) —
   all existing lucide glyphs, zero new primitives.

**No** control was moved across owners, **no** screen was split, **no** claim was added,
**no** test was weakened. Gates: `tsc` 0 · eslint 0e+34w (baseline) · `lint:ui` 0 ·
jest **857/857** (85 suites; one pre-existing `progressFlowScreens` flake reproduced once
in the full run and passed on immediate re-run — unrelated files untouched, as recorded in
prior phases).

## 2. Current State (before)

- **Hub** (`SettingsHubScreen`, reached from Treatment gear AND Profile hub — coherent
  double entry, UX-050 INFO): groups نمایش / یادآوری / حساب و امنیت / معرفی, rows with
  real state badges (export quota in Persian digits, PIN on/off, sync error) read from the
  same endpoints the sub-screens write.
- **Sub-screens:** Appearance (theme/elder/contrast/motion — local store),
  Preferences (timezone/clock/units/language/policy — server-backed, optimistic with
  rollback + 409 «changed elsewhere» handling), Notifications (channels/categories/style —
  server-backed, same pattern), Security (PIN enroll/disable/recover; PBKDF2 device hash +
  server-side failure counters/cooldown; biometric switch truthfully disabled by
  `describeDeviceLimitation`), Consents (server purposes, versioned, document links),
  Data export/erase (quota, CSV request, email-code erasure with confirm phrase),
  HealthConnect (see §8).
- **Machinery:** canonical `SettingsControls` (`SettingsGroup/Row/SwitchRow/SelectRow/
  StateRow/Note` on Dialog pickers); `settingsStore` (device-local vs account snapshot,
  sync/lastError); `deviceState.readDeviceSettings()` — the honest OS probe whose `null/
  false` results are what keep screens from faking.
- **Tests:** 13 hub/appearance/notifications/security/consents tests + lib tests
  (`format`, `healthAdapter`, `measurementUnits`, `pinCrypto`, `notificationPipeline`).

## 3. Target State (after)

Same architecture, sharpened semantics:

```
تنظیمات
├─ نمایش                → تم و ظاهر · تنظیمات برنامه
├─ یادآوری              → اعلان‌ها و یادآورها
├─ حساب و امنیت         → امنیت و ورود (قفل/پین) · حساب و داده‌های من (خروجی/حذف)
├─ دسترسی‌ها و اتصال‌ها  → حریم خصوصی و رضایت‌نامه‌ها · اتصال‌های سلامت [در این نسخه غیرفعال]
└─ معرفی                → معرفی YARA (only if a real referral link is configured)
```

Every row: state badge from real state, semantic icon, truthful hint, canonical routing.

## 4. Settings IA

Grouping now follows product responsibility, not accumulator habit: **behavior** (نمایش/
یادآوری), **account & security** (what protects and what the account holds), **access &
connections** (what the user has granted / could connect), **growth** (معرفی, env-gated).
No section was added that lacks a capability; nothing exists that the backend/device
contracts do not support.

## 5. Account/Profile Boundary

Preserved and verified: Settings owns app behavior + device/app permissions + connection
*status* surfacing; identity, profile editing, account lifecycle, session logout, and
privacy/data operations stay in Account/Profile (the hub's «حساب و داده‌های من» row is a
route to the existing `Settings.Data` surface — data export/erasure lives in Settings by
the Prompt-10 boundary decision and was not moved). No duplication exists in either
direction.

## 6. Permission Architecture

- **Notification permission:** read via `expo-notifications.getPermissionsAsync` with
  `null` on any doubt — rendered as *state* + «تنظیمات سیستم» hand-off, never as a
  self-flippable toggle. Preserved.
- **Exact alarms / battery optimisation:** not exposed by the installed SDK surface —
  stay `null` with the honest «در این نسخه خوانده نمی‌شود» lines. Preserved.
- **Biometric:** `expo-local-authentication` not installed → `false` + explicit
  limitation copy on the disabled switch. Preserved.
- No new permission type, no OS-settings claim beyond `Linking` to system settings which
  the app already performs.

## 7. PIN/Security Architecture

Unchanged by design: device-side PBKDF2+salt hash (never sent to the server),
server-side metadata (existence, failure counters, `locked_until`), email-code recovery
(destroys — never reveals — the PIN), cooldown countdown with visible seconds, truthful
copy about what wiping the app does and does not reset. The Prompt-10 truthful logout
accounting lives in Account, not here. Nothing was weakened or bypassed; the discover
pass found no defect.

## 8. PD-10 HealthConnect Decision

- **Actual capability:** none on this build. No Health Connect / HealthKit native SDK is
  compiled in (`deviceState.ts`: `healthConnectorAvailable: false` by construction; the
  adapter seam `healthAdapter.ts` has no registered provider). The server contract
  (`healthConnectors / reportHealthConnector / disconnectHealthConnector`) stores what the
  device reports and can delete previously synced observations.
- **Current claim (before):** already honest — the screen never claims sync; its states
  are the server's real enum including `unavailable_on_build`/`SDK_NOT_INSTALLED`; its
  note states «هیچ داده‌ای همگام نمی‌شود». **Gap:** at hub level the row gave no signal,
  so a user could enter expecting an integration (the audit's exact UX-051 worry).
- **Target claim:** the truth is visible *before* entry; inside, the screen remains a
  state-reporting/connection-management surface (register unavailability, disconnect +
  cleanup), not a data-viewing or sync surface.
- **Implementation change:** truthful hub badge «در این نسخه غیرفعال» driven by the same
  device probe (both states test-locked); hub group renamed to the semantic
  «دسترسی‌ها و اتصال‌ها»; icon `Sun`→`HeartPulse`. Sub-screen copy/behavior: unchanged
  (verified truthful).
- **Verification:** 2 new hub tests (badge present on this build; absent when the probe
  reports an SDK-equipped build, simulated at `readDeviceSettings` — the same place a real
  build's truth originates) + existing `healthAdapter` tests.

## 9. UX Improvements

- Hub scan order now matches mental categories; the four-row catch-all that mixed account
  security with access grants is gone.
- The health row answers «الان چه دارم؟» before navigation (state badge), eliminating the
  only hub row whose truth required opening it.
- No control-wall risk introduced: the hub remains 4 compact groups + env-gated referral;
  sub-screen row counts unchanged.

## 10. Visual Improvements

Phase-3 language untouched; the only visual deltas are the five semantic icons and the
group split — both reuse existing primitives/tokens (`SettingsRow` icon slot, badge slot,
`SettingsGroup` separators). No new colors, radii, or shadows.

## 11. Accessibility

Preserved wholesale (rows expose roles/labels/states via `SettingsControls`; switches
carry label+state+purpose; Dialog pickers are the canonical overlay). The new badge is a
text chip — status by text, not color-only. **DEVICE VALIDATION REQUIRED** remains for
screen-reader traversal/dynamic type on hardware.

## 12. RTL/Persian

Persian-first copy throughout; the two new strings («دسترسی‌ها و اتصال‌ها»، «در این نسخه
غیرفعال») are test-locked; hand-mirrored RTL foundation untouched; icons are semantic,
not directional (the only directional glyph removed — `ChevronLeft` on the data row — was
decorative misuse).

## 13. Responsive Behavior

No layout-system changes; hub remains `Screen`+`ScrollView` with token spacing. Small
phones/large text: **DEVICE VALIDATION REQUIRED** (unchanged risk profile from Phase 4).

## 14. Tests

- **Added (2):** PD-10 hub tests described in §8, inside the suite conventions
  (`renderScreen`, store seeding, probe spy with restore — no cross-test leakage).
- **Preserved:** all 13 prior settings tests green unchanged (the routing test still
  passes — regrouping did not change any navigation target); all lib suites untouched.
- **No test weakened or deleted.**
- **Gates (exact):** `npx tsc --noEmit` → 0 · `npx expo lint` → 0 errors, 34 baseline
  fixable warnings · `npm run lint:ui` → 0 violations · full `jest` → **857/857 (85
  suites)**; one `progressFlowScreens` flake appeared in the first full run (the suite
  passes standalone and in the confirmatory full run — pre-existing R-4 flake, files
  untouched by this phase).

## 15. Device Validation

**VERIFIED (code/test level):** all §14 behaviors.
**UNVERIFIED — DEVICE VALIDATION REQUIRED:** notification-permission probe on real OS,
system-settings hand-off, PIN entry keyboard/RTL on hardware, biometric limitation copy
rendering, large-text/small-phone layout, HealthConnect screen on an SDK-equipped build.

## 16. Remaining Blockers

1. **PD-12-adjacent (not this phase):** deep-link scheme unification — untouched.
2. Health integration remains a **roadmap** item: when an SDK build ships, the badge drops
   automatically (probe-driven) and the screen's existing states cover it; no further
   client work is required by design.
3. Nothing else — no decision in this phase's scope remains open.

## 17. Files Changed

- `src/features/settings/screens/SettingsHubScreen.tsx` — semantic groups, semantic icons,
  truthful PD-10 health badge, device selector.
- `src/features/settings/settingsScreens.test.tsx` — +2 PD-10 tests.
- `docs/ui-ux/SETTINGS-IMPLEMENTATION-REPORT.md` — this report.

## 18. Final Verdict

The healthy architecture is preserved (single hub, canonical controls, intact PIN and
permission machinery, no duplicated owners); PD-10 is resolved with evidence and is now
user-visible truth at the hub; clarity/hierarchy/icon semantics improved with two strings
and one regrouping; product truth maintained everywhere; all gates green.

SETTINGS IMPLEMENTATION COMPLETE
