# YARA Design System — Phase 2 (Unification)

Single source of truth for the app's UI system after the Phase-2 canonicalization.
Readable by developers, designers, and future AI agents. Visual redesign is **Phase 3** —
everything here describes what EXISTS and is ENFORCED, not aspirations.

> Companion documents: `PHASE-2-MIGRATION-MATRIX.md` (what moved where),
> `PHASE-2-EXCEPTIONS.md` (every deliberate deviation), `PHASE-2-CONSOLIDATION-REPORT.md` (audit).

---

## §1. Purpose & scope
One canonical implementation, API, token source, and documented pattern per semantic UI
responsibility. This document defines those contracts. Out of scope: visual redesign, new
palette/typography decisions, R-1 fonts assets (E16), R-2/R-3 feature work (E17).

## §2. Layering & import rules
```
app/ → features/ → components/{ui,layout,feedback} → theme/ + constants/
```
- Features compose; they never re-implement what `components/` owns.
- **Banned imports** in `features/app/lib/screens`: `@expo/vector-icons`,
  `@gorhom/bottom-sheet`, `react-native-safe-area-context` (ESLint, enforced).
- `safe-area-context` is owned by `app/` (provider), `navigation/` (insets) and exactly one
  component: `layout/Screen`.
- Foundation layers (`theme/`, `constants/`, `components/`, `navigation/`) are exempt from the
  import bans but bound by the token rules (§3).

## §3. Design tokens (the only color/size/motion source)
- **Colors** (`theme.colors`) — **Color System v2** is the source of truth
  (brand violet `#7358E8` · dark brand `#8675FF` · signature lime `#D6FA65` ·
  ink `#101722` · light bg `#F7F8FB` · dark bg `#0B1018` · health `#183D3D`/
  `#5C8374` · warm yellow/sand · plum `#85586F`). Semantic roles —
  `background.*`, `text.*`, `action.*` (incl. `primaryFaint`), `status.*`,
  `border.*`, `overlay.backdrop`, `raw.*`; `dataViz.*` for charts;
  `accent.*` (lime), `health.*` (teal), `warm.*`, `special.plum` semantic
  namespaces; `constants/colors.category` for the 5-color avatar palette.
  Light/dark shapes are pinned equal by `theme/themeCompleteness.test.ts`.
- **Spacing** (`theme.spacing` / `constants/spacing`): 0/2/4/8/12/16/20/24/32/40/48/64 with
  named aliases (xxs…6xl). In-scale raw values are lint-fail; off-scale = documented (E7).
- **Radius** (`theme.radius`): none/xs(4)/sm(8)/md(12)/lg(16)/xl(20)/2xl(24)/pill. Same policy.
- **Typography** (`theme.typography`): display 40/32 · heading 28/24/20/18 · body 18/16/14 ·
  label 14/13/12 · caption 12/11. Raw on-scale `fontSize` is lint-fail.
- **Shadows** (`theme.shadows`): none/xs/sm/md/lg — overlays use `lg`; "flat tint + hairline"
  (`Card flat`) is the zero-elevation idiom.
- **Motion** (`theme.motion`): durations (fast/normal/slow), `pressed.opacity = 0.7` — the ONE
  press-feedback value — and `pressed.scale` (reduce-motion preset zeroes it).
- **Values never change ad hoc.** A new value = a token proposal, not an inline literal.

## §4. Typography & text
`AppText` is the only text primitive: `variant` (the §3 scale), `weight`, `color`
(primary/secondary/tertiary/inverse/error…), `align`, `family` (`persian` default /
`english` / `system`) and `numeric` (`tabular` for fast-changing values). Persian-first;
`textAlign: right` set by consumers where needed.

**P0 fonts (real, loaded):** **Estedad** (Persian) + **Inter** (Latin), weights
400/500/600/700, bundled under `assets/fonts/` and registered per-weight by the bootstrap
loader (`constants/fonts.ts` resolves weight → family, e.g. 600 → `Estedad-SemiBold`).
Failure = system-font fallback, never a crash. The 17-style ramp is pinned by
`src/constants/typography.test.ts` (Display XL 40/52·600 … Metric Small 22/32·600;
line heights per the P0 §25 map; Persian tracking = 0). Native-header exception (E5)
sources all values from tokens. Raw `fontWeight`/`fontSize` literals are lint-fail
(`font-weight` / `font-size` / `font-family` rules in lint:ui).

## §5. Iconography
`AppIcon` wraps the **lucide-react-native** registry: `name: IconName` (type from AppIcon),
`size` (default `theme.icons.md`), themed default color, optional `onPress` (adds hitSlop +
pressed opacity), `strokeWidth`, `style`. Sizes come from `theme.icons` (sm/md/lg/xl).
RTL: static glyphs, row-enter = `ChevronLeft` (E4). No brand logos exist (E3).
Ionicons survives ONLY in the navigation shell + font bootstrap (E1).

## §6. Screen shell & layout
`Screen` owns: safe-area edges (default top+left+right; `noTopInset`, `edges`), status bar
(theme-driven `barStyle`, overridable), keyboard avoidance (iOS padding; `keyboardAvoiding`),
scroll decision (`scrollable` ⇒ `keyboardShouldPersistTaps: "handled"`, no indicator),
`contentPadding` (default `spacing.lg`, 0 = full-bleed), `refreshControl`, and the `footer`
slot (persistent action bar below scroll). Screens with their own lists keep the list as content
children and the action bar as a sibling (E12).
`Header` is the app-bar: `title/subtitle`, back (`showBack/onBackPress`), `leading`/`trailing`
slots, `align`. Feature heroes/action-bars compose their own surfaces from primitives (E10).

## §7. Overlays taxonomy
| Surface | Component | Contract |
|---|---|---|
| Bottom options/pickers | `Sheet` | bottom-anchored, radius.2xl top, `shadows.lg`, backdrop token, closes on backdrop/back, `accessibilityViewIsModal`, NOT drag-dismissable |
| Centered decisions/pickers | `Dialog` | centered card, radius.lg, max 420, backdrop token, same dismissal |
| System confirmations | `Alert` | destructive/OS-level only |
| Transient feedback | Toast (`toastConfig`) | success / error / info, themed |
Specialized picker content (clock, Jalali grid, dose stepper, wheel) lives INSIDE Sheet/Dialog (E15).
Modals are never hand-rolled in features — `<Modal` count in features = 0 (enforced by review;
lint:ui bans gorhom, the last alternate overlay system).

## §8. Buttons & actions
`Button`: variants primary/secondary/outline/ghost/destructive · sizes sm(40)/md(52)/lg(60) ·
`loading` (built-in spinner) · `disabled` (token-driven) · `fullWidth` · `leftIcon/rightIcon`.
Companions: `IconButton` (icon-only, accessibility label required), `TextButton`,
`PrimaryTextButton`, `FloatingActionButton`. Hand-rolled Pressable-buttons are forbidden for
primary CTAs (migrated in Batch 7); pressed feedback is always `theme.motion.pressed.opacity`.

## §9. Inputs & forms
`Input` wraps TextInput with label/error/focus affordances for FORM fields. The app's search
field is a documented composed pattern (icon + clear + cancel — E11); a canonical `SearchField`
is a Phase-3 candidate. `CodeInput` (components/ui) is the one-time-code field.

## §10. Lists, cards & content
`Card`: variants default/outline/flat (+ `padding` scale) — `flat` = tint + hairline, no elevation.
`Divider`, `Chip` (passive badge vocabulary; selection controls are NOT chips),
`ContentCard`/`ContentCampaignCard` for the content feed. Selection rows keep
`accessibilityState.selected`.

## §11. Loading & feedback (decision matrix)
- Inline/row loading → `Spinner` (small) / `Spinner size="large"` (section).
- Page-level loading with message → `LoadingState` (message optional).
- Button busy state → `Button loading` (never a hand-rolled spinner inside a button).
- skeletons → per-feature static-ghost convention (no shimmer lib; E8 alphas).
- Errors → `ErrorState` (retry) / `ErrorBanner` (inline) — never raw alert-only.
- Transient confirmations → Toast; destructive/system decisions → `Alert`.
Raw `ActivityIndicator` exists only inside Spinner/LoadingState/Button (lint:ui-enforced).

## §12. People & avatars
`PersonPicker` is the ONLY "who am I looking at?" surface: Sheet + loading/error/empty states +
selected check + `renderAvatar`/`renderItemDetail` extension slots (progress uses them for tab
pills via a thin adapter). Avatars: `constants/colors.category` palette + `CareRecipientAvatar`
(lucide glyph on colored circle, `theme.colors.raw.white` glyph).

## §13. Calendar & dates
`shared/calendar/jalaliDate.ts` is the ONLY Jalali implementation: the rich calendar API plus
public `toJalaali`/`toGregorian`. Correctness is pinned by `jalaliParity.test.ts` against
14,279 committed fixtures covering **every day of 1900–2100** (verified 100% against the former
jalaali-js port before deletion). Calendar picker pieces (`CalendarPickerModal` on Dialog,
`MonthYearSelector`, `MonthGrid`) are the only calendar chrome.

## §14. Accessibility & RTL
- Roles/labels/states on all interactive primitives; selection rows expose
  `accessibilityState.selected`; overlays are `accessibilityViewIsModal`.
- `theme.accessibility.touchTarget` (44) respected by canonical rows/buttons; `hitSlop` on small
  icon targets.
- RTL: Persian-first layout (`row-reverse`), leading/trailing semantics — never left/right — in
  canonical components; chevrons are static per E4. Charts flip via `useChartDirection`.
- Press feedback: single token (§3 motion); reduce-motion preset zeroes scale.

## §15. Governance
- **Enforcement:** scoped ESLint `no-restricted-imports` + `npm run lint:ui`
  (`scripts/ui-audit-guardrails.js`, 9 rules: ionicons / gorhom / safearea / SafeAreaView /
  ActivityIndicator / hex / on-scale fontSize / spacing / radius / pressed-opacity).
- **Exceptions:** only via `PHASE-2-EXCEPTIONS.md` + path allowlist or inline
  `ui-audit:allow(<rule>)` marker. An undocumented violation breaks CI.
- **Adding a component:** does a canonical one exist (this doc)? If not, add to `components/ui`
  or `feedback` with a contract comment + test, register in the barrel, update this doc.
- **Adding a token:** theme first (light+dark, completeness test), consumers second.
- **Validation cadence for UI work:** `npx tsc --noEmit` · `npx expo lint` · `npm run lint:ui` ·
  targeted jest; full suite before release.
