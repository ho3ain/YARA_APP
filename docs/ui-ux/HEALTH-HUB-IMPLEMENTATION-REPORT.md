# HEALTH HUB IMPLEMENTATION REPORT — capability completion around the Progress foundation

**Date: 2026-09-08 · Method: Current → Understand → Decide → Implement → Verify · Basis: the shipped Progress workstream (docs/ui-ux/PROGRESS-IMPLEMENTATION-REPORT.md) + full contract re-verification of every Health Hub capability**

---

## 1. Executive Summary

The Health Hub investigation reached a clear, evidence-backed conclusion: **Progress already IS the Health Hub foundation** — overview, timeline, trends, chart insights, reports/export and online sharing all exist there, contract-driven, person-scoped and period-scoped. Rather than proliferating screens (§3), this workstream verified every capability against the real backend contracts, classified all of them honestly (§4), implemented the one missing contract-ready piece (data-source transparency, §29), and documented — without fabricating — the capabilities whose contracts do not exist yet: **Trip Planner (dependency-first: no inventory read, no date-ranged dose engine), Correlations (no statistical infrastructure), Health Score (no validated methodology), clinical Risk alerts (no authoritative model)**, and external health connections (no native SDK compiled into this build; the existing connectors surface states this truthfully).

**Gates:** `tsc --noEmit` **0** · `expo lint` **0 errors / 34 warnings (baseline held)** · `lint:ui` **0 violations / 367 files** · `jest` **786/786, 75/75 suites** (785 + 1 new = 786 exact). J-20…J-24 remain green (§22).

## 2. Current Health Hub Architecture

One coherent surface, zero new screens added (§3 discipline):

```
Profile hub (پروفایل من) — the hard IA entry, unchanged
  └── Root.Progress (full-screen flow, no tab bar)
        ├── ProgressScreenHeader   — person (server-driven picker) + period + export/online doors
        ├── ProgressTabs           — داروها | اندازه‌گیری‌ها | فعالیت‌ها | علائم (permitted_tabs from server)
        ├── ProgressModeSwitch     — فهرست (timeline) | نمودارها (charts) — persisted server-side
        ├── List view              = the Timeline (day-grouped real events, honest clipping)
        ├── Charts view            = ProgressChartGrid (canonical renderers + insight layer)
        ├── Customize              = per-card visibility/window (view-config API)
        └── Export sheet           = PDF (email) / Online view (share codes)
Settings → «اتصال‌های سلامت»      = Health Connections (honest states, incl. unavailable-on-build)
```

One request per (person, tab) carries list + charts + layout + months (§21 performance model, preserved).

## 3. Progress Integration

Progress is untouched as the canonical core: skeleton-first geometry, `useChartDirection`, PersonPicker adapter, view-config persistence, truthful export staging, and the Phase-9 insight layer (shared chart interpretation: zero≠missing, missing-days notes, Persian screen-reader summaries, data-driven direction). This workstream **added to** it (one truth line) and **changed nothing behavioral**. No duplicate chart/data architecture exists anywhere.

## 4. Capability Classification

| Capability | Current | Target | Classification | Dependency | Evidence |
|---|---|---|---|---|---|
| Overview (person+period+summary) | Progress dashboard: person bar, range header, tabs w/ real counts, per-card summaries | Same, clarified | **EXISTS — preserved** | — | `ProgressScreen`, aggregate read model |
| Timeline («چه اتفاقی افتاده؟») | `ProgressListView`: day groups, typed event cards, Jalali headings, clipped-day honesty | Same | **EXISTS — preserved** | — | list components + dashboard tests |
| Trends / Charts | Canonical SVG renderers, per-card windows, reference bands, RTL mirroring | Same | **EXISTS — preserved** | — | `progressChartModel`, `renderers` |
| Insights (deterministic, chart-level) | Direction (first→last finite), missingness counts+notes, Persian a11y summaries | Same | **EXISTS (Phase 9)** | — | `progressChartInsights` + tests |
| Period-over-period observations («بهتر شده…») | Not present | Honest comparison | **BUILD LATER** | Dual-window comparison contract (per-card windows make the comparison window ambiguous — backend must define) | one aggregate per window; no comparison endpoint |
| Correlations | Not present | Carefully framed associations | **BUILD LATER / DEPENDENCY FIRST** | Aggregation+normalization+statistical method infra | none exists (§16 below) |
| Health Score | Not present | — | **DO NOT BUILD YET** | Validated scoring methodology (formula/weights/normalization/clinical ownership) | none exists (§15) |
| Clinical risk alerts | Not present | — | **DO NOT BUILD** | Authoritative clinical model | none exists (§17) |
| Health Connections | Settings «اتصال‌های سلامت»: truthful per-connector states | Surface source transparency in Hub; connectors stay in Settings | **EXISTS + small addition (done)** | Native health SDK for real connections | `HealthConnectScreen`, `GET /health/connector`, `healthAdapter` |
| Background sync | Not implemented | — | **DO NOT CLAIM (none claimed)** | Native/background architecture | no sync job exists; no sync UI exists |
| Reports & Export | PDF-by-email (server-rendered, truthful status), Online view (codes), share links | Same | **EXISTS — preserved** | — | `ProgressExportPdfScreen`, `ProgressOnlineViewScreen` |
| Trip Planner | Not present | Dose/inventory shortage planner | **DEPENDENCY FIRST** | (a) inventory READ endpoint (only POST-create exists), (b) date-ranged dose computation (engine is backend-owned; preview is wizard-time only), (c) decrement/refill semantics | `medication.ts` (§13 below) |
| Achievements / streaks | None in Progress (streak lives in Today, real data) | Supporting context only | **PRESERVED BOUNDARY** — none added | — | §26/§28 respected |

## 5. Implemented Changes

1. **Data-source transparency (§29, BUILD NOW):** a quiet Persian caption in the Progress footer — «منبع داده‌های این بخش، ثبت‌های خود شما در «سلامت» است.» — naming the true source of every number on the screen. Deliberately states **no** connection and **no** sync (test-locked: sync/connected wording asserted absent). Premium restraint: one tertiary caption, no icon, no new surface.
2. **Everything else**: verified and documented, not built (§4).

No navigation, IA, or data-architecture changes. Entry remains My Profile → Progress.

## 6. Data Sources

| Source | Available? | API/type | Freshness | Person scope | Missingness semantics | Production readiness |
|---|---|---|---|---|---|---|
| Medication plans/doses | ✅ | `POST /medication/my{,/plans,/plans/schedule-preview}`; occurrences owned by the backend engine (30-day horizon at creation) | No freshness field in contract | `patient_id` request; server re-resolves subject | `ProgressSeriesPoint.value: number\|null` (0=data, null=gap — Phase-9 resolved) | ✅ in production paths |
| Measurements | ✅ manual entry (Today entry screens) → progress charts | progress aggregate `charts[]` | same | same | same | ✅ |
| Activities | ✅ manual entry → progress | same | same | same | same | ✅ |
| Symptoms | ✅ manual entry → progress tab | same | same | same | same | ✅ |
| Mood | ✅ logged via reminder flows (`targetType:"mood"`) | rendered inside progress tabs/events | same | same | same | ✅ (no dedicated mood chart type) |
| Reminders/adherence | ✅ Today engine → `progress`-type charts (percent gauges) | same | same | same | gauge degrades to summary when `summary.value` non-finite | ✅ |
| Routine | ❌ not a feature | — | — | — | — | concept only |
| Profile / Care-Network context | ✅ | `GET /progress/persons` (`permitted_tabs`, relation) | staleTime 60s | server-listed persons only | stale/revoked ids fall back to self | ✅ |
| Health Connect / Apple Health / wearables | ❌ in this build | `GET /health/connector` + `reportHealthConnector` (adapter seam) | n/a | account-level report | honest `unavailable_on_build` / `SDK_NOT_INSTALLED` | **SDK not compiled** — truthful states only |
| Inventory (for Trip Planner) | ⚠️ write-only | `POST /medication/my/inventory` only — **no read** | n/a | n/a | n/a | **BLOCKED for reads** |

## 7. API / Contract Findings

- Aggregate read model remains the single door: `GET /progress/aggregate` (+ per-card extra windows, view-config PATCH, months, export, share codes). No endpoint was invented or modified.
- **`notices: string[]`** on the aggregate remains rendered-nowhere (carried debt, Phase-9 §18): content semantics unestablished; rendering unknown server strings was judged riskier than honest omission.
- **Medication domain**: plan types are rich (`ONCE_DAILY…CYCLIC`, `AS_NEEDED`) and `quantity_per_dose` is a **string** — any client-side dose arithmetic would be guessing the unit semantics. The backend engine computes occurrences ("the FE never computes occurrences"); the preview endpoint is a wizard-time fixed preview without trip-range parameters.
- **Inventory**: create-only. No read, no decrement-on-completion surface anywhere in the repo (verified by grep across medication/reminders/today/treatment).

## 8. Health Connection Findings

The connection capability **exists and is already truthful** (verified, not built this phase):

- `GET /health/connector` returns `supported_data_types` + per-connector state; the device writes what *it* knows via the adapter seam (`buildConnectorReport`), and a build without the native SDK honestly reports **`unavailable_on_build` / `SDK_NOT_INSTALLED`** — «در این نسخهٔ برنامه پشتیبانی نمی‌شود» — instead of a dead «اتصال» button.
- State model (§21) already covers: disconnected / needs_permission / connected / syncing / error / unavailable_on_build — and the client **never** fabricates `connected` (adapter comment: "the client never sends connected as a…").
- **No sync timestamps are displayed anywhere** — because no sync exists (§22 honored). No background behavior is claimed (§23/§50).
- Privacy (§23): the screen explains what is stored and why; no decorative legal claims.
- Deferral (documented, not built): surfacing a connectors link inside Progress requires a phase-safe navigation decision (the account stack hosts different roots per onboarding/main phase); the source line (§5) delivers the trust part without that risk.

## 9. Overview

Already answers §10's questions with real data: whose (person bar), which period (header range + per-card window labels), what do I have (tabs + counts + timeline/charts), what changed (chart trends + missingness), what next (export doors, customize). The single addition is the source line (§5). A fabricated «key insight» headline was deliberately **not** added — no cross-period or cross-metric statement is supportable from one window's read model (§11 discipline).

## 10. Timeline

`ProgressListView` is the Timeline and meets §16 point-by-point (verified via existing test-locked behavior): real data only; person-scoped; time-contextual (Jalali day headings, «امروز/دیروز»); distinguishes event kinds (typed icons/fields/statuses with three distinct dose visuals); empty days honest («در … داده‌ای ثبت نشده است» + clipped-day announcements «a missing dose must never look like it did not exist»); readable RTL; one rendering pattern. **No changes needed — none made.** It is not a second Today: no actions, no completion affordances.

## 11. Insights

Current deterministic insights (Phase 9, unchanged): per-chart direction (values only — صعودی/نزولی/بدون تغییر), missingness («N روز بدون داده»), data-days counts, Persian screen-reader summaries — all from one shared interpretation of the drawn model. **Causality boundary (§11/§6):** no causal wording exists anywhere and the tests assert forbidden phrasings stay absent (Phase-9 suite: «ثبت نشده/دستگاه» cause-words locked out). Period-over-period and cross-metric observations: **BUILD LATER** with the dependency named (§4) — two windows cannot be honestly compared until the contract defines which window is the baseline for per-card custom ranges.

## 12. Charts

Canonical, reused, untouched: same renderers, tokens, `useChartDirection`, per-card windows, reference bands, gauge degradation, insight layer. Chart families exist for what the tabs actually carry (medication/measurements/activities/symptoms); no empty chart is ever drawn for a missing category (`chartIsDrawable` + summary degradation).

## 13. Trip Planner

**DEPENDENCY FIRST — not built, by §26/§54.** The concept (duration → needed → inventory → shortage) requires three contracts the repo does not have:

1. **Inventory read**: `POST /medication/my/inventory` exists; **no GET** — current stock is unknowable, so any shortage number would be fabricated.
2. **Date-ranged doses**: the occurrence engine is backend-owned; `schedule-preview` is a wizard-time fixed preview with no trip-range parameters; no «doses between X and Y» endpoint exists.
3. **Lifecycle semantics**: decrement/refill behavior, PRN (as-needed) exclusion from scheduled counts, paused medications, timezone boundaries — none defined client-side, none documented server-side in this repo.

What exists and is preserved: the wizard's inventory *input* (initial/remaining/refill_threshold, validated). What a future implementation needs (for the backend team): `GET /medication/my/inventory`, inventory mutation on dose completion (or documented non-mutation), and a ranged dose-count endpoint — then the planner is a pure, read-only UI (§27: it must never edit schedules).

## 14. Reports & Export

Verified complete and truthful; untouched: person → email → month staging; only backend-reported months (empty months disabled with the server's reason); masked recipient; success copy strictly follows `status`/`emailed`/`delivery_note` («ارسال شد» impossible from a logging transport — test-locked); duplicate submissions name the in-flight job. Online view: server-generated 6-digit codes, expiry countdown, single-use/scopes, revoke — no public-link invention (§25).

## 15. Health Score Decision

**DO NOT BUILD YET.** No validated, versioned scoring methodology exists in the repository (no formula, weights, normalization, missing-data rules, clinical ownership). A composite «۷۸/۱۰۰» from heterogeneous self-reported data would be manufactured meaning (§14). Documented so the decision is reversible *when* an authoritative model arrives: inputs would need per-metric validity windows, person-context independence, missing-data policy (never 0-filling), and an owner for the clinical claim.

## 16. Correlation Decision

**BUILD LATER / DEPENDENCY FIRST.** No normalization, alignment, or statistical infrastructure exists; per §13, "two arrays happen to have values" is explicitly not correlation. Missing pieces named: aligned daily series across metrics for the same person/window (exists partially in per-chart series), a defined co-occurrence method with minimum-sufficiency thresholds, and product-approved framing («در روزهایی که …» observational phrasing only). When built, it must reuse the Phase-9 interpretation layer so visual/SR semantics stay one source of truth.

## 17. Risk / Clinical Boundary

**DO NOT BUILD.** No authoritative risk model exists; heuristics-to-risk («خطر قلبی-عروقی بالا») is forbidden (§15). Ordinary data-quality alerts (e.g., long untracked stretches) remain possible and truthful future work — they describe data, not health.

## 18. Accessibility

Unchanged invariants + verified: charts expose generated Persian summaries from the shared interpretation (Phase 9); the new source line is a plain `captionSm` text (no icon dependency, no color-only meaning); person/period/metric context is textual, not color-coded. Device screen-reader pass: **UNVERIFIED — DEVICE REQUIRED**.

## 19. RTL / Persian

The source line is Persian-first with the app's existing quoting conventions; no new digits/dates introduced. All existing Jalali/Persian-digit/RTL guarantees untouched (parity-pinned engine, `useChartDirection`). Device visual pass: UNVERIFIED.

## 20. Responsive

One caption row added inside the existing footer flow (`marginTop: xs`); no layout structure changed; wraps naturally; CTA remains reachable. Small-device/large-text: UNVERIFIED — DEVICE REQUIRED.

## 21. Performance

Zero new fetches, queries, or computations (the source line is static text). The existing model stands: one aggregate per (person, tab), per-card extra windows fetched once per distinct window, `staleTime` 20s, skeleton-first loading, keepPreviousData for tab switches. No re-render or chart-cost changes.

## 22. Tests

- **Added:** 1 test in `progressDashboardScreen.test.tsx` (new `data-source transparency` describe): the source line renders on the loaded dashboard **and** no sync/connected wording appears anywhere («همگام‌سازی|متصل است|آخرین همگام» asserted absent — the no-fake-sync lock). Suite: **28/28**.
- **Regression:** full `jest` **786/786, 75/75 suites** — includes all Progress journeys J-20…J-24 (`progressDashboardScreen`, `progressFlowScreens`, contract, hooks, insights, units suites) and the Health-Connect truthfulness tests in `settingsScreens.test.tsx`. No test deleted or weakened. `tsc` 0 · eslint 0/34 · lint:ui 0/367.

## 23. Device Validation

**VERIFIED (in-environment):** contracts (types/fixtures/endpoints), classification evidence, the new UI's rendering + its no-fake-sync lock, full gates.
**UNVERIFIED — requires device/emulator/native infrastructure:** screen-reader walkthrough (incl. new caption), small phones/large text, person switching on hardware, connector permission flow (requires a build with the native SDK), export keyboard flow, background behavior (none exists — nothing to verify).

## 24. Remaining Blockers

1. **Trip Planner**: inventory read + ranged dose engine + lifecycle semantics (§13) — BACKEND CONTRACT REQUIRED.
2. **External health connections**: native health SDK not compiled into this build — the UI says so truthfully; real connection/sync stays unbuildable until the SDK ships.
3. **Period-over-period insights / correlations**: comparison + statistical contracts undefined (§11/§16) — PRODUCT/BACKEND DECISION REQUIRED.
4. **Health Score / clinical risk**: no validated methodology — intentionally absent.

None of these block the shipped surface; each is documented with exact missing evidence (§54 discipline).

## 25. Future Opportunities

- Backend: inventory read/mutate + ranged dose counts → unlocks the Trip Planner as a pure read-only UI; per-window comparison support → unlocks honest «بهتر/بدتر شده» observations on the existing interpretation layer; aligned multi-metric series export → correlations.
- Client: render `aggregate.notices` once its content contract is defined; surface connector status inside Progress once phase-safe navigation is decided; data-quality alerts (truthful, observational).
- Both remain governed by §45: understanding over feature count.

## 26. Final Definition of Done

**Product truth:** no fabricated data/analytics/sync/insights/claims — the one new element *names the real source* and test-locks out sync language ✅. **Architecture:** Progress canonical; no duplicate chart/overlay/data architecture; zero new screens; entry unchanged ✅. **UX:** person/period/metric context clear (existing, verified); Timeline explains what happened; Charts explain trends; Export trustworthy; Connections transparent (Settings) ✅. **Intelligence:** evidence-based only; causation never asserted; Score/Risk absent by decision; future work documented ✅. **Accessibility:** chart semantics + Persian summaries intact; no color-only meaning; device pass UNVERIFIED ⏳. **RTL/Persian:** untouched guarantees + Persian-first new copy ✅. **Responsive:** no structural change ⏳ device. **Visual:** one restrained tertiary caption; Phase-3 language intact; no clutter ✅. **Engineering:** tsc 0 · eslint 0/34 (baseline) · lint:ui 0/367 · jest 786/786 · no dead code · no test weakening ✅.

HEALTH HUB IMPLEMENTATION COMPLETE
