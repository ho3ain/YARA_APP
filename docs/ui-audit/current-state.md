# YARA UI/UX Current State Audit

> **Phase 0 / Phase 1 — Current State Report.**
> This document describes **what exists today** in the `salamat_patientApp` repository (product name: **YARA / سلامت**).
> It is a forensic, evidence-based audit. **No redesign, no recommendations, no code changes.**
> Every finding is tagged: **[OBSERVED]** (directly confirmed in the repo), **[INFERRED]** (strongly suggested, not confirmed), or **[UNKNOWN]** (cannot be determined from the repo).
> Audit date: 2026-09-07 · Branch: `main` · HEAD: `d5f3fe7` ("feat(content): make journeys startable from the app, and pin session isolation")

---

## 0. Executive Summary

YARA is a **Persian-first, patient-facing medication/treatment-tracking app** built with **Expo SDK 54 / React Native 0.81 / TypeScript (strict)** and **React Navigation v7** (not Expo Router, despite the dependency). It is a **feature-rich, domain-driven codebase** (~46k LOC of TS/TSX outside tests, 49 test files) organized by feature (`src/features/*`) with a shared UI layer (`src/components/*`) and a **real, semantic, dual-theme token system** (`src/constants/*` + `src/theme/*`).

**What exists and is strong [OBSERVED]:**

- A centralized **primitive token set**: color ramps (primary/success/warning/error/neutral), a 5-level type ramp with explicit line-heights, a numeric+named spacing scale, radius scale, cross-platform shadow tokens, motion durations, z-index scale, icon sizes, and accessibility minimums (`src/constants/`).
- A **semantic theme layer** (`AppTheme`) with light and dark variants mapping primitives → background/text/border/action/status roles — including **health-specific status roles** (`taken`, `upcoming`, `missed`, `pending`, `expiringSoon`) (`src/theme/types.ts`, `light.ts`, `dark.ts`).
- A **display-preset engine** that applies accessibility modes (senior type ramp ×1.14, icon ×1.2, touch target 56, high-contrast promotion, reduce-motion zeroing) to the theme object itself so every screen obeys them (`src/theme/displayPresets.ts`).
- A small set of **high-adoption shared primitives**: `AppText` (~630 usages), `Spacer` (~90), `Button` (~89), `AppIcon` (~84), `Card` (~45), `Screen` (33 files), `Header` (31 files).
- A **single route contract** (`src/navigation/routes.ts`) with a store-driven phase machine in `RootNavigator` (loading → auth → pin → onboarding → main).
- Meaningful **UI test coverage** for screens (profile hub, settings, progress dashboard, content screens, medication wizard, bottom tabs).

**What is fragmented or broken [OBSERVED]:**

- **Two of everything** in several layers: two icon systems (AppIcon/lucide 84 usages vs. raw Ionicons 66 usages in 33 files), two screen-shell systems (`Screen` wrapper vs. raw `SafeAreaView` in 23 files, mostly Today/Support/Treatment), two bottom-sheet systems (`@gorhom/bottom-sheet` in 2 components vs. 10+ hand-rolled `Modal` sheets), two Jalali date utilities, two color systems for charts (`progressPalette.ts` duplicates the token palette with its own light/dark values), and alias folders that keep a resolved duplication alive (`reminder/components/fields/*` re-exports `forms/ui/fields/*`).
- **Systemic no-op / broken code paths**: `theme.colors.primary` (a path that does not exist on `AppTheme`) is used 10+ times for loaders/icons → resolves to `undefined`; `AppText` receives a `weight` prop it does not implement in **83 call sites across ~35 files** → intended emphasis silently not applied; `TreatmentHeader` passes `name=` to `IconButton` whose prop is `icon` → the settings gear never renders.
- **Typography identity is not real yet**: tokens reference `Vazirmatn`/`Inter`, but `loadFonts()` is an empty stub (`src/app/bootstrap/fonts.ts`) and there are **no font files in the repo** (only `assets/images/icon.png`) → actual rendered font is whatever the runtime falls back to [runtime behavior: UNKNOWN / requires verification].
- **Mock data ships in a main tab**: Treatment's measurement/activity/mood sections render from `treatmentMockData` (`TreatmentScreen.tsx`), only medications are real.
- **Hardcoded values bypass tokens at scale**: ~297 raw padding/margin/gap numbers, ~83 raw `borderRadius` values (values 4–40 in inconsistent steps), ~34 raw `fontSize` values, plus hardcoded hexes in screens (avatar palette `#3B82F6/#22C55E/#F97316/#8B5CF6/#EC4899` — three of which don't exist in the token palette at all).
- **Dead/empty artifacts**: six 0-line component files (`components/common/Avatar|Divider|ListItem|SectionTitle`, `feedback/Skeletion.tsx`, `layout/SafeAreaLayout.tsx`), an empty `utils/rtl.ts`, plus orphan screens/components (`AccountHomeScreen` 262 lines, `DevScreen`, `MedicationTargetSelectionScreen`, `PersonSwitcher` + account `PersonPickerSheet`) and ~8 unused UI dependencies (moti, nativewind+tailwindcss, chart-kit, expo-router-as-router, react-hook-form+zod+resolvers, expo-symbols, datetimepicker-in-code, clsx/tailwind-merge).
- **RTL is manual, not structural**: the app never calls `I18nManager.forceRTL`; mirroring is done by hand with `flexDirection: "row-reverse"` (76 occurrences) and `textAlign: "right"`/`writingDirection` (83 occurrences), while logical properties are barely used (`marginStart/End` 5, `paddingStart/End` 0 vs. `marginLeft/Right`+`paddingLeft/Right` 36). Some surfaces are mirrored (tab bar, cards, headers), others are not (TodayHeader icon order) → mixed mental model.

**Design-system maturity: LEVEL 2 — Component library (with a strong LEVEL 3 token core that is inconsistently consumed).** Scores and evidence in §29.

---

## 1. Audit Scope

- **Repository audited:** `salamat_patientApp` (the YARA patient app). The other three repos (`salamat_backend`, `salamat_panel`, `temporary_workspace`) were **not** in scope beyond confirming which repo is the YARA app.
- **Method:** static repository inspection only — file tree, configs, navigation declarations, token/theme files, all screen files, component files, and grep-based cross-cutting analysis (colors, spacing, RTL, a11y, states, duplication). No app was run; no simulator/device testing; no Figma; no external research (per instructions).
- **Read-only guarantee:** the only file created for this audit is `docs/ui-audit/current-state.md`. No source, config, dependency, or navigation file was modified. Nothing was committed or pushed.

---

## 2. Repository & UI Architecture

**Top-level layout [OBSERVED]:**

```
salamat_patientApp/
├── app.json                  # Expo config (name "patiennt-app", version 1.211.12)
├── index.js                  # registerRootComponent(App) → src/app/App
├── jest.config.js / jest.setup.js
├── eslint.config.js
├── assets/images/icon.png    # the ONLY asset in the repo (no fonts, no illustrations)
└── src/
    ├── app/                  # App shell: providers, bootstrap, navigators wiring, offline, state (zustand stores)
    ├── components/
    │   ├── ui/               # 13 design-system primitives (AppText, Button, Card, Input, ...)
    │   ├── common/           # 4 files — ALL EMPTY (0 lines)
    │   ├── feedback/         # EmptyState, ErrorBanner, ErrorState, LoadingState + Skeletion.tsx (EMPTY)
    │   └── layout/           # Header, Screen + SafeAreaLayout.tsx (EMPTY)
    ├── config/               # api/app/env/referral/support config, version
    ├── constants/            # ← TOKENS: colors, typography, spacing, radius, shadows, borders, motion, layout, icons, accessibility
    ├── dev/DevScreen.tsx     # dev playground — NOT mounted anywhere [OBSERVED orphan]
    ├── features/             # 13 feature packages: account, auth, connection, content, notifications, pro, progress, reminder, settings, support, today, treatment
    ├── hooks/                # useDebounce, useKeyboard, usePrevious
    ├── lib/                  # api client + endpoints, settings, storage
    ├── navigation/           # routes.ts, types.ts, mainTabs.ts, navigationRef, 9 navigators
    ├── shared/calendar/      # jalaliDate.ts, calendar.types/constants (second Jalali implementation)
    ├── theme/                # ThemeProvider, light, dark, types, displayPresets, useAppTheme/useTheme/useThemeMode
    ├── types/                # medication types
    └── utils/                # digits (Persian numerals), jalaali (first Jalali impl), format, number, phone, platform, rtl.ts (EMPTY), ...
```

**Architecture pattern [OBSERVED]:** feature-sliced UI, each feature owning `screens/`, `components/`, `hooks/`, `state/` or `model/`, `types/`, `constants/`. Cross-feature composition happens through navigation (`navigationRef`) and direct imports (e.g. Today renders `features/content/components/TodayContentSection`).

**App entry chain [OBSERVED]:** `index.js` → `App.tsx` → `AppProviders` (GestureHandlerRootView → SafeAreaProvider → QueryClientProvider → ThemeProvider → children + `<Toast />`) → `AppBootstrap` (spinner while bootstrapping; mounts `SystemNavigationBarController` which **hides the Android navigation bar entirely**) → `AppNavigator` (NavigationContainer + theme sync + deep links) → `RootNavigator`.

**README accuracy [OBSERVED]:** `README.md` is the default Expo/CRA-era template and claims "file-based routing" via Expo Router — **this is false for the actual code** (Expo Router is installed but unused; routing is React Navigation).

---

## 3. Technology & UI Stack

| Concern | Technology | Evidence / Notes |
|---|---|---|
| Framework | Expo SDK ~54.0.37, React Native 0.81.5, React 19.1.0 | `package.json`, `app.json` (newArchEnabled, edgeToEdge) |
| Language | TypeScript, `strict: true`, alias `@/*` | `tsconfig.json` |
| Navigation | `@react-navigation/native` v7 + `native-stack` + `bottom-tabs` | `src/navigation/*` |
| Routing (declared) | `expo-router` ~6.0.24 | **installed, never imported in `src/`** [OBSERVED] |
| Styling | `StyleSheet.create` + inline style objects, theme-aware via `useAppTheme()` | everywhere |
| CSS-in-RN alternatives | `nativewind` + `tailwindcss` + `tailwind-merge` + `clsx` | **installed; 0 `className` usages; no `tailwind.config.js`/`babel.config.js`/`metro.config.js`/`global.css` in repo** → not configured [OBSERVED] |
| State | Zustand v5 (auth, account, pin, settings, pro, medicationWizard, reminderDraft, progress stores) + TanStack Query v5 | `src/app/state/*`, `src/features/*/state|hooks` |
| Forms | **Manual `useState` + local validators** (e.g. `LoginScreen.tsx`, `RegisterScreen.tsx`) | `react-hook-form` + `zod` + `@hookform/resolvers` **installed but 0 imports** [OBSERVED] |
| Animation | Reanimated (indirect via @gorhom/bottom-sheet), RN `LayoutAnimation` (FAQAccordion) | `moti` **installed, 0 imports** [OBSERVED] |
| Icons | lucide-react-native (via `AppIcon`) **and** `@expo/vector-icons` Ionicons (direct) — two coexisting systems | §22 |
| Charts | **Custom SVG chart renderers** on `react-native-svg` (`progress/components/charts/renderers.tsx`) | `react-native-chart-kit` **installed, 0 imports** [OBSERVED] |
| Sheets | `@gorhom/bottom-sheet` (2 components) + RN `Modal` (10+ components) | §17 |
| Toast | `react-native-toast-message` v2, **no custom `toastConfig`** → default iOS/Android styling | ~10 files call `Toast.show` |
| Date/Time | Custom Jalali calendar + custom clock-face time picker + wheel pickers (all hand-built) | `reminder/components/calendar|time-picker|dose-picker`; `@react-native-community/datetimepicker` **installed + declared as Expo plugin but 0 imports in `src/`** [OBSERVED] |
| Haptics | `expo-haptics` — **only** in `PinScreen.tsx` (dynamic import, settings-gated) | 1 file |
| Camera/QR | `expo-camera` + `expo-qrcode-scanner` dep + `react-native-qrcode-svg` | connection feature |
| Images | `expo-image` (ContentCoverImage only) | content feature |
| PDF/Share | `expo-print` + `expo-sharing` | ProgressExportPdfScreen |
| Fonts | **None loaded.** `loadFonts()` stub returns true; `expo-font` installed but unused | `src/app/bootstrap/fonts.ts` |
| i18n | **No i18n framework.** Persian strings hardcoded; `EXPO_PUBLIC_APP_NAME` white-label escape hatch | `.env.example`, `src/config/version.ts` |
| Testing | jest-expo + @testing-library/react-native — **49 test files** incl. screen tests | `*.test.tsx` across features |

**Version stamp [OBSERVED]:** app version `1.211.12` (`app.json`/`package.json`).

---

## 4. Navigation Architecture

**[OBSERVED] Full structure from code:**

```
NavigationContainer (theme-synced, linking: salamat:// + exp://, deep link "today/reminder/:occurrenceId")
└── RootNavigator — native-stack, headerShown:false, re-keyed per phase
    ├── phase "loading"    → Root.Loading    = AuthLoadingScreen
    ├── phase "auth"       → Root.Auth       = AuthNavigator
    │                                        ├─ Auth.Login    = LoginScreen (initial)
    │                                        ├─ Auth.Register = RegisterScreen
    │                                        └─ Auth.ForgotPassword = ForgotPasswordScreen
    ├── phase "pin"        → Root.Pin        = PinScreen
    ├── phase "onboarding" → Root.Account    = AccountStackNavigator (initialRoute Account.Onboarding)
    │                         + Root.CareNetwork + Root.Progress (mounted for hub reachability)
    └── phase "main"       → Root.Main       = BottomTabsNavigator (4 tabs)
                             + Root.Progress, Root.CareNetwork, Root.Content (full-screen flows)
```

**Bottom tabs (declaration order = logical Persian reading order):** امروز (Today) → پشتیبانی (Support) → درمان (Treatment) → پروفایل (Profile = AccountStackNavigator). Visual RTL order is produced by `MAIN_TAB_BAR_DIRECTION = I18nManager.isRTL ? "row" : "row-reverse"` (`mainTabs.ts:62-68`) — the app **never** calls `I18nManager.forceRTL`.

**Tab stacks:**
- `TodayStackNavigator`: Home, Calendar, ReminderDetail, MeasurementEntry, ActivityEntry, SymptomEntry, Messages (7 screens)
- `SupportStackNavigator`: Home (1 screen)
- `TreatmentStackNavigator` (23 screens): Home, Settings→SettingsHub, ItemDetail→MedicationDetail, SelectMedication, MedicationRecipient, AddCareRecipient, SelectMedicationUnit, MedicationCondition, SelectMeasurement, MeasurementConfiguration, MeasurementRecipient, SelectActivity, ActivityRecipient, SelectSymptom, SymptomRecipient + Reminder.Pattern/Details/Review + Medication wizard (Frequency, Advanced, MedicationDetails, Inventory, MedicationReview)
- `AccountStackNavigator` (17 route entries, dual-mounted as Profile tab or onboarding root): Onboarding, CreatePatient, EditPatient, CreateCaregiver, EditCaregiver, Home→ProfileHomeScreen (the hub), Details, Account.Settings→SettingsHub, Settings.Hub→SettingsHub, Settings.Appearance/Preferences/Notifications/Security/Consents/Data/Health, Pro.Landing
- `CareNetworkStackNavigator` (8): Home, Permissions, Code, EnterCode, ScanQR, Confirmation, Detail, EditPermissions
- `ProgressStackNavigator` (5): Home, Customize, ExportPdf, OnlineView, GrantedView
- `ContentStackNavigator` (5): ForYou, Article, Saved, Journeys, Journey

**Phase rules [OBSERVED]:** documented in `routes.ts` header — phase transitions are store-driven (auth/account/pin stores); screens must never `navigate()` to a phase route. Progress was deliberately moved out of the tab bar into a full-screen flow opened from the Profile hub; Content is likewise a full-screen utility flow, "not a destination that competes with the four tabs" (`routes.ts` comments).

**Headers:** all stack navigators set `headerShown: false`; every screen draws its own header (shared `Header` component or feature-local headers). No native headers anywhere. Screen-transition animations are library defaults [no custom animation options found — OBSERVED by absence].

---

## 5. Complete Screen Inventory

72 screen-component files discovered (`src/features/**/*Screen.tsx` + `src/dev/DevScreen.tsx`). Of these, **69 are mounted** (SettingsHubScreen is mounted under 3 route names; 3 files are orphans — see below). Table lists all mounted screens with their evidence-based properties.

Legend: Form = user-input form present · List = scrollable list/grid · Sheet/Modal = overlay present · St = dedicated loading/empty/error states · RTL = explicit mirroring found in file · Dark = themed via `useAppTheme` (all screens read tokens; "partial" = has hardcoded fallbacks) · Shared = uses `Screen`/`Header`/`Button` etc.

| Screen | Path (under `src/features/`) | Route | Domain | Main components | Form | List | Sheet/Modal | St | RTL | Dark | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| LoginScreen | auth/screens | Auth.Login | Auth | Screen, Input, Button, ErrorBanner, Toast | ✔ | – | – | ✔ | partial | ✔ | OTP two-step in one screen (`phone`→`otp`); dev-login hook present; manual validation |
| RegisterScreen | auth/screens | Auth.Register | Auth | Screen, Input, Button | ✔ | – | – | ✔ | partial | ✔ | PASSWORD_RULES checklist from `auth/constants/validation.ts` |
| ForgotPasswordScreen | auth/screens | Auth.ForgotPassword | Auth | Screen, Header, Input, Button | ✔ | – | – | ✔ | ✔ | ✔ | shared Header used |
| AuthLoadingScreen | auth/screens | Root.Loading | Auth | LoadingState-like spinner | – | – | – | – | – | ✔ | minimal |
| PinScreen | auth/screens | Root.Pin | Security | Screen, Input, Button | ✔ | – | – | ✔ | ✔ | ✔ | lockout cooldown, haptics (only haptics user) |
| OnboardingScreen | account/screens | Account.Onboarding | Account | Screen, AppIcon hero, Button | – | – | – | – | ✔ | ✔ | role-router to CreatePatient/CreateCaregiver |
| CreatePatientProfileScreen | account/screens | Account.CreatePatient | Account | Screen, Header, Input, Button | ✔ | – | – | ✔ | ✔ | ✔ | 242 lines |
| CreateCaregiverProfileScreen | account/screens | Account.CreateCaregiver | Account | Screen, Header, Input, Button | ✔ | – | – | ✔ | ✔ | ✔ | |
| EditPatientProfileScreen | account/screens | Account.EditPatient | Account | Screen, Header, Input, Button | ✔ | – | – | ✔ | ✔ | ✔ | |
| EditCaregiverProfileScreen | account/screens | Account.EditCaregiver | Account | Screen, Header, Input, Button | ✔ | – | – | ✔ | ✔ | ✔ | |
| ProfileHomeScreen (hub) | account/screens | Account.Home (Profile tab root) | Account | Screen, Header, ProfileIdentityCard, ProfileProgressCard, ProfileEntryRow, ProfileProCard, ProfileIdentitySkeleton | – | – | – | ✔ (skeleton) | ✔ | ✔ | 4 ranked sections; doors to Progress/Content/Settings/Pro |
| AccountDetailsScreen | account/screens | Account.Details | Account | Screen, Header | – | – | – | ✔ | ✔ | ✔ | read-only facts + exits |
| SettingsHubScreen | settings/screens | Account.Settings + Settings.Hub + Treatment.Settings | Settings | Screen, SettingsGroup/Row/* | – | list | – | ✔ | ✔ | ✔ | referral row ("معرفی YARA به یک دوست") when env set |
| AppearanceScreen | settings/screens | Settings.Appearance | Settings | SettingsControls, Choice rows | ✔ (choice) | list | – | ✔ | ✔ | ✔ | theme mode + **YARA display presets (classic/senior)** + reduceMotion/highContrast/largeTouchTargets |
| PreferencesScreen | settings/screens | Settings.Preferences | Settings | SettingsControls | ✔ | list | – | ✔ | ✔ | ✔ | units, clock format, haptics, time policy |
| NotificationSettingsScreen | settings/screens | Settings.Notifications | Settings | SettingsControls | ✔ | list | – | ✔ | ✔ | ✔ | 344 lines |
| SecuritySettingsScreen | settings/screens | Settings.Security | Settings | SettingsControls | ✔ | list | – | ✔ | ✔ | ✔ | PIN flows, 343 lines |
| ConsentSettingsScreen | settings/screens | Settings.Consents | Settings | SettingsControls | ✔ | list | – | ✔ | ✔ | ✔ | |
| DataExportScreen | settings/screens | Settings.Data | Settings | SettingsControls | ✔ | list | – | ✔ | ✔ | ✔ | 329 lines |
| HealthConnectScreen | settings/screens | Settings.Health | Settings | SettingsControls | ✔ | list | – | ✔ | ✔ | ✔ | |
| ProLandingScreen | pro/screens | Pro.Landing | Monetization | Card, Chip (ProStatusBlock, ProBenefits) | – | – | – | ✔ | ✔ | ✔ | informational only; no paywall route by design |
| TodayScreen | today/screens | Today.Home (Today tab root) | Today | SafeAreaView (raw), TodayHeader, PersianWeekCalendar, ReminderTimelineItem, TodayContentSection | – | ✔ | – | ✔ inline | mixed | partial | offline banner w/ hex fallback; invalid `theme.colors.primary` at :83; completed-section collapse |
| CalendarPerformanceScreen | today/screens | Today.Calendar | Today | SafeAreaView (raw) | – | ✔ | – | ✔ inline | ✔ | partial | invalid `theme.colors.primary` at :72 |
| ReminderOccurrenceDetailScreen | today/screens | Today.ReminderDetail | Today/Medication | SafeAreaView (raw) | ✔ (record) | – | – | ✔ | ✔ | partial | invalid `theme.colors.primary` at :119; deep-link target |
| MeasurementEntryScreen | today/screens | Today.MeasurementEntry | Today/Measurement | SafeAreaView (raw) | ✔ | ✔ | – | ✔ | ✔ | partial | |
| ActivityEntryScreen | today/screens | Today.ActivityEntry | Today/Activity | SafeAreaView (raw) | ✔ | ✔ | – | ✔ | ✔ | partial | |
| SymptomEntryScreen | today/screens | Today.SymptomEntry | Today/Symptom | SafeAreaView (raw) | ✔ | ✔ | – | ✔ | ✔ | partial | |
| MessagesScreen | today/screens | Today.Messages | Messaging | SafeAreaView (raw) | – | ✔ | – | ✔ | ✔ | partial | invalid `theme.colors.primary` at :90-133 |
| TreatmentScreen (Home) | treatment/screens | Treatment.Home (Treatment tab root) | Treatment | ScrollView raw, TreatmentHeader, TreatmentSectionCard ×4 | – | ✔ | – | ✔ inline | ✔ | ✔ | **mock data for 3 of 4 sections**; alpha-hex hack for icon chip bg |
| MedicationDetailScreen | treatment/screens | Treatment.ItemDetail | Medication | custom, I18nManager-aware RTL | ✔ | ✔ | – | ✔ | ✔ | ✔ | `direction: I18nManager.isRTL ? "rtl" : "rtl"` (both branches "rtl") at :424 |
| SelectMedicationScreen | treatment/screens | Treatment.SelectMedication | Medication | SafeAreaView (raw), search + list | ✔ (search) | ✔ | – | ✔ | ✔ | ✔ | master-data search |
| SelectMedicationUnitScreen | treatment/screens | Treatment.SelectMedicationUnit | Medication | SafeAreaView (raw) | ✔ | ✔ | – | ✔ | ✔ | ✔ | 380 lines |
| MedicationConditionScreen | treatment/screens | Treatment.MedicationCondition | Medication | SafeAreaView (raw) | ✔ | ✔ | – | ✔ | ✔ | ✔ | 453 lines |
| MedicationRecipientScreen | treatment/screens | Treatment.MedicationRecipient | Medication | SafeAreaView (raw) | ✔ | ✔ | – | ✔ | ✔ | ✔ | hardcoded avatar palette |
| AddCareRecipientScreen | treatment/screens | Treatment.AddCareRecipient | Treatment | SafeAreaView (raw) | ✔ | – | ✔ (avatar sheet) | ✔ | ✔ | ✔ | hardcoded avatar palette (#22C55E #F97316 #8B5CF6 #EC4899) |
| SelectMeasurementScreen / MeasurementConfigurationScreen / MeasurementRecipientScreen | treatment/screens | Treatment.SelectMeasurement / .MeasurementConfiguration / .MeasurementRecipient | Measurement | SafeAreaView (raw) | ✔ | ✔ | – | ✔ | ✔ | ✔ | |
| SelectActivityScreen / ActivityRecipientScreen | treatment/screens | Treatment.SelectActivity / .ActivityRecipient | Activity | SafeAreaView (raw) | ✔ | ✔ | – | ✔ | ✔ | ✔ | |
| SelectSymptomScreen / SymptomRecipientScreen | treatment/screens | Treatment.SelectSymptom / .SymptomRecipient | Symptom | SafeAreaView (raw) | ✔ | ✔ | – | ✔ | ✔ | ✔ | |
| ReminderPatternScreen | reminder/screens | Reminder.Pattern | Reminder | ReminderScreenLayout, pattern forms | ✔ | list | ✔ (pickers) | ✔ | ✔ | ✔ | shared non-medication reminder flow |
| ReminderDetailsScreen | reminder/screens | Reminder.Details | Reminder | ReminderScreenLayout, fields | ✔ | – | ✔ (pickers) | ✔ | ✔ | ✔ | |
| ReminderReviewScreen | reminder/screens | Reminder.Review | Reminder | ReminderScreenLayout | – | ✔ | – | ✔ | ✔ | ✔ | 303 lines |
| MedicationWizard{Frequency,Advanced,Details,Inventory,Review}Screen | reminder/screens/medication | Reminder.Frequency/.Advanced/.MedicationDetails/.Inventory/.MedicationReview | Medication | Wizard store + pattern forms + custom pickers | ✔ | – | ✔ (WheelPicker, TimePickerClock, DosePicker) | ✔ | ✔ | ✔ | 7-step wizard (5 mounted wizard screens); Advanced = 529 lines, Review = 444 |
| SupportScreen | support/screens | Support.Home (Support tab root) | Support | SafeAreaView (raw), FAQAccordion, channel rows | – | ✔ | – | ✔ | ✔ | partial | invalid `theme.colors.primary` at :101/:109; hex fallbacks :76/:181; Alert.alert error style |
| CareNetworkHomeScreen | connection/screens | CareNetwork.Home | Connection | Header, ConnectionListItem | – | ✔ | – | ✔ | ✔ | ✔ | |
| ConnectionPermissionsScreen / EditConnectionPermissionsScreen | connection/screens | CareNetwork.Permissions / .EditPermissions | Connection | PermissionChecklist | ✔ | ✔ | – | ✔ | ✔ | ✔ | `#fff` check icon on colored chip |
| ConnectionCodeScreen | connection/screens | CareNetwork.Code | Connection | CodeDisplay, CountdownTimer | – | – | – | ✔ | ✔ | ✔ | Toast on copy |
| EnterConnectionCodeScreen | connection/screens | CareNetwork.EnterCode | Connection | CodeInput | ✔ | – | – | ✔ | ✔ | ✔ | |
| ScanConnectionQRScreen | connection/screens | CareNetwork.ScanQR | Connection | QRScannerView (camera) | – | – | – | ✔ | – | – | camera overlay uses `#000`/`#fff` (camera context) |
| ConnectionConfirmationScreen | connection/screens | CareNetwork.Confirmation | Connection | – | ✔ | – | – | ✔ | ✔ | ✔ | |
| ConnectionDetailScreen | connection/screens | CareNetwork.Detail | Connection | – | – | – | – | ✔ | ✔ | ✔ | |
| ProgressScreen | progress/screens | Progress.Home | Progress | ProgressScreenHeader, ProgressTabs, ProgressModeSwitch, ProgressChartGrid (SVG), ProgressListView + ProgressDayHeader/ProgressEventCard, PersonSelectorBar/PersonPickerSheet, ProgressExportOptionsSheet | – | ✔ | ✔ (2 sheets) | ✔ dedicated | ✔ (charts mirrored) | ✔ | the health dashboard; read-model rendering |
| ProgressCustomizeScreen | progress/screens | Progress.Customize | Progress | Modal-based card toggles | ✔ | ✔ | ✔ (Modal) | ✔ | ✔ | ✔ | 505 lines |
| ProgressExportPdfScreen | progress/screens | Progress.ExportPdf | Progress | expo-print/share flow | ✔ | – | – | ✔ | ✔ | ✔ | person→email→month→send |
| ProgressOnlineViewScreen | progress/screens | Progress.OnlineView | Progress | Chip, code UI | ✔ | – | ✔ (RangePickerSheet, MonthPickerSheet) | ✔ | ✔ | ✔ | 562 lines; issue/redeem 6-digit share codes |
| ProgressGrantedViewScreen | progress/screens | Progress.GrantedView | Progress | read-only dashboard | – | ✔ | – | ✔ | ✔ | ✔ | redeemed share-code view |
| ForYouScreen | content/screens | Content.ForYou | Content | ContentCard list, skeletons, Toast | – | ✔ | ✔ (ContentWhyThisSheet) | ✔ dedicated | ✔ | ✔ | save/"less like this" actions |
| ArticleScreen | content/screens | Content.Article | Content | ContentBodyRenderer (explicit RTL `writingDirection`), ContentSaveButton, ContentFeedbackPanel | – | ✔ | ✔ (WhyThis) | ✔ | ✔ (per-run bidi) | ✔ | 416 lines |
| SavedScreen | content/screens | Content.Saved | Content | ContentCard list | – | ✔ | – | ✔ | ✔ | ✔ | |
| JourneysScreen | content/screens | Content.Journeys | Content | journey cards | – | ✔ | – | ✔ | ✔ | ✔ | 319 lines |
| JourneyScreen | content/screens | Content.Journey | Content | step/shelf model | – | ✔ | – | ✔ | ✔ | ✔ | 291 lines |
| **[ORPHAN] AccountHomeScreen** | account/screens | **not mounted** | Account | Header, ProfileEntryRow, PersonSwitcher | – | ✔ | ✔ (PersonPickerSheet) | ✔ | ✔ | ✔ | 262 lines; superseded by ProfileHomeScreen; zero importers |
| **[ORPHAN] DevScreen** | dev/ | **not mounted** | Dev | raw Text/theme playground | ✔ | – | – | – | – | ✔ | contains defensive `theme.spacing ?? {...}` fallbacks |
| **[ORPHAN] MedicationTargetSelectionScreen** | reminder/extentions/medication/screens | **not mounted** | Medication | – | – | – | – | – | – | ✔ | zero importers |

---

## 6. Screen Map

User-facing map of the mounted app (Persian labels as declared in code):

```
راه‌اندازی (Root phases — store-driven)
├── Loading (AuthLoadingScreen)
├── Auth
│   ├── ورود / Login (OTP دو مرحله‌ای)
│   ├── ثبت‌نام / Register
│   └── فراموشی رمز / ForgotPassword
├── Pin (قفل برنامه)
├── Onboarding (Account stack)
│   ├── خوش‌آمد / Onboarding
│   ├── Create/Edit Patient • Create/Edit Caregiver
│   └── (Progress + CareNetwork reachable)
└── Main
    ├── تب امروز / Today
    │   ├── Home (هدر + تقویم هفته جلالی + تایم‌لاین یادآورها + بخش محتوا)
    │   ├── Calendar (عملکرد)
    │   ├── ReminderDetail (deep-link target)
    │   ├── MeasurementEntry • ActivityEntry • SymptomEntry
    │   └── Messages
    ├── تب پشتیبانی / Support
    │   └── Home (تیم مراقبتی من + کانال‌ها + FAQ)
    │       └──→ CareNetwork flow (full-screen): Home • Permissions • Code •
    │            EnterCode • ScanQR • Confirmation • Detail • EditPermissions
    ├── تب درمان / Treatment
    │   ├── Home (۴ بخش: داروها/اندازه‌گیری/فعالیت‌ها/حال و علائم)
    │   ├── MedicationDetail
    │   ├── Flows: SelectMedication → Unit → Condition → Recipient;
    │   │   SelectMeasurement → Configuration → Recipient;
    │   │   SelectActivity → Recipient; SelectSymptom → Recipient; AddCareRecipient
    │   └── Reminder flow: Pattern → Details → Review
    │   └── Medication wizard: Frequency → Advanced → Details → Inventory → Review
    │       └── Settings entry → Settings hub (shared with Profile)
    └── تب پروفایل / Profile (= Account stack)
        ├── Hub (ProfileHomeScreen)
        │   ├── Edit/Create profile flows
        │   ├── Account Details
        │   ├── → Root.Progress (full-screen): Home • Customize • ExportPdf •
        │   │        OnlineView • GrantedView
        │   ├── → Root.Content (full-screen): ForYou • Article • Saved •
        │   │        Journeys • Journey   (also opened from Today)
        │   └── Pro.Landing
        └── Settings hub → Appearance • Preferences • Notifications •
            Security • Consents • Data • Health
```

---

## 7. Current Design System Overview

**[OBSERVED] A design system does exist, in three explicit layers:**

1. **Primitive tokens** — `src/constants/` (10 files, all consumed through `src/constants/index.ts`): `colors`, `typography`, `spacing`, `radius`, `shadows` (+`shadowUsage`), `borders`, `motion`, `layout`, `icons`, `accessibility`. All are `as const` objects with exported types.
2. **Semantic theme** — `src/theme/types.ts` defines `AppTheme` = `{ accessibility, isDark, colors: { raw, background, text, border, action, status }, typography, spacing, radius, shadows, icons, layout, motion }`. `light.ts` and `dark.ts` are two mappings of the same primitives into these roles. Consumption is exclusively via `useAppTheme()` (7-line hook over `ThemeProvider` context).
3. **Shared components** — `src/components/ui|feedback|layout` (~19 real components) that read only from the theme, plus feature-domain components that are supposed to compose them.

**Governance signals [OBSERVED]:** unusually strong intent comments ("One place, on purpose", "ORDER IS NOT COSMETIC", the re-export note making "duplicate copies impossible to drift apart again") — the codebase actively fights drift in places, while other places bypass it entirely (raw numbers, raw Ionicons, `progressPalette`).

**What the system does NOT have [OBSERVED by absence]:** no Storybook or component documentation; no design tokens documentation; no icon-name registry (IconName is `keyof typeof lucide` — the entire lucide surface is legal); no motion primitives (no shared transition/easing components); no formal variant/type system for composed patterns; no Figma in repo; no `docs/` directory at all (until this audit).

---

## 8. Design Tokens

### 8.1 Colors

**Primitive palette** — `src/constants/colors.ts` [OBSERVED]:

| Ramp | Values (500 step shown) | Notes |
|---|---|---|
| `primary` | **#2F6FF… precisely `#2F6BFF`** (500), 50–900 ramp | 500/600 (`#1D4ED8`) are Tailwind-blue-like; 400 is `#60A5FA`; ramp is not a single gradient family (500–700 are brand blues, rest are Tailwind blue) |
| `success` | `#22C55E` (500), 50–900 | Tailwind green values |
| `warning` | `#F59E0B` (500), 50–900 | Tailwind amber values |
| `error` | `#EF4444` (500), 50–900 | Tailwind red values |
| `neutral` | 0 `#FFFFFF`, 50 `#F8FAFC` … 900 `#0F172A` | Tailwind slate values |
| extras | `transparent`, `black #000000`, `white #FFFFFF` | |

**Semantic mapping** — `src/theme/light.ts` / `dark.ts` [OBSERVED]:

- `background.primary/secondary/surface/disabled` (light: neutral 50/100/0/100 — dark: 900/800/800/700)
- `text.primary/secondary/tertiary/disabled/inverse` (5 levels both modes)
- `border.primary/secondary/focus/error`
- `action.primary/primaryPressed/primarySoft/primaryDark/disabled` (dark mode shifts primary to 400)
- `status.success/error/warning/info` + `*Soft` variants **and health statuses**: `taken` (=success), `upcoming` (=primary), `missed` (=error), `pending` (=warning), `expiringSoon` (=warning-400 light / warning-300 dark)

**Second, parallel color system** — `src/features/progress/utils/progressPalette.ts:17-31` [OBSERVED]: its own light+dark maps — `primary: "#2F6BFF"` (matches token), `accent: "#7C3AED"` (violet — **not in the token palette**), `success: "#16A34A"` (600, not 500), `warning: "#D97706"` (600), `danger: "#DC2626"` (600), `info: "#0EA5E9"` (sky — **not in the token palette**), plus `toneColor`/`toneSoftColor`/`dataVizColor`/`seriesColors`. Dark-aware but **not derived from `constants/colors`**.

**Hardcoded colors outside the two systems** [OBSERVED]: avatar palettes `#3B82F6` (blue-500, not in palette), `#22C55E`, `#F97316` (orange — **not in palette**), `#8B5CF6` (violet — **not in palette**), `#EC4899` (pink — **not in palette**) in `AddCareRecipientScreen.tsx:75-78` and `*RecipientScreen.tsx`; fallback hexes `|| '#F59E0B'`, `|| '#3B82F6'`, `?? '#E53935'`, `|| 'red'`, `|| 'green'` in Today/Support/Messages/ReminderTimelineItem/MedicationDetail; `borderColor: 'white'` badge ring in `TodayHeader.tsx`; camera overlay `#000`/`#fff` in `QRScannerView.tsx`; `#fff` check in `PermissionChecklist.tsx:57`; alpha-suffix hack `theme.colors.action.primary + "15"` in `TreatmentScreen.tsx` and `#2F6BFF20` in `MedicationUnitSelector.tsx`.

**Usage classification:** semantic-token usage dominates components; raw-palette usage is zero (`colors.raw` never read); hardcoded hexes cluster in Today/Support/Treatment/connection-camera and progress palette. `colors.transparent/black/white` exist but are largely unused (components use semantic paths instead).

### 8.2 Typography

**[OBSERVED] `src/constants/typography.ts`:**

- Families: `persian: "Vazirmatn"`, `english: "Inter"`, `system: "System"`. **No font files exist in the repo and `loadFonts()` is a no-op stub** → the family strings are applied via `fontFamily` in `AppText`/`Input`/tab bar but the fonts are never registered. Actual on-device rendering therefore depends on runtime fallback behavior — **[UNKNOWN / requires device verification]**.
- Weights: regular 400 / medium 500 / semibold 600 / bold 700 (string numerals).
- Ramp (fontSize/lineHeight): display lg 40/52, md 32/44 · heading xl 28/40, lg 24/36, md 20/32, sm 18/28 · body lg 18/32, md 16/28, sm 14/24 · label lg 14/20, md 13/18, sm 12/16 · caption md 12/18, sm 11/16. Every ramp entry carries an explicit lineHeight — generous leading for Persian descenders.
- **Single enforcement point:** `AppText` maps 14 variant names → the ramp and always sets `fontFamily: theme.typography.fontFamily.persian` (`AppText.tsx:91`).
- **[OBSERVED] The `weight` prop is a no-op:** `AppText`'s props are `{variant, color, align, style}` — there is no `weight`. Yet `<AppText weight="…">` appears **83 times across 35 files** (today, treatment, reminder forms, support, settings tests). RN `Text` ignores unknown props → all intended emphasis changes via `weight` silently do nothing. Emphasis currently only works where callers pass `style={{fontWeight}}` or rely on the variant.
- **[OBSERVED] Bypasses:** 34 raw `fontSize:` values outside tokens (16 ×9, 22 ×5, 24 ×3, 32 ×3, plus 30/28/17/15/11/10…) in screens like `TodayHeader` (badge 10), `WheelPickerModal`, `TimePickerClock` (32 tabular-nums), `DevScreen` (28).
- Persian-specific: numerals converted with `toPersianDigits`/`padPersian`/`formatPersianNumber` (`src/utils/digits.ts`, `src/lib/settings/format.ts`); account-controlled 12/24h clock; Jalali month/day names hardcoded arrays (`PersianWeekCalendar.tsx:7-8`, calendar components); mixed-direction handled per-run in `ContentBodyRenderer` (`writingDirection: "rtl"` at container level, English drug names keep own direction); no letter-spacing tokens anywhere.

### 8.3 Spacing

**[OBSERVED] `src/constants/spacing.ts` — a scale with two vocabularies:** numeric keys `0,2,4,8,12,16,20,24,32,40,48,64` **and** named aliases `none,xxs,xs,sm,md,lg,xl,xxl,xxxl,4xl,5xl,6xl` mapping to the same values. Both vocabularies are used in the wild (e.g. `theme.spacing[16]` in Treatment vs `theme.spacing.md` in TextButton) — functionally consistent, notationally split.

**[OBSERVED] Enforcement is partial:** 297 raw numeric padding/margin/gap values bypass `theme.spacing` (concentrated in today/treatment/connection screens and reminder pickers), while `Card`, `Button`, `Input`, `Chip`, `SettingsControls`, `Spacer` are fully token-driven. `layout.ts` adds `containerPadding 16`, `screen.horizontalPadding 16`, `header.height 56`, `tabBar.height 64` — the last is **contradicted** by `BottomTabsNavigator.tsx` which hardcodes `height: 88/64` per platform.

### 8.4 Radius

**[OBSERVED] `src/constants/radius.ts`:** `none 0, xs 4, sm 8, md 12, lg 16, xl 20, 2xl 24, pill 999, full 999` (pill and full are synonyms). Canonical consumers: `Button` → `radius.lg` (16), `Card` → `radius.xl` (20), `Input` → `radius.md` (12), `Chip`/`IconButton` → `radius.pill`.

**[OBSERVED] Bypasses:** 83 raw `borderRadius:` values outside tokens — distribution: **12 ×15** (matches token md numerically but not by reference), 16 ×5, `size/2` ×4 (circles), 5/10/11/14/20/24/40 in scattered files. Notable oddballs: 40 (TimePickerClock), 14 (TodayHeader streak box 16, badge 9), day-column 12 inline in `PersianWeekCalendar`.

### 8.5 Elevation

**[OBSERVED] `src/constants/shadows.ts`:** platform-split tokens `none/xs/sm/md/lg` — iOS shadow quadruples (color `#0F172A`, opacity 0.04–0.12, radius 2–32) mapped to Android `elevation 1/2/4/8`. Plus **`shadowUsage`** — a semantic alias table (`input/segmentedControl: xs, smallCard: sm, medicationCard/floatingCta: md, modal/bottomSheet: lg`) documenting intended usage, though `medicationCard`/`bottomSheet` names are aspirational: modal sheets built on RN `Modal` do not consume `shadows.lg` [OBSERVED by absence].

**Observed elevation behavior:** `Card default` = shadows.sm, `Card elevated` = shadows.md, `outlined` = border + zero shadow; `FloatingActionButton` = shadows.md over a LinearGradient. The dominant surface treatment is actually **flat tinted backgrounds + hairline borders** (Treatment cards, ReminderTimelineItem use `background.secondary` + `border.secondary`, no shadow) — the system supports both languages.

### 8.6 Motion

**[OBSERVED] `src/constants/motion.ts`:** `fast 150 / normal 250 / slow 350` (duplicated once inside as `duration.*`), a single CSS-string easing `standard: "cubic-bezier(0.4, 0, 0.2, 1)"` (not directly consumable by RN Animated — only meaningful to web/Reanimated configs), press feedback `opacity 0.7 / scale 0.98`. `displayPresets.reduceMotion` zeroes all durations and neutralizes scale.

**Actual motion in the app [OBSERVED]:** press-opacity via `Pressable` style functions (Button 0.82, IconButton 0.72, TextButton `motion.pressed.opacity`, RowShell 0.7, ContentCard 0.92 — **five different pressed opacities**); `LayoutAnimation Presets.easeInEaseOut` in FAQAccordion; Reanimated only inside @gorhom/bottom-sheet; RN `Modal` sheets use `animationType="fade"/"slide"` defaults; navigation transitions are library defaults. `motion` tokens are barely consumed (`motion.pressed.opacity` is the only widespread use).

### 8.7 Dimensions / Breakpoints

**[OBSERVED] `src/constants/layout.ts`:** `touchTarget 44`, `containerPadding 16`, `screen.horizontalPadding/verticalPadding 16`, `safeArea.topSpacing/bottomSpacing 24`, `header.height 56`, `tabBar.height 64`, `zIndex {base 0, dropdown 10, sticky 20, overlay 30, modal 40, toast 50}`. The z-index scale exists but RN `Modal`-based overlays don't participate in it (modals render above everything regardless) — its consumers are limited [grep found zIndex referenced mainly by the token file itself].

**No breakpoints / responsive utilities exist.** `icons.ts` sizes xs14–xxl40; `accessibility.ts` adds `minReadableFontSize 12` and uniform `hitSlop 8`.

---

## 9. Component Inventory

Shared layer: `src/components/ui` (13 files), `feedback` (4 real + 1 empty), `layout` (2 real + 1 empty), `common` (4 empty). Feature domain components: 87 files across 10 features. Usage counts below are `<Component` JSX occurrences outside `src/components` (non-test), measured by grep.

### 9.1 Primitives

| Component | Path | Purpose | Variants | States | Used by (count) | Shared? | Duplicates? |
|---|---|---|---|---|---|---|---|
| AppText | ui/AppText.tsx | All text; 14 variant names → type ramp; forced Persian family | 14 variants × 9 colors | visual only (no press) | ~630 | ✔ | raw `Text` still used in 5 files (TextButton, HighlightedText, ContentBodyRenderer, MonthGrid, DevScreen) |
| AppIcon | ui/AppIcon.tsx | lucide wrapper; optional pressable w/ hitSlop | size/strokeWidth overrides | pressed opacity 0.5 | ~84 | ✔ | coexists with raw Ionicons (66) |
| Button | ui/Button.tsx | Main CTA | primary/secondary/outline/ghost/destructive × sm/md/lg; leftIcon/rightIcon; fullWidth | loading (spinner swap), disabled (opacity .5), pressed (0.82); a11y role/state | ~89 | ✔ | none (canonical) |
| Input | ui/Input.tsx | Text field w/ label, hint, error, icons | multiline; disabled | focus (border.focus), error (border.error), disabled bg | ~32 | ✔ | OTP/code inputs are bespoke (CodeInput, OTP box in Login) |
| Card | ui/Card.tsx | Surface | default/outlined/elevated × padding none/sm/md/lg | static | ~45 | ✔ | TreatmentSectionCard & others hand-roll surfaces instead |
| Chip | ui/Chip.tsx | Status pill | success/warning/error/info/neutral × sm/md | static | 3 | ✔ (low adoption) | ConnectionTypeBadge, status badges in lists are local equivalents |
| IconButton | ui/IconButton.tsx | Square/circular icon button | ghost/soft/outline/solid; min 44pt | pressed 0.72, disabled | 4 (progress header, treatment header) | ✔ | header back/close buttons often raw `AppIcon onPress` |
| TextButton | ui/TextButton.tsx | Borderless text CTA | primary/secondary/danger | pressed via motion token, disabled | 2 | ✔ | `PrimaryTextButton` wraps it — **0 usages [dead]** |
| FloatingActionButton | ui/FloatingActionButton.tsx | Gradient circle FAB | icon/size/bottom/right | pressed 0.85, disabled | **0 [dead]** | – | Treatment "add" lives in section headers instead |
| Spacer | ui/Spacer.tsx | Whitespace primitive typed to the spacing scale | 12 sizes, horizontal flag | static | ~90 | ✔ | raw numeric margins dominate screens |
| Divider | ui/Divider.tsx | — | — | — | — | **file is EMPTY (0 lines)** | hairlines are hand-drawn (`borderBottomWidth: hairlineWidth`) e.g. RowShell |
| SettingsControls | ui/SettingsControls.tsx (439 L) | Settings vocabulary: RowShell, SettingsGroup, SettingsRow, SettingsSwitchRow, SettingsSelectRow (RN Modal picker), SettingsStateRow, SettingsNote | row types | disabled w/ `disabledReason`, pressed 0.7, ≥52pt rows, a11y roles | 26 SettingsGroup + 8 Row + 13 SwitchRow + 12 SelectRow | ✔ (7 settings screens) | none — exemplary consolidation |

### 9.2 Controls

| Component | Path | Purpose | Notes |
|---|---|---|---|
| SettingsSwitchRow | ui/SettingsControls.tsx:190 | RN `Switch` row, themed | the only Switch usage pattern |
| SettingsSelectRow | ui/SettingsControls.tsx:256 | Opens a themed RN `Modal` option list | generic `<T>` |
| WeekdaySelector | reminder/forms/shared | Toggle chips for روزهای هفته | custom |
| DoseEditor / IntervalEditor / NumberIntervalEditor / TimeListEditor | reminder/forms/shared | Numeric & time-list editors | consumed by pattern forms |
| Slider (@react-native-community/slider) | package.json | **installed; 0 imports found** [OBSERVED] | |
| Checkbox/Radio | — | **No shared component.** Selection is expressed via bespoke `ReminderSelectableCard`/checklists | |
| Date/time pickers | reminder/components/calendar, time-picker, dose-picker | Jalali `CalendarPickerModal` (MonthGrid/MonthYearSelector/CalendarHeader), clock-face `ReminderTimePickerModal` (TimePickerClock+Header/Footer), `ReminderDosePickerModal`, `WheelPickerModal` | all custom; community datetimepicker unused |

### 9.3 Navigation

| Component | Path | Purpose | Notes |
|---|---|---|---|
| BottomTabsNavigator | navigation/navigators | 4-tab bar; themed; hardcoded iOS 88 / Android 64 height | label font 12 semibold hardcoded; Ionicons |
| Header | components/layout/Header.tsx (156 L) | Screen header: back (ChevronLeft), title/subtitle, right slot | "left/right" naming, RTL only via flex order; `align: center\|left` |
| Screen | components/layout/Screen.tsx (92 L) | SafeAreaView(+top edge) + KeyboardAvoidingView + optional ScrollView + padding | the intended shell — bypassed by 23 files |
| ProgressScreenHeader / ProgressFlowHeader / ProgressTabs / ProgressModeSwitch | progress/components | Dashboard chrome | local navigation patterns |
| TreatmentHeader / TodayHeader | treatment/today components | Tab-root headers | bespoke each |
| SelectMedicationHeader / ProgressFlowHeader | — | Flow headers | bespoke |
| navigationRef + Routes | navigation | imperative cross-stack navigation | used by hub/support/today |

### 9.4 Containers

| Component | Path | Purpose | Notes |
|---|---|---|---|
| Card (see 9.1) | | primary container | |
| EmptyState | feedback/EmptyState.tsx | icon (48, tertiary) + title + message + text-button action; maxWidth 280 | icon-based, **no illustrations** |
| ErrorState | feedback/ErrorState.tsx | error icon + message + retry Button (outline) | Persian default label «تلاش مجدد» |
| ErrorBanner | feedback/ErrorBanner.tsx | inline alert, errorSoft bg, dismiss X, a11y `alert` | |
| LoadingState | feedback/LoadingState.tsx | spinner + «در حال بارگذاری...» | |
| ProfileSkeleton / ContentCardSkeleton / Progress skeletons | feature components | static grey "ghost" blocks; **no shimmer by explicit decision** (comment: fake numbers are worse) | two skeleton styles exist (account, content) |
| Sheets → see §17 | | | |
| SectionTitle | components/common | **EMPTY file** | section titles are inline AppText |
| ListItem / Avatar (common) | components/common | **EMPTY files** | lists/avatars are per-feature |

### 9.5 Domain Components (health)

| Group | Components | Screens | Notes |
|---|---|---|---|
| Medication | ReminderTimelineItem (today), MedicationDetailScreen internals, MedicationSearchItem, CreateCustomMedicationCard, MedicationUnitSelector/PickerSheet, MedicationStockFields, MedicationSearchField, ProgressEventCard (medication_dose) | Today, Treatment, Progress, wizard | **four visually distinct medication row/card renderings** (timeline item, treatment item card, progress event card, search item) |
| Treatment plan | TreatmentSectionCard (expand/collapse sections), TreatmentItemCard, TreatmentSectionList, TreatmentEmptyState | Treatment.Home, flows | TreatmentEmptyState vs section-local empty rendering |
| Reminder scheduling | PatternFormRenderer + 7 pattern forms, ReminderPatternCard/SelectableCard, ReminderDoseTimeBlock, ReminderScheduleSection, buildReviewSummary | Reminder flow + wizard | strong form architecture (contract-typed) |
| Calendar | PersianWeekCalendar (today strip), CalendarPerformanceScreen (today), CalendarPickerModal+MonthGrid (picker), jalaliDate + jalaali utils | Today, Reminder | week-strip vs month-grid vs performance — related but distinct roles; two date libs underneath |
| Progress/charts | ProgressChartCard/Grid, renderers.tsx (Line/Bar/Rect/Circle SVG), progressChartModel, useChartDirection, ProgressListView/DayHeader/EventCard | Progress | charts are RTL-axis-aware |
| Content | ContentCard, ContentSlotCard/Renderer, ContentCampaignCard, ContentCoverImage, ContentBodyRenderer, ContentFeedbackPanel, ContentSaveButton, ContentReasonLine, ContentWhyThisSheet, TodayContentSection | Content, Today | best-documented a11y in the app |
| Connection | CodeDisplay, CodeInput, QRCodeView, QRScannerView, ConnectionTypeBadge, CountdownTimer, PermissionChecklist, ConnectionListItem | CareNetwork | |
| Account/profile | ProfileIdentityCard, ProfileProgressCard, ProfileProCard, ProfileEntryRow, ProfileCardParts, ProfileSkeleton, PersonPickerSheet, PersonSwitcher | Profile hub (+orphan) | |
| Support | FAQAccordion (LayoutAnimation) | Support | |
| Pro | ProBenefits, ProStatusBlock | Pro.Landing | |
| Progress person | PersonPickerSheet, PersonSelectorBar, FlowPersonPicker, ProgressAvatar | Progress | parallel to account person UI |

---

## 10. Component Duplication & Fragmentation

**[OBSERVED] Confirmed duplication / fragmentation cases (compared, not consolidated):**

1. **`PersonPickerSheet` ×2** — `features/account/components` vs `features/progress/components`. Same name, same library (@gorhom/bottom-sheet), same visible/openClose prop shape; **different** data contracts (account: `ActivePersonInfo[]` from local store, 40% snap; progress: `ProgressPerson[]` from server with loading/error/empty built in, 55%/80% snaps). Also `FlowPersonPicker` (progress) and `PersonSelectorBar` (progress) and `CareRecipientSelector` (treatment) — five person-selection UIs across three features.
2. **`PersonSwitcher` (account) — orphan**: imports account's PersonPickerSheet; itself imported by nobody (its only would-be consumer, `AccountHomeScreen`, is itself orphaned). Both form a dead cluster.
3. **Reminder fields alias-fold** — `reminder/components/fields/{DatePicker,TimePicker,NumberPicker,ReminderFieldWrapper}` are 1-line re-exports of `forms/ui/fields/*` with a comment explaining they were **two drifted copies, now fused**. Duplication resolved in code, but the double path remains as archaeology.
4. **Two Jalali implementations** — `src/utils/jalaali.ts` (used by PersianWeekCalendar, calendar components) vs `src/shared/calendar/jalaliDate.ts` (used by forms' DatePickerField, display formatting). Both active.
5. **Two icon systems** — see §22; 33 files import Ionicons directly, 30+ use AppIcon; no file mixes them, meaning icon choice is per-file culture, not per-rule.
6. **Two screen shells** — `Screen` (33 files: account, settings, content, pro, auth, progress components) vs raw `SafeAreaView` (23 files: ALL today screens, SupportScreen, ALL treatment screens, 2 sheet components). Differ in: top inset handling, keyboard avoiding (Screen has KAV; raw screens mostly don't), default padding.
7. **Two sheet systems** — @gorhom/bottom-sheet (2 pickers) vs RN `Modal`-based bottom sheets (ProgressExportOptionsSheet, MonthPickerSheet, RangePickerSheet, ContentWhyThisSheet, MedicationUnitPickerSheet, CareRecipientAvatarPickerSheet, SettingsSelectRow modal, CalendarPickerModal, WheelPickerModal, ReminderDosePickerModal, ReminderTimePickerModal, ProgressCustomize modal). Differ in gesture-dismiss, backdrop, snap behavior.
8. **Two color palettes** — token palette vs `progressPalette.ts` (with its own dark variants and non-token hues #7C3AED, #0EA5E9).
9. **Medication row/card ×4** — ReminderTimelineItem (bg secondary + time column + inline actions) vs TreatmentItemCard (Card wrapper, title/value row) vs ProgressEventCard (typed icon + tone badge + backend-formatted fields) vs MedicationSearchItem. Same domain object, four presentations — consolidation *possible* but each is tuned to its context (compared; not judged).
10. **Section-icon mapping duplicated & dead** — `treatmentSections.tsx` data declares `iconName` (Ionicons names) but `TreatmentSectionCard.tsx:24-40` has its own hard-coded switch that **ignores** the data field.
11. **Empty states** — shared `EmptyState` (11 usages) vs inline empty markup in TodayScreen (3 variants), TreatmentSectionCard, SelectMedication, TreatmentEmptyState component. Similar role, divergent visuals.
12. **Skeletons** — ProfileSkeleton vs ContentCardSkeleton vs progress flow skeletons: same static-ghost concept, separate implementations (deliberately no shared shimmer primitive).
13. **`Skeletion.tsx` (sic)** — empty 0-line file with a typo'd name; **`SafeAreaLayout.tsx`** empty; **common/Divider vs ui/Divider** — the common one is empty, no live duplicate.

---

## 11. Screen Composition Analysis

**[OBSERVED] Major-screen compositions from code:**

**Today (Today.Home)** — `TodayScreen.tsx`:
SafeAreaView(top) → TodayHeader (profile icon · messages icon + unread badge · spacer · streak pill «🔥» · spacer · calendar icon) → [offline banner (warning) | syncing banner (info)] → PersianWeekCalendar (month header + prev/next chevrons + 7-day strip) → ScrollView(pull-to-refresh) → [completed section (collapsible count header → ReminderTimelineItem list)] → pending ReminderTimelineItem list (time column · title · dose · status caption · [رد کردن | مصرف کردم/ورود مقدار/ثبت فعالیت/ثبت علائم] action buttons) → TodayContentSection (only on today's date).

**Treatment (Treatment.Home)** — `TreatmentScreen.tsx`:
ScrollView(16pt padding) → TreatmentHeader (title «برنامه درمان» + settings IconButton — **icon invisible due to wrong prop, §30 CI-04**) → 4 × TreatmentSectionCard (icon tile + title + count + chevron; expand → items as TreatmentItemCard rows + [شروع ثبت] and [اضافه کردن] actions). Medication section = live data; measurement/activities/mood = **mock data**.

**Profile hub (Account.Home)** — `ProfileHomeScreen.tsx` (self-described ranking):
Screen(scroll) → Header → ProfileIdentityCard (shadowed; identity + edit/create door; skeleton ghost while loading) → ProfileProgressCard (shadowed; treatment gauge → opens Root.Progress) → ProfileEntryRow (borderless hairline row: content doors — saved, journeys) → ProfileProCard (outlined; Salamat Pro). Doors only; hub owns no flow.

**Progress (Progress.Home)** — `ProgressScreen.tsx`:
conditional back-capable header (ProgressScreenHeader w/ IconButtons) → PersonSelectorBar (opens PersonPickerSheet) → ProgressTabs (وضعیت/… tabs) → ProgressModeSwitch (chart/list) → ProgressChartGrid (SVG chart cards w/ per-card menu: hide/window) **or** ProgressListView (day groups → ProgressEventCard w/ tone badges) → ProgressExportOptionsSheet (RN Modal, fade). Empty/error states are dedicated (EmptyState/ErrorState); offline aware.

**Support (Support.Home)** — `SupportScreen.tsx`:
SafeAreaView → inline header «تیم مراقبتی من» → offline banner → card: [افزودن مراقب/پزشک (primary)] [وارد کردن کد (outline)] → active connections list (ConnectionListItem w/ role labels) → support channel rows (email/phone/telegram/whatsapp/emergency from env config; rows only render if configured) → FAQAccordion.

**Content / For You** — `ForYouScreen.tsx`:
Screen shell → header → ContentCard list (cover image 150 + topic line + title + summary + reason line + reading time + save & less-like targets ≥44pt) → ContentCardSkeleton ghosts → ContentWhyThisSheet on demand.

**Login** — `LoginScreen.tsx`:
Screen → title/brand block → [step phone: Input(phone) + Button(دریافت کد)] → [step otp: Input(code) + Button(تایید)] → ErrorBanner top errors · field-level errors under inputs · Toast for network/timeout.

**Medication wizard (5 mounted steps)** — store-driven (`medicationWizardStore`): each step = ReminderScreenLayout (SafeAreaView + sticky-ish footer) → ReminderSection blocks → pattern form fields (ReminderFieldWrapper label+control+error) → custom pickers (wheel/clock/Jalali calendar) → Review screen summarizes (buildReviewSummary).

---

## 12. Information Hierarchy

**[OBSERVED] hierarchy signals (typography/position/button-role based):**

- **Profile hub** — explicit, commented ranking: L1 identity card (strongest surface), L2 progress gauge, L3 settings entry row, L4 Pro (outlined, "more air above"). Clear.
- **Today** — L1 pending reminder rows + their primary action (مصرف کردم, filled primary), L2 week calendar (date selection), L3 completed group (collapsed by default, tertiary header), L4 content section (bottom, disappears when empty), utility L0: header icons + streak. The streak pill is visually mid-level but semantically decorative — slight conflict.
- **Treatment** — L1 section cards (equal weight), L2 item rows, L3 section actions (شروع/اضافه کردن). No cross-section prioritization: medication (the live section) does not outrank the three mock sections visually — hierarchy is flat by construction.
- **Progress** — L1 charts/list per selected tab, L2 person + tab switchers, L3 per-card menus, L4 export/online-view entries in header. Clear.
- **Login** — L1 primary CTA, L2 inputs, L3 error surfaces, L4 footer links. Clear.
- **Support** — L1 connection management actions, L2 connection list, L3 channels, L4 FAQ. Clear, though the «افزودن مراقب/پزشک» filled button vs outline «وارد کردن کد» marks intent.

**[UNKNOWN]** Whether the flat hierarchy of Treatment's four sections is an intended product decision or an artifact of the mock-data era — requires product verification.

---

## 13. UI Density

| Screen | Density | Why (observed) |
|---|---|---|
| Today | **MEDIUM-HIGH** | header(3-4 controls) + week strip + N reminder rows (each ~4 info lines + 2 buttons) + optional content cards; scroll guaranteed |
| Treatment | **MEDIUM** | 4 section headers visible; expansion reveals rows; generous spacing |
| Medication wizard steps | **HIGH** (Advanced 529 L) | multiple editors + pickers + validation summaries per viewport |
| Progress (charts mode) | **MEDIUM** | 1-4 chart cards w/ menus; list mode = day groups of thin cards → **HIGH** |
| Profile hub | **LOW-MEDIUM** | 4 blocks, airy rhythm by design |
| Settings screens | **MEDIUM** | grouped rows ≥52pt, one concept per row |
| SelectMedication/Unit | **HIGH** | search + dense master-data lists |
| Support | **MEDIUM** | actions + list + 4-5 channel rows + FAQ |
| Content ForYou | **MEDIUM** | image cards, one reason line each |

(No goodness judgment — measurement only.)

---

## 14. Interaction Patterns

**[OBSERVED] implemented interactions:**

- **Tap/press**: universal; press feedback is opacity-based with **five different values** (Button 0.82, IconButton 0.72, TextButton/FAB 0.7/0.85 via tokens, RowShell 0.7, ContentCard 0.92, AppIcon 0.5). `TouchableOpacity activeOpacity={0.7}` also appears (TreatmentItemCard).
- **Long-press**: not found in shared components [by absence — OBSERVED].
- **Expand/collapse**: TreatmentSectionCard sections; Today completed group; FAQAccordion (LayoutAnimation); calendar month/year selector.
- **Sheets/modals**: present/date/time/dose/why-this/export/person/unit/avatar pickers; drag-to-dismiss only on the 2 gorhom sheets; RN Modal sheets are button-dismissed.
- **Pull-to-refresh**: Today (`RefreshControl`).
- **Swipe**: not implemented on lists (no swipe actions found) [by absence].
- **Inline editing**: profile edit via dedicated screens, not inline; Treatment section add flows are multi-screen.
- **Confirm/undo**: destructive PIN/lock flows confirm via state; **no undo pattern found** [by absence]; skip/complete reminder actions are immediate (with per-row spinner while pending).
- **Retry**: ErrorState retry; Today inline «تلاش مجدد»; PersonPickerSheet retry.
- **Copy/share**: connection code (Toast confirmation), referral share (native share sheet), PDF export (expo-sharing), "view online" code flow.
- **Deep link**: `salamat://today/reminder/:occurrenceId` (only configured link).

**[OBSERVED] inconsistencies:** error surfacing differs by screen — ErrorBanner (Login top), Toast (network errors, content actions), Alert.alert (Support), inline retry (Today) — four mechanisms for the same class of event. Toast has no themed config; `Toast.show({type:"info"})` is used though the default config defines success/error (info rendering = **[UNKNOWN / requires verification]**).

---

## 15. State System

**Shared feedback components [OBSERVED]:** LoadingState, EmptyState, ErrorState, ErrorBanner, skeletons (Profile/Content/Progress ghosts).

**[OBSERVED] Coverage by domain:**

- *Medication/reminder occurrence states* — modeled as `DUE/PENDING/COMPLETED/SKIPPED/MISSED` in ReminderTimelineItem, mapped to themed colors (missed → error text «فراموش شد», completed → success «انجام شد», skipped → tertiary «رد شد»); upcoming vs due distinction is **not visually differentiated** in the row (both render as pending with actions) — per-status theme roles exist (`status.upcoming`) but the row doesn't use them distinctly [OBSERVED].
- *Medication inventory* — wizard collects stock (Inventory step); expiringSoon status token exists; low-stock alerting UI not found in rows [by absence].
- *Disabled* — Button/IconButton/FAB opacity 0.5 + a11y state; SettingsRows `disabled` + `disabledReason` pattern (visible-but-inert rows, e.g. biometrics without native module).
- *Loading* — per-row spinner in ReminderTimelineItem actions; screen-level LoadingState; skeletons on hub/content/progress; Button loading swaps label→spinner.
- *Empty* — EmptyState + inline variants; Today differentiates future («یادآوری ثبت نشده» + CTA to Treatment) vs past («ثبت نشده بود») vs today-empty — **date-aware empty states [strong pattern]**.
- *Error* — ErrorState/ErrorBanner/Toast/Alert (see §14).
- *Offline* — netinfo-driven banners on Today/Messages/Support + offline queue counter banner («در حال همگام‌سازی… (n)») + offline reminder cache; Support gates actions with Alert.
- *Success* — Toast success type; consent/feedback flows; no celebration/animation layer.
- *Selected/active* — PersianWeekCalendar selected day (primary bg + inverse text); tabs (active tint primary vs tertiary); ProgressModeSwitch segmented states; pattern cards (ReminderSelectableCard selected border/bg `#2F6BFF20` — **hardcoded alpha, not token**).
- *Permission denied* — camera permission copy in app.json + QRScannerView messaging; notification permission states in settings; HealthConnect screen states.
- *Progress metrics* — tone→status mapping in ProgressEventCard (`toneToStatusKey`) with backend-decided tones; charts carry reference lines (ProgressChart axis).

---

## 16. Forms

**[OBSERVED] No form library is used** (react-hook-form/zod installed but unimported). Two form generations coexist:

1. **Manual-state forms (auth/account)**: Login/Register/Forgot/Create*/Edit* — `useState` fields + local regex validators (`isValidPhone`, `PASSWORD_PATTERN` from `auth/constants/validation.ts`), errors as `Input error` props + ErrorBanner + Toast; keyboard handling via `Screen`'s KeyboardAvoidingView (iOS padding) or none in raw-SafeAreaView screens; submit = Button with loading state; no dirty-tracking, no field arrays.
2. **Contract-driven reminder forms (reminder)**: `PatternFormRenderer` + typed `patternForm.contract.ts` + 7 pattern forms (OnceDaily, TwiceDaily, TimesPerDay, Weekdays, Interval, Cyclic, None) + shared editors + `ReminderFieldWrapper` (label+control+error wrapper) + `ReminderErrorSummary` + custom pickers — a real mini form-framework with validation helpers (`validation.helpers.ts`, `medicationWizardValidation.ts`) and tests.

**[OBSERVED] form-facts:** labels present (Input/ReminderFieldWrapper); placeholders used; helper text = Input hint; required/optional not visually marked anywhere [by absence]; focus state = border color change only; date/time entry always via custom pickers (never free-text, never the community picker); selects via SettingsSelectRow modal or full screens (SelectMedicationUnit); save/cancel pairs in wizard footer + edit screens; numeric inputs use Persian digits for display, Latin for wire (`digits.ts` doctrine comment).

---

## 17. Modals / Sheets / Overlays

**[OBSERVED] inventory:**

| Implementation | Components | Dismiss | Backdrop | Drag | Keyboard/ SafeArea |
|---|---|---|---|---|---|
| @gorhom/bottom-sheet (BottomSheetModal) | account/PersonPickerSheet, progress/PersonPickerSheet | back-drop tap + swipe-down + onChange→onClose | BottomSheetBackdrop | ✔ snaps (40% / 55-80%) | handled by lib |
| RN Modal transparent+fade, bottom-anchored custom sheets | ProgressExportOptionsSheet, MonthPickerSheet, RangePickerSheet, ContentWhyThisSheet, MedicationUnitPickerSheet, CareRecipientAvatarPickerSheet, SettingsSelectRow picker | onRequestClose (Android) + explicit close buttons | semi-transparent Pressable underlay | ✘ | manual |
| RN Modal centered pickers | CalendarPickerModal (Jalali month grid), ReminderTimePickerModal (clock), ReminderDosePickerModal, WheelPickerModal, ProgressCustomize modals, SettingsControls select | explicit close/confirm + onRequestClose | varies | ✘ | varies |
| RN Alert | Support errors | system | system | – | system |
| Toast | react-native-toast-message, mounted once in AppProviders, **default config** | auto | none | – | – |

**[OBSERVED] consequences of the split:** gesture affordances inconsistent (some sheets swipeable, others not); `shadows.lg` bottom-sheet token unused by Modal sheets; z-index tokens unused by Modal layer; two visual sheet styles coexist (gorhom rounded-top vs Modal sheets' own radius choices).

---

## 18. Navigation UI

- **Tab bar [OBSERVED]:** themed surface + top hairline; active tint = action.primary, inactive = text.tertiary; Ionicons filled/outline pairs (calendar/heart/medical/person); Persian labels font 12 semibold hardcoded; height 88 iOS / 64 Android hardcoded (vs `layout.tabBar.height 64` token); hide-on-keyboard on; direction hand-mirrored via `MAIN_TAB_BAR_DIRECTION`. No badges on tabs (unread badge lives inside TodayHeader instead).
- **Back navigation [OBSERVED]:** shared `Header` back = ChevronLeft + hitSlop 12 (fixed glyph, not mirrored); Progress computes back-ability from parent-stack index (`navigation.getParent()?.getState()?.index`) to decide rendering its back control — a thoughtful full-screen-flow pattern; Android predictive back disabled in app.json.
- **Headers:** every stack headerShown:false → 31 files use shared Header; today/support/treatment draw bespoke headers (TodayHeader, TreatmentHeader, inline Support header) — three header idioms.
- **Deep links:** single link config (reminder detail). Routes constants + typed param lists (`GlobalRouteParamList`) enforced; tests cover tab config and mainTabs mapping.
- **Active/inactive tab a11y order:** declaration order preserved as logical order (documented in mainTabs.ts).

---

## 19. RTL & Persian UI

**Strategy [OBSERVED]:** the app is **not** forced-RTL. `I18nManager.forceRTL` is never called; `I18nManager.isRTL` is only read (tab-bar direction, chart axis, one no-op ternary in MedicationDetailScreen:424 where both branches are `"rtl"`). Mirroring is **hand-authored per surface**:

- `flexDirection: "row-reverse"` — **76 occurrences** (tab bar, cards, headers, timeline rows, settings groups).
- `textAlign: "right"` / `writingDirection: "rtl"` — **83 occurrences**; ContentBodyRenderer applies `writingDirection: "rtl"` and lets embedded English runs (drug names) keep their own direction (per-run bidi).
- Logical properties nearly absent: `marginStart/End` 5, `paddingStart/End` 0, vs `marginLeft/Right` 28 + `paddingLeft/Right` 8; absolute `left:/right:` in 16 places (QR overlay, clock hands, badges, ReminderScreenLayout edge fill).
- `AppText` supports `align` (used with "right" widely); SettingsGroup titles explicitly `align="right"`.
- Directional icons: PersianWeekCalendar uses chevron-forward (right-pointing) for *previous week* and chevron-back for *next* — correct for RTL reading; shared `Header` back is ChevronLeft — **correct only in LTR physical order**, where the app's hand-mirrored rows place it visually right… the combination works on non-RTL layout but the two idioms coexist without a rule [OBSERVED mixture].
- Persian numerals: `toPersianDigits` applied at call sites (times, dates, counts, chart ticks via `formatAxisTick`); percent/minus signs Persianized; thousands separator «٬».
- Calendar: Jalali (ش ی د س چ پ ج week header; 12 month names); account-controlled 12/24h clock with meridiem digits and «زمان ثبت» captions; date input only via Jalali picker.
- **Known mixed-order risk [OBSERVED]:** TodayHeader uses plain `row` (LTR physical order for profile/messages/streak/calendar) while sibling components use `row-reverse` — icon order on Today's header is not mirrored like the rest of the app.
- `src/utils/rtl.ts` — **empty file**: an intended RTL utility that was never written.
- Mixed Persian/English truncation: `numberOfLines` used in cards; bidi-safe truncation behavior on mixed runs **[UNKNOWN — requires device verification]**.

---

## 20. Responsive Behavior

- **[OBSERVED]** `app.json`: `orientation: "portrait"` (locked); `ios.supportsTablet: true` — but **no tablet-specific layout, no breakpoints, no `useWindowDimensions`-driven layouts found** [by absence]; EmptyState text constrained `maxWidth: 280`.
- Percentages used only in sheet snapPoints; charts are width-driven (measure from container) — the only truly fluid surfaces.
- **SafeArea:** Screen wrapper (edges top+left+right; `noTopInset` option) vs raw SafeAreaView edges:['top'] in 23 files; tab bar self-pads (iOS 28 / Android 10); `expo-navigation-bar` hidden on Android (edge-to-edge immersive).
- **Keyboard:** Screen's KeyboardAvoidingView (iOS padding only, behavior undefined on Android) + `tabBarHideOnKeyboard` + `keyboardShouldPersistTaps: "handled"`; `useKeyboard` hook exists — **0 consumers [OBSERVED dead]**; reminder layouts manage their own keyboard margins.
- **Conclusion [OBSERVED]:** layouts are designed for standard phones only; small-phone behavior (320dp) and tablet behavior are **[UNKNOWN / requires device testing]**.

---

## 21. Light / Dark Theme

- **[OBSERVED] Dark mode exists and is complete at token level:** `darkTheme` mirrors every semantic role (surfaces 800/900, text inverted ramp, borders 700/800, actions shifted to primary-400, soft status colors → 900 steps). `ThemeProvider` resolves `light | dark | system` (useColorScheme), persists mode in settingsStore, hydrates before first paint (explicit anti-flash comment), and exposes setThemeMode/toggleThemeMode. NavigationContainer theme is rebuilt from AppTheme (primary/background/card/text/border/notification mapped) — header/tab bars follow. Splash screen declares dark variant (`backgroundColor #000000`) in app.json.
- **[OBSERVED] Dark-mode hazards:** hardcoded whites/blacks (`TodayHeader` badge ring `white`; camera overlay; `#fff` icons), fallback hexes (`#F59E0B`, `#3B82F6`, `'red'`, `'green'`), progressPalette has its own dark map (kept in sync manually), alpha-suffix hex hacks. Component-level theme overrides were not found beyond these.
- **[OBSERVED] The senior/high-contrast presets modify the resolved theme for both modes** (displayPresets) — theming and accessibility are fused at the theme layer, which is architecturally notable.

---

## 22. Iconography

- **Two systems [OBSERVED]:** (1) `AppIcon` → lucide-react-native, default size `icons.md` (20), strokeWidth 2, outline style — the "design system" path (~84 usages); (2) raw `Ionicons` from @expo/vector-icons — 66 usages across 33 files (today, support, treatment sections, tab bar, pickers). No third system: expo-symbols unused; no custom SVG icon components; QR/logo via dedicated libs.
- **Naming/casing:** lucide PascalCase names via IconName (typed); Ionicons kebab-case strings — two vocabularies in one product; icon semantics duplicated (e.g. settings: `Settings` lucide vs `settings-outline` Ionicons).
- **Sizes:** token sizes exist (14–40) but raw sizes (16/18/20/24/48/64) appear directly in many files; tab icon size comes from React Navigation default.
- **Color:** mostly themed; hardcoded `#fff`/`white` in camera/checklist/badge contexts.
- **Directional icons** handled ad hoc (see §19).
- **Icon containers:** IconButton (soft circle), treatment section icon tiles, EmptyState icon box (48 tertiary), streak pill — several container idioms.

---

## 23. Illustrations & Assets

- **[OBSERVED] The repo contains exactly one asset: `assets/images/icon.png`** (app icon; also used as splash image via expo-splash-screen plugin config). **No illustrations, no empty-state graphics, no onboarding graphics, no photos, no decorative backgrounds, no brand imagery beyond the icon.**
- Empty states are icon+text compositions (`EmptyState`, Ionicons 48 tertiary in Today).
- Cover images in content come from the backend (`ContentCoverImage` via expo-image with fallback handling).
- Splash: icon 200 wide, contain, white/dark background per mode.
- **[UNKNOWN]** Whether brand illustration exists in Figma/elsewhere — nothing in-repo.

---

## 24. Motion & Animation

- **[OBSERVED] Motion is minimal and local:** Pressable opacity feedback (5 different opacities — see §14); LayoutAnimation easeInEaseOut (FAQAccordion, calendar expand); Modal fade/slide defaults; Reanimated confined to gorhom sheets; skeleton "shimmer" deliberately absent (static ghosts, documented decision); no screen-transition customization; no success/celebration animations; progress rings/bars render statically (no animated fill found).
- **Tokens exist but are barely wired:** `motion.fast/normal/slow` + reduceMotion zeroing; the only hot path is `motion.pressed.opacity`. The easing token is a CSS string (unusable by RN animated directly).
- **[UNKNOWN]** Actual perceived smoothness/latency (requires runtime).

---

## 25. Accessibility

**Implemented [OBSERVED]:**

- Theme-level accessibility presets: senior (type ×1.14 w/ lineHeight floor +12, icons ×1.2, touchTarget 56, minReadableFontSize 14), largeTouchTargets (52), highContrast (text.secondary/tertiary → primary, border.secondary → primary), reduceMotion (durations 0, scale 1) — applied to the whole theme, with the explicit rationale that settings-only accessibility "is a lie" (`displayPresets.ts`).
- `accessibility` token: touchTarget 44, minReadableFontSize 12, uniform hitSlop 8; IconButton/TextButton/RowShell enforce min heights; EmptyState action is text (small target — 44pt not enforced there [OBSERVED]).
- Semantic props: `accessibilityRole` ×74, `accessibilityLabel` ×83, `accessibilityState` (disabled/busy/selected) — heaviest in content feature (ContentCard labels actions like «باز کردن مقالهٔ …»), ErrorBanner role=alert.
- Button loading exposes `busy`; switches via RN Switch (platform a11y).

**Not found [OBSERVED by absence]:** `accessibilityHint` (0), focus management for sheets/screens, `accessibilityLiveRegion` announcements, `maxFontSizeMultiplier`/allowFontScaling controls (0 — OS dynamic-type scaling behavior **[UNKNOWN]**), reduced-motion respect for LayoutAnimation/gorhom, screen-reader order testing.

**Color-only communication [OBSERVED]:** status is usually text+color (fa labels exist: انجام شد/رد شد/فراموش شد) — good; charts rely on series color + shape + labels; ConnectionTypeBadge is text-bearing. Contrast of tertiary text (neutral-500) on white is a **potential risk but not measured here** (no contrast tooling in repo; needs verification).

---

## 26. Health UX Patterns

**[OBSERVED] Domain implementations:**

- **Medication** — 7-step wizard (frequency → advanced → details → inventory → review) with pattern engine (`reminderScheduleGenerator`, `medicationPlanMapper`), dose picker, stock fields, unit selection (master data `medicationMasterData`, `medicationUnits`), custom-name/generic-name display, condition documentation (MedicationConditionScreen 453 L). Today row shows time column + title + dose + status + immediate actions; detail screen shows full schedule; adherence surfaces on Progress (backend-formatted «۲۵ دقیقه تأخیر» strings — client never invents numbers, per ProgressEventCard doctrine).
- **Adherence/streak** — `useReminderStreak` → TodayHeader streak pill; Progress day-groups + tone badges; CalendarPerformanceScreen for calendar performance view.
- **Appointments** — **none in the patient app** [by absence — no appointment screens/components found].
- **Reminders** — non-medication plans (measurement/activity/symptom) share Pattern→Details→Review flow; occurrence-level lifecycle (DUE/PENDING/COMPLETED/SKIPPED/MISSED) with record-time policy («مبنای زمان ثبت» SET-006 — planned vs actual times disambiguated by caption).
- **Measurements** — entry screens from Today; unit-aware formatting (`measurementUnits`, account-controlled kg/lb etc. — «Weight and height follow the account's unit» comment in TreatmentItemCard); configuration screen; progress charts with reference ranges.
- **Progress/reporting** — dashboard + customize (hide/show cards, windows) + PDF export (person→email→month) + secure online sharing (6-digit codes, expiry countdown, granted read-only view) — a complete sharing story.
- **Support/care network** — connection lifecycle (QR/code invite → permissions checklist → confirmation → detail/edit permissions), role labels (مراقب/پزشک/پشتیبانی), support channels env-driven incl. emergency line («a number the operator is licensed for» comment).
- **Medical content** — personalized feed with reason codes («چرا این؟» sheet), topics, journeys, saved, feedback (less-like), campaign cards; explicit anti-fabrication doctrine comments (no invented match scores).
- **Alerts/warnings** — offline banners, expiringSoon token, permission denials; no critical-alert/take-charge UI patterns found beyond these [by absence].
- **Terminology [OBSERVED]:** consistent Persian clinical-consumer terms (یادآور، مصرف کردم، دوز، اندازه‌گیری، علائم، تیم مراقبتی من); SET-00x codes referenced in comments indicating a requirements register outside the repo.

---

## 27. Current Visual Language

**[OBSERVED — descriptive only]**

- **Mood:** utilitarian-clinical, calm, card-and-list oriented; the tone is set by generous whitespace on a near-white (light) / deep-slate (dark) canvas with a single confident blue accent.
- **Color character:** Tailwind-derived ramps; one brand blue (#2F6BFF) for all primary action; status communicated via green/red/amber soft backgrounds + strong text; health semantics folded into the status scale; progress adds violet/sky data-viz accents not present elsewhere.
- **Typography character:** single Persian family declared (Vazirmatn — unloaded), large ramp with airy line-heights, semibold headings over regular body; numbers rendered as Persian digits almost everywhere.
- **Shape language:** large radii everywhere (cards 20, buttons 16, inputs 12, pills 999) — soft, rounded, non-clinical-sharp; hairline borders on tinted surfaces.
- **Density/card usage:** card-first for content sections, row-first for lists; two surface idioms (shadowed white cards vs flat tinted secondary-background rows with hairlines) coexist.
- **Borders/shadows:** soft, low-opacity shadows (max 0.12/32) or none; elevation is quiet; flat tint + hairline is the dominant layering cue on Today/Treatment.
- **Iconography:** thin outline glyphs (lucide stroke 2) mixed with Ionicons outline/filled pairs; monochrome, theme-colored; no duotone/colored icon tiles except gradient FAB (dead) and small avatar chips.
- **Illustration:** none — text+icon carry all explanation.
- **Interaction style:** quiet opacity presses; sheet-centric data entry (pickers); immediate actions on rows; pull-to-refresh.
- **Navigation style:** 4-tab Persian-ordered bar + full-screen utilitarian flows (Progress, Content, CareNetwork) pushed above everything; back always via custom headers.

---

## 28. Current Design Principles

**[INFERRED from repeated patterns + code comments] (marked INFERRED — none are written down as principles in the repo):**

1. **Utility-first Today** — reminders/actions dominate; content is an addendum that removes itself (INFERRED from placement + comments).
2. **Honest-data doctrine** — no fabricated numbers/statuses (ContentCard, ProgressEventCard, skeleton comments) — the strongest, most repeated principle (INFERRED→ practically OBSERVED as written commentary).
3. **Single-source contracts** — Routes, MAIN_TABS, pattern-form contract, shadowUsage, "one place, on purpose" comments (INFERRED as an engineering principle).
4. **Persian-first reading order** — logical order declarations + hand-mirroring (INFERRED from mainTabs doctrine).
5. **Card-first presentation, list-first data entry** (INFERRED from composition).
6. **Accessibility-as-preset** (senior/high-contrast/reduce-motion at theme level) (INFERRED).
7. **Conservative motion** — feedback over decoration (INFERRED).

No formal principles document exists [OBSERVED absence].

---

## 29. Design System Maturity Assessment

**Classification: LEVEL 2 — Component library** (with a token core reaching into LEVEL 3 but with inconsistent consumption preventing a clean LEVEL 3 classification).

Evidence for LEVEL 2: named shared primitives with variants/states used across features (Button/AppText/Card/Input/SettingsControls), a semantic theme with two modes, feedback component set, route contract. Blocking LEVEL 3 (tokenized system): raw-value bypass at scale (297 spacings / 83 radii / 34 fontSizes / stray hexes), two icon systems, parallel chart palette, no documentation/Storybook, dead/empty primitive slots (Divider/Avatar/ListItem/SectionTitle). Not LEVEL 4/5: no pattern library, no platform governance docs, no versioned token pipeline.

**Current-state scores (evidence-based, not aspirational):**

| Dimension | Score /10 | Basis |
|---|---|---|
| Tokens | **7** | complete primitive+semantic set, typed, dual-mode; docks: motion/z-index barely wired, fonts unloaded |
| Primitives | **6** | strong AppText/Button/Card/Input/SettingsControls; missing Avatar/Divider/ListItem/SectionTitle (empty), 2 dead components |
| Components | **6** | 87 domain components, good structure; heavy per-feature bespoke chrome |
| Patterns | **5** | strong form/wizard + sheet + empty-state patterns, but multiple competing implementations of each |
| Consistency | **4** | two shells, two icon systems, two palettes, mixed tokens/raw values |
| Theming | **7.5** | full light/dark + system + presets fused at theme layer; hazards are localized |
| RTL | **5** | works via manual mirroring incl. bidi content handling; no structural RTL, logical props unused, `utils/rtl.ts` empty |
| Accessibility | **6** | theme-level presets + roles/labels present; no hints/focus mgmt/font-scaling controls; uneven coverage |
| Motion | **3** | tokens exist; almost no consumption; 5 pressed-opacities; no transitions system |
| Documentation | **2** | intent comments are excellent but there is no DS doc, no Storybook, README is stale |

---

## 30. Visual Consistency Issues

| ID | Category | Issue | Evidence | Scope | Severity |
|---|---|---|---|---|---|
| CI-01 | Colors API | `theme.colors.primary` does not exist on AppTheme (semantic path is `action.primary`/`raw.primary[500]`) → loaders/icons receive `undefined` color | `TodayScreen.tsx:83`, `CalendarPerformanceScreen.tsx:72`, `MessagesScreen.tsx:90,110,133`, `ReminderOccurrenceDetailScreen.tsx:119`, `ReminderTimelineItem.tsx:107`, `SupportScreen.tsx:101,109` | 7+ files, systemic | **P0** |
| CI-02 | Typography API | `weight` prop passed to AppText is not implemented → intended bold/medium emphasis silently dropped | 83 occurrences / 35 files incl. `TodayHeader`, `ReminderTimelineItem`, `PersianWeekCalendar`, all reminder forms, support | app-wide text emphasis | **P0** |
| CI-03 | Fonts | `fontFamily: "Vazirmatn"/"Inter"` set but fonts never loaded (stub `loadFonts`, no font assets) → real rendered typeface is fallback-dependent | `src/constants/typography.ts:1-5`, `src/app/bootstrap/fonts.ts`, `assets/` (icon only) | whole app identity | **P0** (visual identity uncontrolled; runtime effect UNKNOWN) |
| CI-04 | Broken control | `TreatmentHeader` passes `name=` to IconButton whose prop is `icon` → settings gear renders nothing | `treatment/components/TreatmentHeader.tsx:24-29` vs `IconButton.tsx` props | Treatment tab root | **P0** (invisible navigation affordance) |
| CI-05 | Mock data | Treatment renders mock items for measurement/activities/mood sections in production code path | `TreatmentScreen.tsx` + `constants/treatmentMockData.tsx` | Treatment tab | **P1** |
| CI-06 | Shells | Two screen-shell systems with different inset/keyboard behavior | `Screen` (33 files) vs raw `SafeAreaView` (23 files: all today/support/treatment) | architecture | **P1** |
| CI-07 | Icons | Two icon systems with two naming vocabularies | AppIcon 84 vs Ionicons 66 (33 files) | app-wide | **P1** |
| CI-08 | Overlays | Two sheet systems (gorhom vs RN Modal) → inconsistent gesture/dismiss/backdrop/shadow | §17 inventory | 13+ overlays | **P1** |
| CI-09 | Colors | Parallel chart palette with non-token hues (violet #7C3AED, sky #0EA5E9) and different ramp steps | `progressPalette.ts:17-31` | Progress | **P1** |
| CI-10 | Colors | Hardcoded avatar/decorative palettes incl. hues absent from tokens | `AddCareRecipientScreen.tsx:75-78`, `*RecipientScreen` (#3B82F6), alpha hacks `+"15"`, `"#2F6BFF20"` | treatment flows | **P2** |
| CI-11 | Tokens | Hardcoded spacing/radius/fontSize bypass at scale | 297 / 83 / 34 occurrences (grep) | app-wide, worst in today/treatment/connection/pickers | **P1** |
| CI-12 | Press feedback | Five different pressed opacities (0.5/0.7/0.72/0.82/0.85/0.92) | Button/IconButton/RowShell/TextButton/ContentCard/FAB/AppIcon | app-wide | **P2** |
| CI-13 | Tab bar vs tokens | Tab height hardcoded 88/64 contradicting `layout.tabBar.height 64`; label 12/600 hardcoded | `BottomTabsNavigator.tsx:41-50` | main nav | **P3** |
| CI-14 | Error surfacing | Four mechanisms (ErrorBanner / Toast / Alert.alert / inline retry) for the same error class; Toast unthemed, `type:"info"` availability unverified | LoginScreen, content hooks, SupportScreen, TodayScreen | app-wide | **P2** |
| CI-15 | Empty states | Shared EmptyState vs 5+ bespoke empty renderings with different visuals/actions | EmptyState usages vs TodayScreen inline, TreatmentSectionCard, TreatmentEmptyState | multiple | **P2** |
| CI-16 | RTL | Mixed mirroring idioms; TodayHeader not mirrored while siblings are; logical props unused; empty `utils/rtl.ts` | §19 counts (76 row-reverse; marginStart 5 vs marginL/R 36) | app-wide | **P1** |
| CI-17 | Dead/empty artifacts | 6 empty component files, orphan screens/components, unused deps | §10, §31 | hygiene | **P2** |
| CI-18 | Section icons | Data-declared `iconName` ignored by component's own switch | `treatmentSections.tsx` vs `TreatmentSectionCard.tsx:24-40` | Treatment | **P3** |
| CI-19 | Badge ring | `borderColor: 'white'` hardcoded (breaks on dark surfaces contextually) | `TodayHeader.tsx` styles | Today | **P3** |
| CI-20 | Stale docs | README claims Expo Router file-based routing; actual is React Navigation | `README.md` vs `src/navigation/*` | docs | **P3** |
| CI-21 | No-op ternary | `direction: I18nManager.isRTL ? "rtl" : "rtl"` (both branches identical) | `MedicationDetailScreen.tsx:424` | Medication detail | **P3** |
| CI-22 | A11y target | Button `sm` minHeight 40 < 44 token; EmptyState text-action unenforced | `Button.tsx:46-49`, `EmptyState.tsx` | primitives | **P3** |

---

## 31. Technical UI Debt

| Problem | Evidence | Scope | Impact |
|---|---|---|---|
| Empty files masquerading as DS slots | `components/common/{Avatar,Divider,ListItem,SectionTitle}.tsx`, `feedback/Skeletion.tsx` (typo), `layout/SafeAreaLayout.tsx`, `utils/rtl.ts` — all 0 lines | shared layer | misleading imports surface; intended primitives missing |
| Orphan screens/components | `AccountHomeScreen` (262 L), `DevScreen`, `MedicationTargetSelectionScreen`, `PersonSwitcher`+account `PersonPickerSheet` cluster | features | maintenance drag, route/behavior confusion |
| Unused dependencies (UI-relevant) | moti, nativewind+tailwindcss+tailwind-merge+clsx, react-native-chart-kit, expo-router, react-hook-form+zod+@hookform/resolvers, expo-symbols, @react-native-community/datetimepicker (code-level), expo-haptics (1 file), useKeyboard hook | package.json | bundle/complexity tax; false signals about the stack |
| Duplicate icon vocabularies | §22 | app-wide | every new screen re-decides the system |
| Duplicate date utilities | `utils/jalaali.ts` vs `shared/calendar/jalaliDate.ts` | dates | drift risk in Jalali math/formatting |
| Alias-folder archaeology | `reminder/components/fields/*` re-exports | reminder | two paths to one component |
| Fallback-hex defensive styles | `theme.colors.status?.warning \|\| '#F59E0B'` pattern (5+ files) | today/support/treatment | masks token typos; dark-mode hazards |
| Alpha-suffix hex hack | `action.primary + "15"`, `"#2F6BFF20"` | treatment/reminder | un-themeable tints |
| Inconsistent style authoring | inline objects vs `StyleSheet.create` vs `makeStyles(theme)` factories (3 idioms) | app-wide | perf/caching inconsistency, review friction |
| Stale README + no docs dir | README routing claim; no `docs/` until this audit | repo | onboarding misinformation |
| Mock constants shipped | `treatmentMockData.tsx`, `treatmentSections.tsx` partially dead fields | treatment | users may see fake plan data |

---

## 32. Strong Existing Foundations

1. **Semantic dual-mode theme with health status roles** (`theme/types.ts`, light/dark) — clean separation primitives→roles; dark mode is real, not an afterthought.
2. **`displayPresets` accessibility engine** — senior/high-contrast/reduce-motion/large-targets applied at theme level; rare and forward-compatible.
3. **`SettingsControls` vocabulary** — one row system for 7+ settings screens with disabledReason doctrine, ≥52pt rows, a11y states.
4. **`Button`/`AppText`/`Card`/`Input`/`Spacer`** — high-adoption, token-pure, variant-rich primitives.
5. **Route contract + phase-machine navigation** (`routes.ts`, RootNavigator) — typed, store-driven, no back-stack leaks, deep-link config.
6. **Reminder form framework** — typed pattern contract, shared pickers (Jalali calendar, clock, wheel, dose), validation helpers, tests.
7. **Content feature a11y & honest-data doctrine** — labels naming actions, per-run bidi, anti-fabrication comments.
8. **Progress read-model rendering** — backend-formatted values, RTL-aware SVG charts, share/export story.
9. **Feedback quartet** — EmptyState/ErrorState/ErrorBanner/LoadingState + deliberate static skeletons.
10. **UI test culture** — 49 test files including screen-level RTL/behavior tests (profileHubRtl, settingsRtlText, mainTabs, bottomTabsNavigator).

---

## 33. Likely Preservation Candidates

(Phrased cautiously, per evidence only.)

- The **token constants + AppTheme structure + light/dark mapping** — likely worth preserving as the substrate of any future system.
- **`displayPresets` mechanism** — likely worth preserving (accessibility fused into theming).
- **`SettingsControls`** — likely worth preserving as-is for settings surfaces.
- **Navigation phase architecture + Routes contract** — likely worth preserving; visual restyle can happen beneath it.
- **Reminder wizard + pattern-form framework** — complex, tested, contract-driven; likely worth preserving functionally even if reskinned.
- **`Button`/`AppText` variant APIs** — widely adopted; their prop surfaces are likely worth keeping stable during any restyle.
- **Feedback quartet + skeleton doctrine** — semantics likely worth preserving; visuals may change.
- **Progress SVG chart renderer + RTL axis handling** — purpose-built, backend-contract-coupled; likely worth preserving.
- **Persian digit/Jalali/time-format utilities and their "display-only" doctrine** — likely worth preserving.

---

## 34. Top 10 Systemic Issues

1. **Broken semantic color path** `theme.colors.primary` used in 7+ files for loaders/icons → `undefined` styling (CI-01).
2. **No-op `weight` prop** on AppText in 83 call sites → the type ramp's emphasis story doesn't actually render (CI-02).
3. **Declared typeface never loaded** — Vazirmatn/Inter tokens point at nothing; brand typography is uncontrolled (CI-03).
4. **Two of every structural layer**: shells, icon systems, sheet systems, palettes, date libs — fragmentation is the architecture's default state (CI-06/07/08/09).
5. **Token bypass at scale** — ~297 spacings, ~83 radii, ~34 fontSizes, stray hexes: the token system governs components but not screens (CI-11).
6. **Manual RTL without structure** — 76 hand-mirrors + logical-prop absence + empty rtl util → every new surface re-implements mirroring, some forget (CI-16).
7. **Mock data in a primary tab** — Treatment's 3 of 4 sections are fake (CI-05).
8. **Dead surface area** — orphan screens, empty primitive slots, ~10 unused UI dependencies, invisible IconButton bug: the codebase carries its history visibly (CI-04/17).
9. **Inconsistent feedback idioms** — 5 pressed opacities, 4 error surfaces, 5+ empty-state styles, unthemed toasts (CI-12/14/15).
10. **Documentation vacuum** — zero DS docs/Storybook, stale README; intent lives only in code comments (CI-20 + §29 Documentation 2/10).

---

## 35. Unknown / Needs Verification

- **Actual rendered font** given unloaded Vazirmatn/Inter (per-platform fallback/warning behavior) — requires device run.
- **Runtime behavior of `Toast` `type:"info"`** with default config; actual toast visuals.
- **Real dark-mode rendering** of screens with hardcoded whites/fallback hexes (badge rings, camera overlay is intentional, others not).
- **`theme.colors.primary === undefined` downstream effects** per platform (does ActivityIndicator fall back to default color? does Ionicons?) — code says undefined; visual result needs a run.
- **Dynamic type / OS font scaling** behavior (no `maxFontSizeMultiplier` controls; untested).
- **Small-screen (320dp) and tablet rendering** (supportsTablet true; portrait-locked; no responsive work found).
- **Screen-reader traversal order** on hand-mirrored (`row-reverse`) layouts; focus order on sheets; whether senior preset yields compliant contrast.
- **Contrast ratios** of text.tertiary/neutral-500 on surface, chip soft pairs, chart series — not measurable from code alone.
- **Performance characteristics** (inline-style churn, re-render behavior) — static analysis only.
- **Figma/design source, product requirement docs** (SET-00x codes referenced in comments but not in repo), user research, analytics.
- **Android navigation-bar hiding** (SystemNavigationBarController) — full interaction implications (gesture nav conflicts) require device testing.
- **Whether `AccountHomeScreen`/`PersonSwitcher` are kept intentionally** (e.g., planned feature flag) or abandoned — product decision not in repo.
- **iOS RTL**: app never enables RTL; behavior when device locale is Arabic/Hebrew (I18nManager.isRTL true) — tab bar takes `row`, everything hand-mirrored stays put → potential double-mirroring; untestable from code alone.

---

## 36. Phase 2 Investigation Questions

1. Which typeface(s) are actually intended (Vazirmatn? variable font? weights subset?) and what is the licensing/bundling plan?
2. Is Treatment's mock-data era ending — what are the real measurement/activity/symptom plan models to design against?
3. Is `Account.Home`'s old screen (and PersonSwitcher cluster) officially dead, or is person-switching on the Profile hub a near-term feature?
4. What is the canonical RTL strategy going forward — keep manual mirroring, adopt logical properties, or enable I18nManager RTL — and how should mixed-content (English drug names) truncate?
5. Should the "flat tint + hairline" surface idiom or the "white shadowed card" idiom win (or a documented split)?
6. Which sheet system is canonical (gorhom vs Modal) and what is the minimum gesture/dismiss contract?
7. What is the target icon system (lucide-only?) and who owns the icon-name registry?
8. Are the progress data-viz accents (violet/sky) a sanctioned expansion of the palette or drift?
9. What accessibility bar must the redesign clear (WCAG AA? senior-first?), and is OS dynamic-type support in scope?
10. What motion personality is desired, and should `motion` tokens become real (Reanimated) primitives?
11. Where does the design source of truth live (Figma?) and what token pipeline (export/sync) is expected?
12. What is the tablet/landscape posture (locked portrait today)?
13. What is the error-surfacing standard (banner vs toast vs inline) per severity class?
14. Are appointments/calendar-booking on the roadmap (affects nav map and health patterns)?
15. Which of the five person-selector UIs is the intended pattern for multi-patient caregivers?

---

## 37. Appendix — Repository Evidence

**Counts (grep-measured, non-test code unless noted):**

- Screens: 72 files (`*Screen.tsx`); mounted route entries: 71 (SettingsHub ×3 names); orphans: 3 screens + PersonSwitcher cluster.
- Shared components: `src/components` 26 files (6 empty) → ~20 real; feature components: 87 files.
- Token files: 10 (`src/constants/*`); theme files: 8 (`src/theme/*`).
- AppText ~630 · Spacer ~90 · Button ~89 · AppIcon ~84 · Card ~45 · Screen 33 files · Header 31 files · ErrorBanner 14 · EmptyState 11 · LoadingState 7 · ErrorState 6 · IconButton 4 · Chip 3 · TextButton 2 · FloatingActionButton 0 · PrimaryTextButton 0.
- Ionicons: 66 usages / 33 files. `row-reverse`: 76. `textAlign:right|writingDirection`: 83. `accessibilityLabel`: 83. `accessibilityRole`: 74. `marginStart/End`: 5; `marginLeft/Right`: 28; `paddingLeft/Right`: 8; `paddingStart/End`: 0.
- Hardcoded: spacing-ish 297 · borderRadius 83 · fontSize 34 · hex colors outside constants/theme: ~30 (see §8.1 list).
- Tests: 49 `*.test.ts(x)` (incl. screen RTL tests, wizard tests, content contract tests, navigation tests). Source LOC (non-test): ~46,154.
- Total src TS/TSX files (incl. tests): ~460; assets: 1 (`icon.png`).

**Key files cited:** `src/constants/{colors,typography,spacing,radius,shadows,borders,motion,layout,icons,accessibility}.ts` · `src/theme/{types,light,dark,ThemeProvider,displayPresets,useAppTheme}.ts(x)` · `src/navigation/{routes,mainTabs,types,navigationRef}` + 9 navigators · `src/components/ui/{AppText,AppIcon,Button,Input,Card,Chip,IconButton,TextButton,PrimaryTextButton,FloatingActionButton,Spacer,SettingsControls}.tsx` · `src/components/{feedback,layout}/*` · `src/features/*/screens/*` (72) · `src/features/progress/utils/progressPalette.ts` · `src/features/treatment/constants/{treatmentSections,treatmentMockData}.tsx` · `src/app/{App,AppProviders,AppNavigator,AppBootstrap,SystemNavigationBarController,bootstrap/fonts}` · `src/utils/{digits,jalaali,rtl}.ts` · `src/shared/calendar/jalaliDate.ts` · `app.json` · `package.json` · `tsconfig.json` · `README.md` · `.env.example`.

**Audit constraints honored:** read-only; no dependencies installed/removed; no source modified; single output file created (`docs/ui-audit/current-state.md`).
