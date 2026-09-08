# PROGRESS IMPLEMENTATION REPORT — F07 refinement (Prompt 9)

**Date: 2026-09-08 · Method: CURRENT → UNDERSTAND → DECIDE → IMPLEMENT → VERIFY · Status: COMPLETE (PD-13 resolved from repository contract evidence; device items UNVERIFIED)**

---

## 1. Executive Summary

Progress was already the app's healthiest feature; this phase made it *explain itself* without inventing anything. Three deliverables:

1. **PD-13 resolved** from the actual data contract — the backend's `ProgressSeriesPoint.value: number | null` and the test fixtures (a real `0` and a `null` on the same day of the same chart) prove that **zero = data, null = gap**. The renderers already drew this truthfully (pen lifted on null, no interpolation). What was missing — the *explanation* — is now a shared interpretation layer: a restrained «N روز بدون داده» note on cards with gaps, and never a fabricated cause.
2. **TS-PROG-A11Y-001 implemented**: every drawn chart now exposes a generated Persian summary (metric · window · data days · missingness · the values' direction) from the **same** view-model the eye sees — one source of truth, no drift possible.
3. **Trend semantics** (§20/§21): direction is pure chronological first→last arithmetic over finite values of a single series, with no threshold and no forced "stable" — fewer than two finite points yields no direction at all. Direction words describe the *values* (صعودی/نزولی), never health.

Everything else was verified healthy and preserved byte-for-byte in behavior: skeleton-first geometry, PersonPicker adapter, `useChartDirection`, per-card windows, export staging (already truthful: «claims a delivery only when the server says one happened»), navigation entry.

**Gates:** `tsc --noEmit` **0** · `expo lint` **0 errors / 34 fixable warnings (baseline held)** · `lint:ui` **0 violations / 367 files** · `jest` **785/785, 75/75 suites** (Phase-8 baseline 768 + 17 new = 785 exact).

## 2. Current → Target

| Aspect | Before | After |
|---|---|---|
| Chart gap | Silent hole in the line (UX-037) | Truthful gap **plus** one restrained note «۱ روز بدون داده» / «N روز بدون داده» (tertiary color, `CircleDashed` marker, exactly once per card) |
| Zero vs missing | Visually correct, semantically undocumented | Locked by tests at the interpretation layer: zero counts as data, never as missing; null never becomes a value |
| Chart screen reader | No plot semantics at all (title text only) | `accessibilityRole="image"` + generated Persian summary on the plot: «وزن؛ ۱۹/۲/۰۵ تا ۲۱/۲/۰۵؛ ۲ روز دارای داده؛ ۱ روز بدون داده؛ روند صعودی از ۷۰ به ۷۱.۴۰.» |
| Trend direction | Nonexistent | Data-driven (single series, ≥2 finite points): صعودی/نزولی/بدون تغییر — values only; `null` otherwise; multi-series charts get counts+gaps but no invented single direction |
| Freshness | Not surfaced | **Correctly still not surfaced** — the aggregate contract has no freshness field; inventing one is forbidden (§23/§49). Documented below. |
| Everything else | Healthy | Unchanged (see §11) |

## 3. Product Role

Unchanged by design: Progress answers **"چه اتفاقی در طول زمان افتاده؟"** — trends, history, shareable reports. It still contains no daily-action surface (Today), no management (Treatment), no scheduling (Reminders). The refinement added comprehension (gaps, summaries), not features. No gamification was introduced; nothing fake was celebrated.

## 4. Entry Point

**My Profile (Profile hub) → پیشرفت — preserved.** `ProfileHomeScreen` navigates `Root.Progress`; the full-screen flow, back affordance (only when pushed over something), and `Progress.Customize/ExportPdf/OnlineView/GrantedView` routes are untouched. **No new global navigation entry was introduced** — the diff contains no changes to tabs, Today, Treatment, or Settings.

## 5. Data Contract Investigation (the §12 chain, traced)

```
GET /progress/aggregate?patient_id&tab[&range&from&to]     (one call per window)
  → ProgressAggregateResponse
      .range {from_day_key, to_day_key, days, timezone}      ← period authority (backend)
      .subject {patient_id, display_name, access_kind}       ← person authority (server re-resolves from JWT)
      .tabs[tab].charts[] → ProgressChart
            .type (line|bar|stacked_bar|distribution|progress)  ← backend DESCRIBES, app decides renderer
            .summary {value: number|null, label, tone}
            .series[] → { points: [{day_key: "YYYY-MM-DD", value: number|null}] }
            .empty: boolean                                     ← backend-declared emptiness
            .axis {unit, min, max, reference}
  → buildChartViewModel (progressChartModel.ts)                ← reshape only, never interpret
      values: Array<number|null> (null = gap; non-finite dropped to null)
      categories: contiguous day_keys first→last point, draw-order (RTL mirrored)
  → renderers (buildPath: pen lifted on null → a visual GAP; 0 drawn at baseline)
```

**Key facts:** the backend owns all aggregation/timezone/Jalali computation; `patient_id` is a request, not an authority; `day_key` is subject-local and rendered only through the parity-pinned Jalali layer. Extra per-card windows are fetched as separate real requests (a card shows the range it claims).

## 6. PD-13 Decision — RESOLVED (repository evidence)

**Discovered semantics:**

- `value: 0` = **a real zero** — data. Drawn at the baseline; never "missing".
- `value: null` = **no usable numeric value for that day** — a gap. Never drawn, never bridged, never zero-filled.
- The backend *deliberately emits both on the same day of the same chart*: fixture `DAILY_STATUS_CHART` has `taken: null` and `missed: 0` on `2026-05-11`. This is the contract distinguishing the two states explicitly.
- What null does **not** encode: *why* the day has no value (not recorded vs device off vs not applicable). No reason code exists anywhere in the contract.

**Implementation:** the verbal layer therefore says exactly what the contract knows — «N روز بدون داده» — and never a cause («ثبت نشده», «دستگاه…» are contract-unproven words and are test-locked *out*). Visual language: the existing pen-lifted gap, plus one tertiary-color note per card (§17 restraint; no warning cards, no red).

**Evidence:** `src/lib/api/endpoints/progress.ts` (`ProgressSeriesPoint`), `progressFixtures.ts:119` (null) vs `:131` (0 on same day), `renderers.tsx buildPath` (penDown=false), `progressChartModel.ts` (null/non-finite → null; comment trail).

## 7. Gap Handling (final semantics)

| State | Meaning | Rendering |
|---|---|---|
| Zero | Real measured zero | Point/bar at baseline; counts as data; **no** missing note |
| Missing (null) | No usable value in the window | Line gap (pen lifted); counted in «N روز بدون داده» |
| Partial | Some days with data, some without | Normal chart + the missing-days note; days-with-data also spoken («۲ روز دارای داده») |
| Empty (`chart.empty` or no finite values) | Nothing drawable | Existing summary-card/EmptyState degradation (unchanged; «بدون داده در این بازه» in the a11y summary) |
| Loading | Fetch in flight | Existing skeleton-first geometry (unchanged) |
| Error | Fetch failed | Existing per-card inline error + retry (unchanged) |
| Unavailable/offline | No connection | Existing offline banner + cached data (unchanged) |
| Stale | — | **No indicator exists and none was added**: the contract provides no freshness timestamp (§23). The offline banner is the only freshness-adjacent claim and it is conditional on real connectivity state. |

## 8. Chart Accessibility (TS-PROG-A11Y-001)

- **Source of truth (§19):** `progressChartInsights.ts` reads the *same* `ChartViewModel` the renderers draw. The visual note and the spoken summary come from one `buildChartInsight` call per card — drift is structurally impossible.
- **Summary shape (generated, real data only):** `{title}؛ {window}؛ {N} روز دارای داده؛ {M} روز بدون داده؛ روند {صعودی|نزولی} از {first} به {last}` — window from `buildWindowLabel` (the actual covered Jalali days, not just the nominal range); numbers via the canonical `formatSummaryValue` (Persian digits, display units). Empty window: «بدون داده در این بازه.»
- **Direction rule:** chronological first→last finite value, recovered from the day keys themselves (not draw order) so RTL can never flip the meaning (test-locked). Multi-series charts: no single direction is fabricated; counts and gaps are still spoken.
- **Plot exposure:** `accessible` + `accessibilityRole="image"` + the summary as label — the plot is one stop for the screen reader instead of silent SVG.
- **Device validation: UNVERIFIED** (TalkBack/VoiceOver walkthrough pending; §16).

## 9. Person Context

Unchanged and re-verified: `PersonSelectorBar` + `PersonPickerSheet` (server-driven `GET /progress/persons`, `useProgressSubject` falls back to self on a stale/revoked id), one dashboard query per (person, tab); extra-window card fetches carry the same `patient_id`. The header names the person; every chart, summary, note and export derive from the same aggregate subject. The existing dashboard tests (person picker open/re-read, permitted tabs, stale-id fallback) remain green. No stale person/data mixture: `keepPreviousData` only bridges within the same query key; person switch = new key.

## 10. Export

Verified truthful and **unchanged** (UX-038 stands): staging person → email → month; only backend-reported months offered (empty months disabled with the server's own reason); masked recipient; success copy follows `status`/`emailed`/`delivery_note` — a logging transport cannot produce «ارسال شد» («claims a delivery only when the server says one happened» — test-locked); duplicate submissions name the in-flight job. The dashboard's export doors route exactly two ways. No changes were needed; none were made.

## 11. Visual Refinement

Deliberately minimal (§42): the card gains one caption row (`CircleDashed` icon 12px + captionSm tertiary «N روز بدون داده») and the plot becomes a single accessible stop. No new cards, no trend badges, no decoration, no color-as-only-signal (the note is textual, not color-coded), no motion changes. Hierarchy remains insight-first at card level: the summary value + label sit above the chart (takeaway → evidence), which is the realized §5 hierarchy; a per-chart "insight headline" was **not** invented beyond what the data supports.

## 12. RTL / Persian

`useChartDirection` remains the authoritative axis mirror (invariant 4); the insight layer is direction-proof by construction (chronology from day keys, test-locked against RTL/LTR divergence). All new copy is Persian-first with Persian digits; the Jalali window uses the parity-pinned engine; icons: `CircleDashed` is direction-neutral (no forced mirroring). Long-string behavior relies on existing card layout (numberOfLines + wrapping already in place). Device visual pass: UNVERIFIED.

## 13. Responsive

No layout-structure changes were made (one caption row inside the existing card flow). The plot keeps `minHeight: 120` and the existing width-measured SVG; the note wraps naturally. Small-phone/large-text verification: **UNVERIFIED — DEVICE REQUIRED**.

## 14. Accessibility

**Implemented (code + tests):** plot summaries (metric/period/count/missingness/direction), restrained visible missing-days note (never color-alone), all on the shared interpretation source. Existing a11y (menu labels, retry buttons, skeleton announcement) untouched.
**Device-unverified:** actual screen-reader reading order and phrasing comfort (TS-PROG-A11Y-001 device pass), touch targets on the note row (non-interactive caption), dynamic-type reflow.

## 15. Tests

**Added — 17 tests, 2 new suites (nothing deleted or weakened):**

| Suite | # | Locks |
|---|---|---|
| `utils/progressChartInsights.test.ts` | 11 | PD-13 core: zero stays zero/data · null stays missing/never bridged · **0 and null on the same day told apart** · whole-chart missing day requires *all* series null · direction up/down/flat · **<2 finite points → null, never forced stable** · chronological endpoints immune to RTL draw order · mid-gap doesn't fabricate trend change · summary text (metric/period/counts/missingness/direction; forbidden cause-words asserted absent) · empty window plain-speak |
| `charts/ProgressChartCard.insights.test.tsx` | 6 | Real card render (layout event simulated): plot a11y summary exact-shape (weight: gap + direction), multi-series card (counts, **no invented trend**, zero-day not missing), BP window Jalali coverage, restrained note appears once + no cause words, no note without gaps, real zero never triggers the note |

**Executed:** full `jest` **785/785 (75 suites)** · progress+account targeted **231/231** · the two new suites 17/17. The pre-existing dashboard (26 tests), flow-screens and contract suites are untouched and green — J-20…J-24 regression held (§17).

## 16. Device Validation

**VERIFIED (in-environment):** contract semantics (types + fixtures), gap/zero rendering data path, summary generation and its Persian formatting, direction chronology under both directions, full suite + guardrails + lint baseline.
**UNVERIFIED — requires device/emulator/native infrastructure:** screen-reader walkthrough of the new summaries (incl. phrasing order comfort) · chart legibility of the visible gap + note on small screens/large text · person switching on hardware · export keyboard/flow · haptic/animation feel (none changed).

## 17. Regression

`progressDashboardScreen.test.tsx` (26), `progressFlowScreens.test.tsx`, `progress.contract.test.ts`, `useProgress.test.tsx`, `progressUtils/UnitsDisplay`, plus the account suites consuming `useChartDirection` — **all green** (231/231 + full 785/785). My Profile → Progress entry, full-screen flow back behavior, and existing auth/session behavior: unchanged (no navigation diff). Cross-feature surfaces (Today/Treatment/Account/CareNetwork/Settings): no shared files touched outside `features/progress`.

## 18. Remaining UX Debt (intentionally deferred)

- Staleness indicator remains absent **by contract** (no freshness field; adding one would be fabrication). If the backend later ships `last_synced_at`, it belongs in the header next to the range.
- The aggregate's `notices: string[]` (backend-authored strings) are still not rendered — content semantics are unestablished in this repo; rendering unknown server strings was judged riskier than leaving the field unused (documented, not invented).
- Granted/Online views inherit the card improvements via the shared `ProgressChartGrid` (verified same render path); their dedicated device pass is pending like everything else device-level.
- Trend direction is intentionally not shown as a visual badge — the chart is the evidence; a badge would add inference emphasis without adding information.

## 19. Blockers

None. PD-13 was resolved from repository evidence (§6) without inventing semantics; the two things the contract cannot answer (*why* a day is empty; *when* data was last refreshed) are handled by honest omission, documented above.

## 20. Files Changed

**New:** `src/features/progress/utils/progressChartInsights.ts` (shared interpretation: insight model, Persian summary, missing-days label) · `src/features/progress/utils/progressChartInsights.test.ts` · `src/features/progress/components/charts/ProgressChartCard.insights.test.tsx`
**Modified:** `src/features/progress/components/charts/ProgressChartCard.tsx` (insight wiring: accessible plot wrapper + one restrained missing-days caption; no behavioral change to data flow, menus, windows, states)
**Untouched by design:** renderers, chart model, hooks, screens, export, navigation, stores.

## 21. Final Status

Definition of Done (§53): product role/entry preserved ✅ · zero≠missing locked by tests ✅ · PD-13 resolved & implemented per contract ✅ · no interpolation/continuity/freshness/clinical fabrication ✅ · person/period/metric context clear ✅ · meaningful Persian chart summaries from one source ✅ (device pass UNVERIFIED) · skeleton/person/export/state invariants preserved ✅ · J-20…J-24 green ✅ · tsc/lint/lint:ui/jest all at or better than baseline (785/785) ✅.

PROGRESS IMPLEMENTATION COMPLETE
