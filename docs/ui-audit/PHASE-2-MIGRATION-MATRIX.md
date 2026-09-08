# PHASE 2 — Migration Matrix

Fixed columns: **# / Responsibility / Before (Phase-1 exit) / Canonical after / Consumers migrated /
Removed implementations / Exceptions (see PHASE-2-EXCEPTIONS.md) / Consolidation deltas / Validation.**

| # | Responsibility | Before | Canonical after | Consumers migrated | Removed | Exceptions | Deltas | Validation |
|---|---|---|---|---|---|---|---|---|
| 1 | Chart colors | `progressPalette.ts` private light/dark hexes | `theme.colors.dataViz.*` (6 series, light+dark) | progressPalette → theme consumer; renderers unchanged | private hex maps | — | none (same hexes, new owner) | themeCompleteness.test |
| 2 | Avatar/category palette | scattered hexes | `constants/colors.category` (5) | 4 treatment screens | inline hexes | — | none | tsc/lint:ui |
| 3 | Overlay scrim | 5 ad-hoc rgba backdrops | `theme.colors.overlay.backdrop` | Sheet/Dialog + all re-hosted overlays | per-feature backdrops | E13 | scrim value unified | primitives.test |
| 4 | action.primaryFaint | n/a (missing) | `theme.colors.action.primaryFaint` | themed consumers | — | — | new token (was hardcoded rgba) | themeCompleteness.test |
| 5 | Dead token maps | `shadowUsage`, `motion.easing` | deleted | — | both (0 consumers) | — | — | tsc |
| 6 | Icons | `<Ionicons>` ×66 / 34 feature files | `AppIcon` (lucide registry) | 32 feature files + 5 dynamic sites | all feature Ionicons | E1 nav/bootstrap, E3 whatsapp, E4 RTL | glyph-for-glyph mapping | tsc; grep = 0 |
| 7 | Icon registry | ad-hoc imports | `AppIcon` + `IconName` type (+`style` passthrough) | all consumers | — | — | — | primitives.test |
| 8 | Screen shell | raw SafeAreaView stacks ×23 | `Screen` (scrollable/KAV/edges/footer/statusBar) | 23 files + 2 progress flow hosts | per-file safe-area/StatusBar/android-pad stacks | E12 | statusBar barStyle now token-driven | tsc; grep = 0 |
| 9 | Wizard chrome | `ReminderScreenLayout` (own SafeArea/abs footer) | rebuilt on `Screen` + `footer` slot | all reminder forms | old layout internals | E13 | footer in-flow; clearance 120→xl | reminder suites |
| 10 | App-bar header | `TreatmentHeader` duplicate | canonical `Header` (leading/trailing slots) | TreatmentScreen | `TreatmentHeader` deleted | E10 | — | tsc |
| 11 | Bottom overlays | 6 RN-Modal sheets (3 backdrop colors) | `Sheet` | 6 re-hosted | hand-rolled scrim/sheet/handle styles | E2, E13, E15 | fade-only; radius.2xl top | primitives.test |
| 12 | Centered overlays | 8 RN-Modal dialogs | `Dialog` | 8 re-hosted (incl. SettingsControls select) | hand-rolled cards | E13, E15 | bg surface→primary; max 420 | primitives.test |
| 13 | Person picker | gorhom sheet + account sheet + progress variant | `PersonPicker` (canonical) + progress adapter | 2 hosts | account `PersonPickerSheet`, gorhom dep | E2, E14 | row label unified | PersonPicker.test + progress suites |
| 14 | Jalali conversion | `utils/jalaali.ts` + `shared/calendar/jalaliDate.ts` | `jalaliDate.ts` (+ public `toJalaali`/`toGregorian`) | 3 consumers | `utils/jalaali.ts` deleted | — | none (100% parity 1900–2100, 73k days) | jalaliParity.test (14,279 fixtures) |
| 15 | Primary CTAs | 7 hand-rolled button clusters | `Button` (variant/size/loading/fullWidth) | 7 screens | 4× continueButton + 3× saveBtn styles | — | height 56→52(md); disabled/pressed via Button | today+treatment suites |
| 16 | Loading vocabulary | raw ActivityIndicator ×18 + LoadingState | `Spinner` (inline) / `LoadingState` (section) / Button loading | 18 sites → Spinner; 3 centers → LoadingState | ad-hoc spinner stacks | E8 | — | tsc; lint:ui |
| 17 | Empty states | `EmptyState` + 3 Today inline + dead `TreatmentEmptyState` | `EmptyState` (icon/title/message/CTA) | per Batch-7 scope | `TreatmentEmptyState` deleted | — | CTA → ghost Button sm | components suites |
| 18 | Toast feedback | default toast | themed `toastConfig` (success/error/info) | wired in AppProviders | — | — | themed presentation | visual (Phase-3 polish) |
| 19 | Code input | feature-local file | `components/ui/CodeInput` | connection + progress consumers | old location re-exports kept (1 hop) | — | — | tsc |
| 20 | Spacing/radius/fontSize tokens | ~290/~80/~30 raw values | exact-value token mapping (in-scale enforced) | 61 files scripted + factory conversion of 24 static style sheets | raw in-scale literals | E7 | none in-scale (exact values) | tsc; lint:ui = 0 |
| 21 | Press feedback | opacities 0.5/0.6/0.7/0.72/0.85/0.92 | `theme.motion.pressed.opacity` (0.7) | 10 sites | raw pressed opacities | E8 | non-0.7 press feel unified to 0.7 | grep pressed = token |

**Guardrails:** ESLint flat-config `no-restricted-imports` (features/app/lib/screens: `@expo/vector-icons`,
`@gorhom/bottom-sheet`, `react-native-safe-area-context`; app-foundation/navigation exemptions) +
`scripts/ui-audit-guardrails.js` via `npm run lint:ui` (9 rules, path + inline allowlists) —
**0 violations over 357 files** at close of phase.
