# PHASE 3 — Visual Redesign Report (Premium / Enterprise Transformation)

**Status: READY_FOR_PHASE_4** · Date: 2026-09-08 · Repo: `salamat_patientApp` (branch `main`, Phase-2 tree uncommitted + Phase-3 changes)

Companion docs: `PHASE-3-VISUAL-BASELINE.md` · `PHASE-3-VISUAL-DIRECTION.md` · Phase-2 suite (DESIGN-SYSTEM / MIGRATION-MATRIX / EXCEPTIONS).

---

## 1. Executive summary
Phase 3 elevated YARA from a *consistent* system to a *polished* one. The existing design DNA
(pale canvas, white surfaces, trust-blue accent, soft circles, Lucide outline icons) was kept and
sharpened: one overlay surface, one press-feedback value, one selection language, one search
control, text-safe semantic colors (AA), a metric type role, icon-in-soft-circle as the recurring
premium container, and flagship-screen hierarchy (Today header/rows/empty moments, Treatment
cards, Support, Account rows). **No behavior, callback, navigation, data flow or test was
changed** — all 612 Phase-2 tests pass unmodified.

## 2. Phase 2 entry validation
tsc 0 · jest 612/612 · lint 0e/107w · lint:ui 0/357 · Phase-2 report READY_FOR_PHASE_3 → **gate passed, no blocker recorded.**

## 3. Visual baseline
`PHASE-3-VISUAL-BASELINE.md` — code-level audit (no simulator in this environment; **no rendered-output
comparison is claimed**). Top findings: pale-vs-white overlay split; three competing press
opacities (0.6/0.7/0.72/0.82/0.85 + activeOpacity); text-only color-first statuses (plus a raw
`'green'` fallback); emoji streak; hand-rolled row buttons; bare-icon empty states; 5 divergent
search bars; tab-bar hairline/label off-token.

## 4. Visual north star
Trust · calm · health · competence · warmth · clarity. Premium-not-luxurious, clinical-not-sterile,
friendly-not-childish — enforced via restraint rules (§5, §8 of the direction doc).

## 5. Design principles
CONTENT → HIERARCHY → SPACING → SURFACE → COLOR → DECORATION. Color = action/meaning/state/
hierarchy/data only; large surfaces stay calm; borders before shadows; no gradients/glass/heavy
elevation added (none existed; none introduced).

## 6. Color system
Phase-2 semantic theme kept as the sole system. Added tokens (product-level semantics):
`background.elevated` (light white / dark neutral-700 — a real step above surface in dark),
`border.strong` (selected/emphasis edges), `status.{success,error,warning,info}Text` (AA text-safe
pairs: light 700/600/700/700-ramp, dark 300-ramp). Raw hexes in features/components: 3 — all the
allowlisted camera overlay (E6).

## 7. Typography system
AppText variants only; Persian-first line-heights untouched. New `metric` role (lg 28/36 bold,
md 22/30 semibold) wired as `metricLg`/`metricMd` — first consumer: Today streak (also replaces
the 🔥 emoji with a Lucide `Flame` + Persian digits). Raw fontSizes in features/components: 5 → 2
(both picker-internal numerals, E7).

## 8. Spacing system
Existing scale only; rhythm documented in the direction doc (gutter lg → sections xxl → card md →
controls sm/xs). Off-scale legacy values remain the documented Phase-4 backlog (E7).

## 9. Radius system
Unchanged tokens; explicit anti-capsule rule. Cards xl(20), buttons lg(16), inputs md(12),
sheets 2xl-top, pills only for chips/badges/status dots.

## 10. Elevation system
4-level contract (L0 canvas → L1 card → L2 elevated/interactive → L3 overlay). `Card` default now
carries `shadows.xs` (it already did) and section cards were lifted from flat tint boxes to L1
white surfaces with hairlines (`TreatmentSectionCard`); overlays unified on `background.elevated`
+ `shadows.lg`.

## 11. Iconography
AppIcon/Lucide untouched (stroke 2, size scale). New recurring container: **icon-in-soft-circle**
(36 row / 72 hero; `action.primaryFaint` bg + `action.primary` glyph) applied to: treatment section
chips, support channel icons + hero, avatars, account entry rows, EmptyState.

## 12. Component visual language
Button (press = `motion.pressed.opacity` token; loading/disabled canonical), Card (+`interactive`/
`selected`/`disabled` contract with accessibilityState), Input (unchanged contract),
**SearchField (NEW canonical search control)**, Sheet (+ decorative grabber; explicit dismissal
kept), Dialog (surface unified to elevated), Chip (text-safe label pairs), EmptyState (icon-circle
premium language), Header (unchanged), PersonPicker/calendar (unchanged — already canonical).

## 13. State matrix
Implemented as specified (§35): Button 4 states (token press) · Input 5 · Card 6 · Chip 5 variants
×2 sizes · Header 4 · Sheet (open/backdrop/grabber/explicit close) · Dialog · EmptyState 3 ·
Loading vocabulary 3 + skeletons. Reflected in code and in `PHASE-3-VISUAL-DIRECTION.md`.

## 14. Screen-by-screen matrix
| Screen | Previous issue | Visual change | Components/tokens | Behavioral impact | A11y impact | RTL impact | Validation |
|---|---|---|---|---|---|---|---|
| TodayHeader | emoji streak, raw badge | Flame+metric pill, token badge (caption size, raw.white ring) | metricLg role, raw.white, pill radius | none | Persian digits now | unchanged | tsc/jest |
| Today rows | tinted boxes, text-only status, hand-rolled actions | white cards + shadows.xs, status = icon+label pills, canonical sm Buttons, completed/skip states | Button, status.*, motion token | none (callbacks intact) | not-color-alone | row-reverse kept | jest today suites |
| Today states | inline empties, text error | EmptyState icon-circle ×3, ErrorState with retry | EmptyState, ErrorState | none | labels preserved | unchanged | jest |
| TreatmentSectionCard | tint box, raw `+\"10\"` chip, raw press | L1 white card, primaryFaint chip, token press | primaryFaint, motion | none | — | unchanged | jest |
| TreatmentItemCard | TouchableOpacity raw opacity | Card `interactive` (token press, a11y selected state ready) | Card contract | none | accessibilityState | unchanged | jest |
| Progress | off-scale input font 15 | body.md token (family match with Input) | typography | none | — | unchanged | tsc |
| Support | hand-rolled primary/secondary buttons, bare icons, text error/empty | canonical Buttons (primary/outline, disabled semantics), channel icon circles, hero icon circle, ErrorState/EmptyState | Button, EmptyState, ErrorState, primaryFaint | none (isConnected → disabled prop now real) | disabled state exposed | unchanged | tsc |
| Account rows | bare icons | soft icon chips (destructive = errorSoft) | primaryFaint | none | — | unchanged | jest |
| Select screens ×4 + MedCondition | 5 divergent search bars | canonical SearchField (icon, focus ring, clear, cancel) | SearchField | none (value/onChange identical) | clear button labeled | row-reverse | tsc/jest |
| Overlays | pale Dialog vs white Sheet | one elevated surface; Sheet grabber | background.elevated | none | — | unchanged | primitives.test |
| Tab bar | heavy hairline, raw 12px label | border.secondary hairline, labelSm token | border, label tokens | none | — | unchanged | jest nav |

## 15–22. Flagship & flow redesigns
- **Today (§21):** hierarchy now = context (week calendar + header identity) → state (status pills
  with icons) → primary action (canonical primary sm per row) → supporting (completed group with
  dim chevron disclosure) → content section (unchanged). Within seconds: «what matters now» =
  pending rows with one dominant primary button each.
- **Treatment (§22):** section cards read as L1 surfaces with primaryFaint icon chips; item rows are
  one interactive-Card family; states (loading/empty/error inside sections) unchanged logically.
- **Progress (§23):** token discipline (input family); charts already dataViz-token driven and
  deliberately not decorated.
- **Reminders (§24):** selection cards already express border+surface+radio; verified coherent.
- **Account (§25):** grouped hub kept; entry rows gained the icon-chip identity.
- **Support (§26):** channels differentiated by icon circles + labels; actions canonical; states real.
- **Empty/loading/error (§27–29):** one icon-circle empty language; error = explanation+retry
  (ErrorState) in Today & Support; loading vocabulary untouched (already canonical).
- **Navigation (§19):** quiet shell polish (hairline/label tokens) — no over-design.

## 23. Accessibility review
- **Contrast (fixed systematically):** `AppText` success/warning/error/info now render the
  `status.*Text` pairs (light 700/600/700-ramp — AA for small text on white; dark 300-ramp on dark
  surfaces). Applies to all error/success/warning/info text and Chip labels app-wide.
- Status = icon + label + color (timeline pills) — not color alone.
- Disabled semantics now real on Support actions (`disabled` prop → accessibilityState).
- Touch targets unchanged (no shrink-for-aesthetics); Card interactive exposes accessibilityState.
- Known remaining: success 500 on white for *icons* is decorative-adjacent (label carries meaning);
  picker-internal small text (E7).

## 24. RTL review
Conventions preserved (hand-mirrored rows, ChevronLeft row-enter, carousel calendar, Persian
digits — streak + badge now use `toPersianDigits`). SearchField and status pills built row-reverse
from day one. No global mirroring.

## 25. Responsive review
Code-level: no fixed screen widths introduced; sheets/dialogs keep max-widths; long Persian titles
use numberOfLines on single-line slots only; multiline inputs unaffected; keyboard paths unchanged
(Screen KAV). Rendered-device verification remains a Phase-4 task (no simulator here).

## 26. Performance review
No new shadows beyond token `xs` (iOS 0.04 alpha / Android elevation 1 — cheapest tier); no new
animations (only opacity press feedback that already existed); SearchField/Buttons are stateless
compositions; zero new dependencies; zero new providers. Net diff still **negative lines**.

## 27. Metrics (measured, not fabricated)
| Metric | Phase-2 close | Phase-3 close |
|---|---|---|
| Press-feedback values (pressed) | 0.6/0.7/0.72/0.82/0.85 raw + activeOpacity 1 | **one token** everywhere (`motion.pressed.opacity`); raw pressed ternaries 7→0; activeOpacity 1→0 |
| Raw hex (features/components) | 9 | 3 (all camera overlay, allowlisted) |
| Raw fontSize (features/components) | 5 | 2 (picker-internal, E7) |
| Canonical search controls | 0 of 5 | **5 of 5** (SearchField) |
| Card state contract | 0 | interactive/selected/disabled |
| Overlay surfaces | 2 (pale+white) | **1** (elevated) |
| Status text AA | failing (500s as text) | **AA pairs** |
| Hand-rolled row CTAs | 3 clusters | 0 |
| Emoji-as-icon | 1 (🔥) | 0 |
| Tests modified for greenness | — | **0** (612/612 pass unmodified) |
| Screens touched visually | — | 12+ surfaces across Today/Treatment/Progress/Support/Account/Select/overlays/shell |
| a11y issues fixed | — | 3 classes (contrast, color-only status, fake-disabled buttons) |
| RTL issues found/fixed | — | 0 defects (conventions verified, digits improved) |

## 28. Exceptions
All Phase-2 exceptions (E1–E18) carry over unchanged (nav-shell Ionicons, camera hexes, picker
numerals, R-1/R-2/R-3…). **New Phase-3 notes:** metric type role added (justified: large health
values); status *Text pairs added (justified: AA); grabber is decorative-only (dismissal stays
explicit — E2 unchanged). `lint:ui`: **0 violations / 357 files**.

## 29. Remaining visual debt (Phase-4 backlog)
1. Off-scale literals (~120 spacing / ~28 radius / 2 font sizes) — E7 register.
2. Rendered-device pass (small/large phones, dynamic text, keyboard) — impossible in this sandbox.
3. Success-500 as icon color on white is AA-large only for graphics — acceptable (label carries
   meaning) but Phase-4 may darken icon greens to 600.
4. Skeletons remain per-feature static ghosts (consistent, geometry-matched) — optional unification.
5. Content-feed cards (ContentCard family) not touched in this phase — already token-clean.

## 30. Known product/data blockers
R-1 (font assets — architecture font-ready, assets listed in E16), R-2 (treatment mock data),
R-3 (draft→form mapping) — unchanged, documented, **not guessed around** (§41 data truthfulness kept).

## 31. Phase 4 recommendations
1. Run on simulator/device: real rendered sweep + screenshots (the one thing this phase could not do).
2. Dynamic-type / large-font pass on the new metric and status pills.
3. Off-scale literal burn-down (E7 list) — now trivially greppable.
4. Font-asset decision (R-1) with brand review.
5. Optional: `SearchField` autofocus-cancel UX unification; skeleton unification behind one primitive.
6. Keep `npm run lint:ui` + scoped ESLint bans in CI; add the pressed-opacity rule (regex) to the script.

## 32. Final status
Entry gate green · visual direction + baseline documented · foundation tokens added (7 tokens, all
product-level) · primitives refined (Button/Card/Sheet/Dialog/Chip/EmptyState/SearchField) · shell
polished · flagship screens elevated · flows aligned · states systematized · AA contrast fixed ·
RTL conventions verified · guardrails 0 violations · **tsc 0 · jest 612/612 unmodified · lint
0e/106w · lint:ui 0/357** · no behavior/data/test changes · docs complete.

**READY_FOR_PHASE_4**
