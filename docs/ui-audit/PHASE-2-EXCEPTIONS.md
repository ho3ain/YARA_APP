# PHASE 2 — Exceptions Register

Every deliberate deviation from the canonical system. Anything not listed here that violates
the design system is a bug — `npm run lint:ui` and the scoped ESLint rules fail on it.
Inline code markers (`ui-audit:allow(<rule>)`) reference the rule ids of
`scripts/ui-audit-guardrails.js`.

## E1 — Ionicons in the navigation shell & bootstrap
- **Where:** `src/navigation/navigators/BottomTabsNavigator.tsx`, `src/navigation/mainTabs.ts`,
  `src/navigation/navigators/TreatmentStackNavigator.tsx` (`headerLeft`), `src/app/bootstrap/useAppBootstrap.ts` (`Ionicons.font` preload).
- **Why:** React Navigation owns these surfaces; the tab-bar config and native header buttons are
  navigation infrastructure, and the font preload must reference the real asset family.
- **Enforcement:** `@expo/vector-icons` banned in `features/app/lib/screens` (ESLint) and
  allowlisted for `navigation/**` + `app/bootstrap/**` (lint:ui).

## E2 — gorhom swipe-dismiss loss → REINSTATED on the canonical Sheet (P2-15)
- **Where:** the two former `@gorhom/bottom-sheet` person pickers (progress dashboard, account),
  now the canonical `PersonPicker` over `Sheet`.
- **Why:** one overlay system. P2 reinstated drag-to-dismiss ON the canonical `Sheet`
  (Reanimated + gesture-handler, reduced-motion aware), so the lost capability is back for all
  seven consumers without library dependency. Dismissal is still unambiguous: drag / ✕ button /
  backdrop / Android back (P2 §31).

## E3 — WhatsApp glyph → `MessageCircle`
- **Where:** `SupportScreen.channelIcon`.
- **Why:** lucide has no brand logos. The channel still opens `wa.me` links; only the glyph stands in.

## E4 — RTL chevron convention (static glyphs, no `forceRTL`)
- **Decision:** the app never calls `I18nManager.forceRTL`; chevrons are static glyphs.
  Row-enter affordance = `ChevronLeft` (dominant pre-existing convention, 7+ sites).
  `PersianWeekCalendar` prev/next keeps `ChevronRight`/`ChevronLeft` (carousel semantics).
- **Why:** bijective per-glyph mapping preserves every screen's existing direction semantics;
  flipping to logical direction would be a behavioral change (out of Phase-2 scope).

## E5 — Native stack headers (navigation infrastructure)
- **Where:** `TreatmentStackNavigator` keeps its native header (title «درمان», raw `fontSize: 17`
  inside nav `headerTitleStyle`). Tab bar config unchanged.
- **Why:** React Navigation infra; restyling it belongs to Phase 3.

## E6 — Camera overlay hexes
- **Where:** `QRScannerView` (`#000` viewport background, `#fff` frame).
- **Why:** platform camera viewport, not themed UI. Allowlisted by path in lint:ui.

## E7 — Off-scale literal values (spacing / radius / fontSize)
- **P0 update (resolved):** all on-scale raw radii and the duplicated footer
  clearance were migrated in P0 — 16 radius sites now use `theme.radius.*`
  (true circles → `radius.pill`, zero visual delta; near-scale → nearest
  token, documented ±1-2px); `paddingBottom: 132` ×5 → `layout.footerClearance`;
  the 3 raw fontSizes and 15 raw fontWeights → typography tokens / `AppText`
  `weight`; raw `elevation: 20` → `shadows.lg`.
- **Still off-scale by intent (component-intrinsic, NOT layout spacing):**
  picker-internal dimensions (clock/wheel/dose controls, calendar grid),
  and ~14 minor off-scale spacing literals (10/14px paddings in pickers and
  content cards) — candidates for a later polish pass, each ±2px from a
  token, none on a shared semantic role.
- **Deliberate line-height clamps:** multi-line titles in content cards use
  explicit lineHeight values to control density with `numberOfLines` — these
  are component-internal clamps, not typography tokens; the body/article
  text lineHeights in `ContentBodyRenderer` were re-pointed at the ramp.

## E8 — Non-pressed alpha values
- **Where:** skeleton shimmer alphas (0.45/0.65), step-done dim (0.72), hidden-row dim (0.55),
  disabled alphas (0.35/0.5), clock-number states (0.35/0.5).
- **Why:** `theme.motion.pressed.opacity` (0.7) is the ONE press-feedback value; these are state
  dimming, not press feedback. All *pressed* styles now use the token (0 raw remain).

## E9 — LayoutAnimation (platform list updates)
- **Where:** `FAQAccordion`, calendar expand/collapse.
- **Why:** the platform mechanism for structural list updates; no new animation library allowed.

## E10 — Feature hero/toolbars stay feature content
- **Where:** `TodayHeader`, `ProgressFlowHeader` (title/close/confirm action bar), wizard step headers.
- **Why:** the canonical `Header` is the app-bar pattern (title + back + trailing action). These
  composites are different semantics (dashboard hero, flow action bar) built FROM canonical
  primitives — they are consumers, not competing headers. `TreatmentHeader` (the one true duplicate
  of `Header`) was deleted.

## E11 — Search-field pattern stays composed
- **Where:** 4 Select screens + `MedicationConditionScreen` search bar.
- **Why:** a composed field (icon + clear button + cancel affordance) is a different semantic from
  the form `Input`; migrating would drop the clear button (behavior change). Documented as the
  app's search-field pattern; candidate for a canonical `SearchField` in Phase 3.

## E12 — Screen `footer` slot vs sibling composition
- **Where:** screens owning a `FlatList` render the list as Screen content and the action bar as a
  sibling (not through the `footer` slot, which is for scrollable shells).
- **Why:** one scroll-owner per screen; the slot contract targets ScrollView shells (wizard screens
  use it). Both compositions are canonical.

## E13 — Overlay presentation consolidation deltas (accepted, value-level)
- Former per-feature backdrops (rgba 0.28 / 0.3 / 0.32 / 0.4 / 0.45) → `theme.colors.overlay.backdrop`
  (0.4 light / 0.55 dark).
- Former picker cards (`background.surface`, radius 2xl/380–300px widths) → `Dialog`
  (`background.primary`, radius lg, max 420) / `Sheet` (radius 2xl top).
- `ContentWhyThisSheet` close-«X» dropped (backdrop/back/buttons close — taxonomy contract).
- `WheelPickerModal` slide → fade (single overlay presentation language).
- `ReminderScreenLayout` footer de-absolutized (Screen `footer` slot), content clearance 120 → spacing.xl.
- All are direct results of one-overlay-system unification; per-pixel deltas are listed here as accepted.

## E14 — Accessibility label unifications (test-visible)
- Person rows: «نمایش پیشرفت X» → «انتخاب X» (canonical PersonPicker row label).
- Time-picker backdrop: «بستن بدون تغییر» → «بستن» (canonical backdrop label).
- Behavior identical in both cases; only the label string unified.

## E15 — Specialized picker content stays custom
- Clock face, Jalali month grid, dose stepper, wheel — hosted INSIDE canonical `Dialog`/`Sheet`.
  Content complexity ≠ fragmentation; the surfaces (scrim/card/dismissal/a11y) are canonical.

## E16 — Fonts (R-1) still open
- No font assets were added (no brand decisions in Phase 2). Architecture stays font-ready:
  single `loadFonts()` wiring point in bootstrap; `typography.fontFamily` tokens exist.
  **Required assets for Phase 3:** Vazirmatn (Persian, Regular/Medium/SemiBold/Bold) and
  Inter (Latin, Regular/Medium/SemiBold/Bold) — TTF/OTF, placed under `assets/fonts/`.

## E17 — R-2 / R-3 remain open (not guessed away)
- R-2 (treatment mock data) and R-3 (draft pattern → form mapping) are feature/data work outside
  Phase 2. No mock data was created or reshaped to "fix" them.

## E18 — progressFixtures hexes
- **Where:** `src/features/progress/testing/progressFixtures.ts`.
- **Why:** server-shaped test fixtures (avatar_color values); data, not UI styling. Path-allowlisted.

## E15 — raw motion numbers in infrastructure (P2 §44)
- **Where:** `src/constants/motion.ts` (the token source itself), `src/lib/motion/*`,
  `src/components/motion/*`, `src/components/ui/Sheet.tsx` (spring/timing configs and the
  `motion.gesture.*` thresholds it consumes), `src/components/feedback/skeleton.tsx`
  (the 700 ms loading pulse loop — a loading-category animation owned by the feedback system).
- **Why:** §44 — infrastructure MAY hold raw values; consumers must not.
- **Enforcement:** `raw-motion` rule + path allowlist (lint:ui).

## E16 — Reanimated imports outside components/motion
- **Where:** `src/lib/motion/*` (easing/transitions factories), `src/components/motion/*`
  (the primitives), `src/components/ui/Sheet.tsx` (canonical sheet owns its drag physics).
- **Why:** §6 ownership — features consume `AnimatedView`/`AnimatedPressable`/`useMotion`, never
  the engine directly. The allowlist is the whole of the sanctioned motion infrastructure.
- **Enforcement:** `raw-reanimated` rule + path allowlist (lint:ui).

## E17 — jest-side worklets resolver + lucide CJS mapping
- **Where:** `jest.config.js` (`resolver: react-native-worklets/jest/resolver.js`,
  `lucide-react-native$` → its CJS build), `jest.setup.js` (`setUpTests`).
- **Why:** Reanimated 4 requires the worklets transform under jest; jest-expo's export-condition
  resolution picked lucide's ESM build (unparseable by babel-jest) — the CJS build is identical
  and revives the 44 suites dead since the icon migration.
- **Delta:** none at runtime; jest-only resolution steering.

## E5 — Slider owns raw Reanimated + gesture-handler (§08/A)
- **Where:** `src/components/ui/Slider.tsx`.
- **Why:** a slider is by definition a drag surface: Pan gesture + a shared
  thumb fraction are the control's core, not decoration — the same class of
  infrastructure as `ui/Sheet` (which the raw-reanimated rule already
  allowlists by path). The value contract stays honest: `accessibilityValue`
  + adjust actions, exact `min + n*step` outputs, RTL-mirrored geometry.
- **Enforcement:** inline `ui-audit:allow(raw-reanimated)` marker on the
  import; any second slider-like control must reuse this primitive instead of
  re-importing Reanimated.

## E18 — Care avatar sheet bottom inset
- **Where:** `src/features/treatment/components/CareAvatarPickerSheet.tsx`.
- **Why:** the modal sheet is outside the screen shell; its bottom row must clear
  the system gesture area. Only the inset hook is used; the canonical Sheet
  continues to own the modal, gesture, backdrop and surface.
- **Enforcement:** inline `ui-audit:allow(safearea-import)` marker.
