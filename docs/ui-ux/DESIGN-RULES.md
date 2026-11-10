# Design Rules — gradients, filled/outline, sound, and the Do/Don't handbook

*§2/§6/§63/§70 premium-checklist closure. Every rule below is written FROM the
code — each one names the file that enforces it. If a rule and the code ever
disagree, fix the code first, then this document.*

---

## 1. Gradient rules (§2)

**Where gradients ARE allowed — data and scenes only:**

| Surface | File | Rule |
| --- | --- | --- |
| Area-chart fill | `src/features/progress/components/charts/renderers.tsx` (`LinearGradient` in `AreaRenderer`) | The fade is part of the data ink: series color → transparent, always on `theme.colors.dataViz` slots, never a bespoke hex. |
| Illustration scenes | `src/components/illustration/scenes.tsx` | Gradients live inside the canonical scene set; features compose scenes, they do not paint their own. |

**Where gradients are NOT allowed — chrome:**

- Buttons, cards, sheets, headers, tab bar, badges: flat token fills only.
  This is deliberate, not an omission — `ProfileProCard` carries the explicit
  comment that the Pro block reads "about the product" *without* a gradient.
- Never a gradient where a status tone exists: a "danger" area must read as
  the same `status.error` red it reads as everywhere else (tone → status
  routing is `progressPalette.toneColor`).

**The one-sentence rule:** gradients may fade *data and scenes*; they may
never decorate *chrome* or re-tint a *status*.

---

### Owner-approved Services exception — 2026-11-09

`ServicesHeader` reuses Today’s canonical `WaveHeader` band. The compact
resume card in `ServiceHubView` is the sole card-gradient exception, explicitly
requested by the owner. It reuses **only** `header.secondary.from/to/foreground`
(the existing text-safe wellness band), with no new raw colours, animated
sheens, extra gradients, or status recolouring. All other service cards,
including Pro, stay flat. Pro uses the existing appearance-aware accent
surface/onSurface pair. This exception does not change other screens.

## 2. Filled / outline rules (§6)

The single source of variants is `ButtonVariant` in
`src/components/ui/Button.tsx`:

| Variant | Fill | Use it for |
| --- | --- | --- |
| `primary` | Filled (action.primary) | THE main action of a screen. One per view — two filled primaries means the screen has no hierarchy. |
| `secondary` | Filled soft (primarySoft) | The strong secondary door next to a primary (e.g. CareNetwork's «ورود با کد»). |
| `outline` | Bordered, transparent | An alternative path of equal importance but not the next step (e.g. related-journey doors on the article). |
| `ghost` | Transparent | In-place low-emphasis confirmations (EmptyState's CTA) and inline tertiary actions. |
| `destructive` | Filled danger | Irreversible or account-affecting actions only; never for mere navigation away. |

Iconography follows the same logic: outline glyphs (lucide defaults) are the
app-wide voice; a filled glyph appears only inside a filled token surface
(checkbox checked box, toast severity icon on its soft wash). Icon fills are
never used to *convey state* alone — that is what `accessibilityState` and
the token color change are for.

**The one-sentence rule:** fill = "this is the step", outline = "this is an
alternative", ghost = "this is available, quietly"; state is never carried by
fill alone.

---

## 3. Sound rules (§63)

The app's interaction feedback channel is **semantic haptics, not sound**.

- The canonical map is `src/lib/haptics/index.ts`: `selection`, `sheetSnap`,
  `toggle`, `success`, `error` — each mapped to one platform preset, each
  gated by the user's `hapticsEnabled` setting.
- Features call `haptic("selection")`-style EVENTS; calling `expo-haptics`
  directly from a screen is a violation (the gate + the user setting live in
  one place).
- `expo-av` appears only in notification channels (`lib/settings/
  notificationChannel.ts`, `app/offline/localNotifications.ts`): sound is a
  *notification delivery* property the OS controls, never an in-app UI sound.
- There is no UI success/failure sound and there must not be one: sound
  cannot be a required channel (silent contexts), so feedback contracts are
  visual + haptic + announced (live region) — never audio-only.

**The one-sentence rule:** events through `lib/haptics`, delivery sounds
through the OS notification channels, and no required-to-hear UI audio.

---

## 4. Do / Don't handbook (§70)

The rules that keep this codebase premium. Each entry cites its enforcement.

### Motion

- **DO** name durations and presets (`motion.choreography`, `DurationName`,
  `enter="fadeUp"`); numbers never appear in features.
  *(`src/constants/motion.ts`, `src/lib/motion/transitions.ts`)*
- **DO** stagger siblings with `useStaggerDelay(index)` — base/step/cap come
  from tokens; a hand-written `delayMs: 83` is a bug.
  *(`src/lib/motion/choreography.ts`)*
- **DON'T** animate meaning: every animated confirmation keeps its message in
  a live region or text (SuccessState, Toast, StaleIndicator).
- **DON'T** fear reduced motion — the presets collapse to duration 0 by
  themselves; components never need a special reduced branch.
  *(P2 §57 contract in `transitions.ts`)*

### States & honesty

- **DO** mirror state into `accessibilityState` (`checked`, `selected`,
  `busy`, `disabled`) on every control. *(`ui/Checkbox`, `ui/Radio`,
  `ui/Input` — the P1 contract)*
- **DO** distinguish "working" (`loading`) from "off" (`disabled`).
- **DON'T** invent data: no fake streaks, points, badges, or synthetic health
  values; empty means empty (UX-027 — «چیزی ثبت نشده» ≠ «همه انجام شد»).
- **DON'T** dead-end: an empty state ships a door only when an in-app
  destination truly exists (`EmptyState` `actionLabel` /
  `secondaryActionLabel`); otherwise the honest text stands alone.
  *(`src/components/feedback/EmptyState.tsx`)*

### Color & charts

- **DO** take chart colors from `theme.colors.dataViz` via
  `progressPalette.dataVizColor`; the palette is CVD-audited (§42/A — every
  series pair ≥ ΔE 15 under simulated deuteranopia/protanopia/tritanopia and
  ≥ 3:1 on the surface). Changing a slot means re-running the simulation.
- **DO** keep the non-color channel: `seriesDashPattern` dash families and
  the LineRenderer touch readout name values in TEXT.
- **DON'T** use tones (`positive`/`danger`) directly as hex; route them
  through `toneColor` so a missed dose is the same red everywhere.

### Layout & RTL

- **DO** mirror rows with `flexDirection: "row-reverse"` (this app never
  calls `forceRTL`); logical order in JSX = screen-reader order.
  *(nav declaration comment in `mainTabs.ts`)*
- **DO** keep touch targets ≥ the accessibility minimum
  (`theme.accessibility.touchTarget`, hitSlop from theme).
- **DON'T** absolute-position text over text, or let decoration enter the
  a11y tree (`accessibilityElementsHidden` on decorative bars/lines).

### Feedback surfaces

- **DO** use Toast for transient confirmations — TOP position contract,
  severity timing map (`TOAST_VISIBILITY_MS`: success 2500 / info 3000 /
  error 4000 ms, error longest), optional action affordance.
  *(`src/components/feedback/toastConfig.tsx`)*
- **DO** show the honest refresh cue (`StaleIndicator`) when cached data is
  being revalidated — data never blanks out for a spinner on revisit.
- **DON'T** block a whole screen on a background refresh; spinners belong to
  first loads, not revalidations.

### Search & input

- **DO** record a search as "recent" only when it led somewhere (an opened
  answer), and offer the list back while the field is empty.
  *(§24/A — `useRecentSearches` + `RecentSearchesRow`)*
- **DO** let Slider produce only exact steps and expose
  `accessibilityValue` + adjust actions — a finger is never the only way to
  move it. *(`ui/Slider`)*
