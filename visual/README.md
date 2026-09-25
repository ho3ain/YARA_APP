# Visual Regression — YARA (P5-35)

Two deterministic layers protect the frozen P0–P4 design system:

## Layer 1 — DOM baseline matrix (`matrix.test.tsx`)

Renders a canonical matrix of components × themes × states and compares the
serialized React Native host tree **exactly** against reviewed JSON baselines
in `visual/baselines/`. Catches: structure drift, spacing/typography token
swaps, state wiring, a11y-label loss, theme leaks, RTL layout order.

- **Determinism:** no network, no clock, no randomness. Fixture data carries
  fixed dates (`2026-05-09`…); themes are injected, animations settle via the
  jest Reanimated mock.
- **Workflow:**
  - `npx jest visual/matrix` — CI/compare gate (any drift fails).
  - `npm run visual:approve` — regenerate baselines **after a human reviews
    the diff** (env `VISUAL_UPDATE=1` under the hood). Never approve blindly.
- **Thresholds:** exact match (DOM strings) — there are no antialiased
  regions in DOM space, so zero tolerance is correct here. Sub-pixel noise
  does not exist at this layer.
- **Scope note:** 15 baselines = representative canonical states (not every
  screen). Adding a state = adding a case + `visual:approve`.

## Layer 2 — token contrast gates (`contrast.test.ts`)

The P4 real math, permanent: every text pair ≥ 4.5:1 (with the documented
`text.disabled` exemption) and every chart series ≥ 3:1 (WCAG 1.4.11) in
**both** themes, computed from the resolved runtime hex values.

## Layer 3 — PNG screenshots (NOT RUN)

True pixel screenshots need an emulator/device harness (Detox/Maestro +
recorded iOS/Android runners). This environment has none, so pixel capture is
**NOT RUN** — reported honestly in the P5 §36 device matrix. The matrix above
was designed to accept a PNG layer side-by-side later: case names are
screenshot names, the approve flow is identical, and the deterministic
fixture freeze (§8.3) applies unchanged.
