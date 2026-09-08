# PHASE 3 — Visual Baseline (audit BEFORE redesign)

**Honesty note (method):** this sandbox has no Android/iOS simulator, device preview, or visual-
regression infrastructure. The baseline below is therefore a **rigorous code-level audit**: every
major surface was re-read at source level (theme → primitives → shell → flagship screens → flows),
mapping each visual decision to its token/stylesheet. **No rendered-output comparison is claimed.**
Phase 3 changes are validated structurally (tokens/tests/guardrails), and the limitation is carried
into the final report.

Entry gate (all green): tsc 0 · jest 612/612 · lint 0e/107w · lint:ui 0/357 · Phase 2 = READY_FOR_PHASE_3.

## 1. Foundation state (what already reads "premium")
- Palette is already the right DNA: pale app background `#F8FAFC`, white surfaces, trust-blue
  accent `#2F6BFF`, calm semantic ramp; health statuses (taken/upcoming/missed/pending) exist.
- Type scale line-heights are generous and Persian-friendly (body 16/28, heading 20/32).
- Spacing/radius/shadow scales are disciplined; `shadows` ramp is subtle (0.04–0.12 alpha).
- Icon system is unified Lucide outline @2px with a size scale.
So Phase 3 is a **polish/elevation job, not a repaint**.

## 2. Major inconsistencies found (the work list)

### Surfaces / overlays
- **Dialog is pale, Sheet is white**: `Dialog` card = `background.primary` (#F8FAFC) while `Sheet`
  body = `background.surface` (#FFFFFF). One overlay language requires one overlay surface.
- No `elevated` surface semantic: "elevated" is expressed as ad-hoc `shadows.*` pairing.

### Today (flagship) — highest visual leverage
- `TodayHeader` is an icon toolbar with **no identity/context**: profile/messages/calendar icons
  floating, streak shown as raw digits + **emoji 🔥** (cross-device rendering risk, off-brand),
  unread badge uses raw `borderColor: 'white'` and raw `fontSize: 10`.
- `ReminderTimelineItem` (the product's core row): tinted `background.secondary` boxes; status is
  **text-only, color-first** («انجام شد» `status?.success || 'green'` raw fallback; no icon) —
  violates not-color-alone; completed rows have no dimming; action buttons are hand-rolled
  `Pressable` chips (competing primary style vs canonical `Button`).
- Today empty state is inline (icon + text), not the canonical `EmptyState` icon-circle language.
- Completed-section header is a bare pressable row; no selected/expand affordance styling.

### Treatment
- `TreatmentItemCard` uses `TouchableOpacity activeOpacity={0.7}` (raw press literal, off-token
  0.7-vs-0.82-vs-0.85 mix across the app).
- Section cards don't express the icon-in-tinted-circle pattern consistently; hierarchy between
  section header and item rows is weak (both near-white boxes).

### Buttons / press language
- `Button` pressed = raw `0.82`, disabled = raw `0.5`; other surfaces use 0.7 token or `activeOpacity
  0.7`. **Three competing press feedbacks** (0.7 / 0.82 / activeOpacity).
- Primary vs secondary is clear; ghost size-sm used for empty-state CTA is fine.

### Navigation
- Tab bar is quiet and correct but: hairline uses `border.primary` (heavier than needed), label
  `fontSize: 12` hard-coded (token exists), icon color handling standard. No selected indicator
  beyond tint (acceptable — avoid over-design).

### Empty/loading/error
- `EmptyState` exists and is canonical but its icon floats bare (no container) — reads flat vs the
  inspiration's soft-circle language.
- Loading: vocabulary is now canonical (Spinner/LoadingState/Button); skeletons are per-feature
  static ghosts (consistent alphas 0.45/0.65) — acceptable, geometry matching is per-feature.

### Forms
- `Input` family is solid (52 height, md radius, focus/error borders). The search pattern remains
  5 hand-rolled compositions (E11) — the largest remaining "not one family" control.

### Calendar
- `PersianWeekCalendar`: selected day = solid primary pill (good); weekday labels tertiary (fine);
  month header plain text between two chevrons (no surface treatment); day-name/number hierarchy OK.
- `CalendarPickerModal` (Dialog): functional, minimal; year overlay plain.

### Account / Support / flows
- Profile hub already sectioned (identity / progress / settings groups) — mostly coherent.
- Support channel rows: bordered boxes with icon+label+chevron — consistent but flat; differentiation
  between channels is text-only.
- Reminder selection cards (`ReminderPatternCard` etc.): selected = primary border (Phase 2) — needs
  the full selected language (surface + border + check) consistently across wizard steps.

## 3. Interaction-state problems
- Press feedback: 0.7 vs 0.82 vs 0.85→0.7 vs activeOpacity 0.7 (see above) — unify to token.
- No `interactive/selected` Card contract (each list re-invents).
- Icon buttons in headers have hover/press states only ad-hoc.

## 4. RTL notes
- Hand-mirrored layout is consistent (row-reverse + ChevronLeft affordance; carousel calendar kept).
- Timeline time column and day-week order verified correct in code.

## 5. Raw/visual debt (lint:ui-visible)
- Raw hexes: `'white'` badge border, `'green'` fallback, camera overlay (allowlisted), fixtures (allowlisted).
- Off-scale fontSize: 5 sites (10/15/22/30/32-colon) — badge count and picker numerals.

## 6. Highest-leverage areas (priority order)
1. Overlay surface unification + press-feedback unification (system-wide coherence).
2. Today header + reminder row family (flagship first impression).
3. Card interactive/selected contract (treatment/reminder/selection rows become one family).
4. EmptyState icon-circle premium language (all empty moments at once).
5. Button/Input micro-refinement + SearchField canonicalization.
6. Tab bar hairline/label tokens (quiet shell polish).
