# CONTENT / PRO / DEEP-LINK — IMPLEMENTATION REPORT (Prompt 15)

Full-stack quality pass across `salamat_patientApp` (consumer), `salamat_backend`
(canonical content platform), and `salamat_panel` (admin surface inspection). Workflow:
CURRENT → UNDERSTAND → DECIDE → IMPLEMENT → VERIFY → REPORT.

---

## 1. Executive Summary

The decisive discovery: **YARA's content platform is far more mature than "a blog".** The
backend ships a genuine editorial platform — an admin controller with the full publishing
lifecycle (article CRUD, status transitions, scheduling, a quality gate for
health-content safety, a publication runner, audience rules, ranking configuration), a
reader API with **real personalization** (`GET /content/for-me`: candidate generation,
eligibility, exclusions, scoring, diversity, frequency capping), server-side
**deduplicated saves**, truthful handling of archived/deleted saved content, and health-
safety review fields on articles. The mobile consumer is honest and canonical-data-driven
(no hardcoded content). The whole backend content suite is green (18 spec files).

This phase therefore made **no backend/database changes** — none were needed — and
concentrated on verified hygiene, the mandated deep-link decision, and evidence-based
certification:

- **PD-12 decided explicitly:** `salamat://` = product/payload scheme; `patienntapp` =
  build scheme (app.json, what `Linking.createURL` resolves to). Both registered, both
  documented in the linking config; no silent choice.
- **PD-14 decided:** zod removed (0 imports in the entire app; validation is
  contract-first via backend DTOs + explicit helpers).
- **TS-HYG-001/002/004 closed:** dead DevScreen removed; the RTL no-op ternary was
  already gone at HEAD (only its dead `I18nManager` import remained — removed); three
  `toPersianDigits` implementations consolidated to one canonical helper with re-export.
- **PD-09 preserved:** Pro remains truthful/informational («خرید اشتراک در این نسخه فعال
  نیست»); no commerce fabricated.

Gates: frontend `tsc` 0 · eslint 0e+33w (one better than baseline) · `lint:ui` 0 ·
**jest 865/865 (86 suites)** · backend content suite **18/18 spec files PASS** (tree
untouched, `git status` clean).

## 2. Starting State

- Frontend: `src/features/content` — ForYou (`ForYouScreen` via content slots),
  Journeys, Saved, Article, `ContentCard` (single decision point for card anatomy),
  `ContentBodyRenderer` (RTL body conventions), `ContentStateViews` (honest empty
  wording), `ContentWhyThisSheet` (explains personalization incl. its off state),
  `TodayContentSection` (Today's «برای شما» gateway), model layer
  (`contentSlots/contentReason/contentAllowed/contentBody/contentNavigation`) with tests.
- Backend: `src/modules/content` — 14 services, 4 controllers (admin/reader), 11
  entities, rules engine (audience-rule validator/composition/evaluator), 18 spec files.
- Panel: `src/pages` = Dashboard/Login/Register/Prescriptions/PharmacyProfile/… — **no
  content pages**.
- Known hygiene debt: DevScreen, RTL ternary, zod, digit-helper duplication (audit items).

## 3. Repository Evidence

| Capability | Verdict | Evidence |
|---|---|---|
| Content fetching (feed) | **VERIFIED** | `GET /content/for-me` → `content-feed.foundation.spec` PASS; frontend maps ranked items |
| Article fetching | **VERIFIED** | `GET /content/articles` filters `status: PUBLISHED`; `GET /articles/:id` + `reader_state` |
| Publication state | **VERIFIED** | `ContentArticleStatus` + `@Index(['status','published_at'])`; admin status/schedule endpoints; publication runner |
| Saved content | **VERIFIED** | save/unsave endpoints; interaction service returns `deduplicated: true` on repeat; frontend keeps archived/deleted rows marked unavailable |
| Pagination | **VERIFIED** | page/limit across feed + browse; frontend pagination spinner (preserved) |
| Personalization («برای شما») | **VERIFIED (real)** | ranking service with stored config + health term dominance rule (`PRODUCT_CAP`), audience rules, segments; WhyThis copy matches (incl. honest off-state «بر اساس انتخاب تحریریه») |
| Health-safety review | **VERIFIED** | article entity: medication-related content gated by review; `content-quality-gate.foundation.spec` PASS |
| Taxonomy | **VERIFIED** | `content-taxonomy.service` + entity; no hardcoded categories on mobile |
| Journeys | **VERIFIED** | `content-journey.foundation.spec` PASS; `journeys/active` endpoint; frontend slot-step navigation model |
| Search | **VERIFIED (backend) / NOT SURFACED (frontend)** | `GET /content/articles?q=` (title/topic filter) exists; the app intentionally exposes browse-first UX — no fake search UI built |
| Sharing | **MISSING (by design)** | no share affordance in content UI; no stable public slug/canonical URL contract → nothing fabricated (see §17) |
| Content deep links | **MISSING (contract-side)** | backend emits no content `deep_link`; linking config has no content route — adding one requires the contract first (§19) |
| Notification → content | **MISSING (by design)** | no content notification payload exists; Prompt-14 tap routing consumes `deep_link` generically when one ever appears |
| Pro | **VERIFIED (informational)** | `proStore` `not_configured` by design; copy explicitly says purchase is unavailable in this build |
| Offline/caching | **PARTIALLY VERIFIED** | React Query cache serves warm data; no offline queue for content; honest ErrorState + retry (no offline claims) |
| Authorization | **VERIFIED** | `content-authorization.foundation.spec` + `content-platform.security.foundation.spec` PASS; reader endpoints `@AuthUser`-gated; admin controller separate |
| Admin/Editor readiness | **VERIFIED (backend) / DEFERRED (panel)** | full admin API + lifecycle exists; panel has no content pages yet (documented extension path, §23) |

## 4. Frontend Content Architecture

BEFORE/AFTER unchanged structurally (preserved by mandate TS-CONTENT-PRESERVE-001):
slots → cards via one `ContentCard` decision point; body rendering through the canonical
RTL renderer; states through `ContentStateViews`; Today's gateway (`TodayContentSection`)
loads independently so content failure cannot block Today (unchanged, verified by
`contentScreens.test` + `TodayScreen.test`). WHY: healthy architecture; the evidence map
found no defect justifying churn. AFTER: identical behavior, hygiene-only deltas (§35).

## 5. Backend Content Architecture

Inspected end-to-end: `content.controller` (reader: for-me/articles/article/impression/
interaction/save/unsave/hide/less-like/feedback/saved/preferences/settings/journeys) and
`content-admin.controller` (publishing side). Services: feed (candidates→eligibility→
exclusions→scoring→diversity→frequency cap), ranking (config-weighted, health-dominant),
audience rules (write side + validator + composition + evaluator + estimates), segments,
slots, campaigns, journeys, taxonomy, quality gate, publication scheduler. **No change.**
WHY: every audited behavior is implemented and spec-proven.

## 6. Database Findings

Entities inspected: article (`status`+`published_at` index; `status_note`; sources with
`published_on`; health-safety review fields), interaction/action (dedup path), audience
rule, ranking config, campaign, slot, journey, taxonomy, segment, preference. Indexes on
publication status; no Jalali strings as domain truth; no schema gaps found for the
current experience. **No migration made.**

## 7. API Contract Findings

Frontend types (`content.ts`) match backend truth: ranked feed items, `reader_state`,
unsave row-count semantics, saved rows with nullable article («article is null when the
content was archived or deleted…» — matches backend). No casts or fake defaults found.
`npm uninstall zod` also removed a declared-but-unused dependency from the contract
surface.

## 8. Content Domain Model

Canonical and sufficient: stable id, type, title, body, summary, topic/taxonomy, sources
(author-side metadata), cover, `status` (draft→scheduled→published→archived lifecycle via
admin endpoints), `published_at`, quality-gate state, campaign/slot relationships,
audience rules, ranking config. No mobile-specific duplicate model exists. No
speculative CMS fields added.

## 9. Content Lifecycle

draft → scheduled (publication runner `POST publications/run` + scheduler service) →
published → (unpublished/archived; archived content leaves saved rows visible-but-
unavailable rather than silently vanishing). Verified by article/journey/eligibility
specs. Mobile never receives non-published content (browse filters `PUBLISHED`).

## 10. ForYou Semantics

**Personalization is real** — the feed is scored per user with health-dominant ranking,
audience rules, exclusions, diversity and frequency capping, and the app's WhyThis sheet
explains it truthfully (including the personalization-off state: «بر اساس انتخاب
تحریریه»). The «برای شما» wording is therefore honest and stays. The audit's trust
concern does not apply to this repo state.

## 11. Journey Implementation

Backend-owned journeys with `journeys/active` + step navigation model on mobile; progress
persists server-side; `content-journey.foundation.spec` PASS. No gamification (XP/coins)
exists or was added. Honest states preserved.

## 12. Saved Content Implementation

save/unsave via account-bound endpoints; **duplicate prevention server-side**
(`deduplicated: true` on repeated saves — repeated taps cannot create duplicate
relations); optimistic UI with rollback in `useContentMutations`; archived/deleted
content keeps the saved row with `article: null` → rendered as explicitly unavailable,
never silently dropped. Persistence, pagination, and sync are backend-owned. VERIFIED.

## 13. Article Detail Implementation

Audited: canonical body renderer (RTL conventions preserved), reader_state-driven save,
explicit «محتوا در دسترس نیست» unavailable state, error/empty states, back navigation
that returns to the originating journey/slot (`contentNavigation`). No defects found that
evidence a change; typography/spacing ride the Phase-3 system.

## 14. Content Metadata / Trust

The strongest trust evidence in the repo: sources with `published_on`, a **health-safety
review gate** (medication-related content requires review before publication;
quality-gate spec PASS), `status_note`, published/updated timestamps — all rendered only
when present (frontend renders what exists; no fabricated authors/dates/reading-times).
No medical-review implication beyond the real gate.

## 15. Search Status

Backend search exists (`GET /content/articles?q=` — title/topic). The app does not expose
a search UI; per the anti-fabrication rule none was built. Extension path: surface a
search field wired to the existing endpoint + Persian normalization in the client input
(footer: deferred UI work, contract ready).

## 16. Categories / Tags

Taxonomy is backend-owned (`content-taxonomy`) and consumed dynamically; no hardcoded
taxonomy on mobile. Nothing to fix.

## 17. Content Sharing

No share affordance exists and **no stable public content URL/slug contract exists** —
sharing internal UUIDs or inventing public pages would violate the mandate; nothing
implemented. Documented as the prerequisite chain for future sharing: slug/canonical-URL
contract → backend share target → then UI.

## 18. Deep-Link Audit

Complete trace: `salamat://` — linking prefix + **all emitted payloads** (local reminder
notifications `salamat://today/reminder/:id`, the only `deep_link` producer in either
repo) + tests. `patienntapp` — `app.json` `scheme` (hence `Linking.createURL('/')` and
the OS-built URL the binary answers to; also the Android package). `patienntapp://` was
implicitly registered via `createURL`; it was never an alternative product scheme. No
universal-links/associated-domains/intent-filter extras exist. No QR/invitation/content
URLs exist.

## 19. Canonical Deep-Link Decision (PD-12 — DECIDED)

`**salamat://**` is the canonical PRODUCT scheme for every emitted payload and product
copy; `patienntapp://` is the BUILD scheme that must stay registered because the binary
was built with it (removal would break OS-level linking). Both prefixes are now
**explicitly** registered (`['…createURL', 'patienntapp://', 'salamat://']`) and the
contract is documented at the config site — previously the build scheme was implicit and
undocumented. No route is duplicated. Content deep links require a backend payload
contract first (documented, §37).

## 20. Notification → Content Flow

No content notification exists in either repo (grep-verified). The generic tap-routing
shipped in Prompt 14 (`deep_link`/`occurrence_id` → existing linking config, cold+warm,
non-routable payloads never pretended to be routed) is the canonical consumer if content
notifications ever ship.

## 21. Auth / Bootstrap Interaction

Content is authenticated-scope (all reader endpoints `@AuthUser`); the app never renders
hardcoded content, so there is no logged-out content surface to break. Session teardown
clears content caches (existing invariant). Deep-link-before-auth concern applies only
to Today reminder links, whose routing rides normal navigation after the auth gate —
unchanged, intentional (product decision recorded in Prompt 14).

## 22. Pro Status / Commerce Decision (PD-09 — PRESERVED)

Informational-only, explicitly honest: «خرید اشتراک در این نسخه فعال نیست … به‌محض
راه‌اندازی، همین صفحه مسیر آن را نشان می‌دهد»; entitlement store is `not_configured` by
design with a documented provider seam. No pricing/purchase/upgrade was added. Content
visibility is not coupled to Pro.

## 23. Future Admin / Editor Readiness

**The authoring side already exists server-side** (admin controller + scheduler + rules
engine + quality gate) with its own spec coverage — the future panel integrates against
it, no mobile rewrites needed (mobile consumes canonical data only). `salamat_panel`
currently has **no content pages**; building them is deferred work outside this task's
mandate (the task forbids building the panel unless integration is required — it is
not yet). Extension path documented: panel → existing admin API (articles/status/
schedule/quality-gate/publications/audience-rules/ranking-config), which already covers
title/body/excerpt/category/taxonomy/cover/sources/publication/ordering/visibility.

## 24. Persistence / Caching / Offline

React Query cache = the only content cache (honest stale/error states; no offline
claims); saved state is server-owned; content failure cannot block Today (independent
mount). No change.

## 25. Accessibility

Preserved wholesale (roles/labels/states across cards, save buttons, states; body
renderer semantics). Hygiene changes touched no interactive semantics. DEVICE-UNVERIFIED:
screen-reader traversal, Dynamic Type on hardware.

## 26. Persian / RTL

RTL body conventions preserved untouched; Persian-digit rendering now has ONE canonical
helper (`src/utils/digits.ts` — with minus handling and the Latin round-trip) behind
`lib/settings/format.ts`'s re-export. No force-RTL anywhere.

## 27. Performance

Feed skeleton/pagination behavior preserved; article route unchanged; no new fetches.
Removing zod trims install surface. `TodayContentSection` independence keeps Today fast.

## 28. Error / Empty / Loading States

Constitution-conformant and unchanged: `ContentStateViews` honest empty wording, feed
skeleton, pagination spinner, explicit unavailable state, ErrorState + retry.

## 29. Security / Authorization

Reader endpoints actor-gated; admin controller is a separate authorization boundary;
`content-authorization` + `content-platform.security` specs PASS. Saved dedup is
server-side (client hiding alone is not the defense). No gaps found in scope.

## 30. Database Changes

None (evidence-based: current model is correct and indexed for its queries).

## 31. API Changes

None (frontend ↔ backend contract verified consistent; zod removed from the client's
dependency surface only).

## 32. Frontend Changes

1. `src/dev/DevScreen.tsx` **deleted** (zero importers — TS-HYG-001).
2. `src/features/support/screens/SupportScreen.tsx` — local digit helper removed →
   canonical import (TS-HYG-004).
3. `src/lib/settings/format.ts` — duplicate `toPersianDigits` removed → re-export of the
   canonical helper with the rationale recorded (TS-HYG-004).
4. `src/features/treatment/screens/MedicationDetailScreen.tsx` — dead `I18nManager`
   import removed (TS-HYG-002; the no-op ternary was already absent at HEAD — evidence:
   `grep isRTL` finds only nothing; the import was its last ghost).
5. `src/app/AppNavigator.tsx` — PD-12: explicit `patienntapp://` prefix + the full
   scheme-contract comment (canonical product scheme vs build scheme).
6. `package.json` — zod removed (PD-14).

## 33. Tests Added / Updated

No new tests required: every changed file is behavior-preserving and covered —
`format.test.ts` (digit behavior, passes against the re-export),
`supportScreen.test.tsx` (Persian digit output pinned: «۱ اتصال فعال»), settings/account
suites (format consumers). Full regression green; **nothing weakened or deleted.**

## 34. Device Validation

**DEVICE-UNVERIFIED (unchanged scope):** Persian article rendering/fonts, Dynamic Type,
long articles, cold-start deep links on hardware, screen reader, small phones. No new
device risks introduced.

## 35. Hygiene Changes

TS-HYG-001 ✅ removed (evidence: 0 importers, no test) · TS-HYG-002 ✅ dead import
removed (ternary already absent — audit item stale at HEAD) · TS-HYG-004 ✅ consolidated
(3 impls → 1 canonical + re-export; minus-handling superset verified safe for
non-negative settings counts) · PD-14 ✅ zod removed (0 imports; validation stays
contract-first via backend DTOs + explicit helpers — adoption rejected without a real
gap).

## 36. Product Decisions

- **PD-12 (DECIDED):** dual-scheme, explicitly documented; `salamat://` canonical for
  payloads; `patienntapp://` retained as the build scheme. Not silent; not removed.
- **PD-14 (DECIDED):** zod removed. Re-adoption only with a demonstrated architectural
  gap and consistent integration.
- **PD-09 (PRESERVED):** informational Pro; commerce = future feature behind real
  infrastructure.
- **PD-15 (NEW, RECORDED):** content sharing is blocked on a canonical URL/slug contract
  (no public web target exists); do not share internal UUIDs. Prerequisite chain
  documented in §17.
- **PD-16 (NEW, RECORDED):** content search UI deferred while the backend contract
  exists; surface it only as a real wired feature, never as decoration.

## 37. Remaining Unknowns

- Whether/when content notifications will exist (payload contract) — the consumer side
  is ready (generic deep_link routing).
- Panel-side content management timeline (backend API ready; integration deferred).

## 38. Remaining Blockers

None within the current mobile scope. (Sharing = PD-15 prerequisite chain; content deep
links = payload contract — both future contracts, not current-experience defects.)

## 39. Deferred Work

Panel content pages; search UI on the existing `?q=` contract; slug/canonical URL
contract + sharing; content deep-link routes when a payload contract arrives.

## 40. Final Verification

- **Frontend:** `npx tsc --noEmit` → **0** · `npx expo lint` → **0 errors / 33 fixable
  warnings** (baseline 34 — improved) · `npm run lint:ui` → **0 violations** · jest →
  **865/865 (86 suites)**.
- **Backend:** tree untouched (`git status` clean); content platform suite →
  **18/18 spec files PASS** (platform security, authorization, wiring invariants, feed,
  ranking, audience rules, segments, slots, campaigns, journeys, interactions,
  preferences, eligibility, quality gate, article).
- **Panel:** inspected only (no content pages — no build, per mandate).

## Quality Matrix

| Area | Status | Evidence | Tests | Remaining Risk |
|---|---|---|---|---|
| Content feed | GREEN | backend feed spec PASS; frontend slots/cards | contentScreens tests | — |
| ForYou semantics | GREEN | real scoring + truthful WhyThis | content tests | ranking weights are product-tunable |
| Journeys | GREEN | journey spec PASS; slot navigation model | content tests | — |
| Saved | GREEN | server dedup + honest unavailable rows | contentScreens tests | — |
| Article | GREEN | renderer + states + reader_state | content tests | device rendering unverified |
| Metadata/Trust | GREEN | health-safety gate + sources | quality-gate spec | — |
| Search | YELLOW | backend `?q=` exists; UI deliberately absent | backend spec | contract unused by UI |
| Taxonomy | GREEN | backend-owned taxonomy | backend spec | — |
| Pro | GREEN | informational-only copy + store seam | pro/account tests | commerce future scope |
| Deep links | GREEN | PD-12 explicit; both schemes registered; payload consumer ready | reminder/tap tests | content routes await contract |
| Notifications | GREEN | generic tap routing (Prompt 14) | pipeline tests | no content payload yet |
| Auth/bootstrap | GREEN | actor-gated reader; session teardown | sessionIsolation tests | — |
| Backend | GREEN | 18/18 content specs | — | pre-existing non-content spec-mock drift (unrelated) |
| Database | GREEN | entities/indexes inspected | — | — |
| API | GREEN | types match truth | — | — |
| Security | GREEN | authz + security specs | backend specs | admin roles for panel = future infra |
| RTL/Persian | GREEN | renderer conventions; one digit helper | format/support tests | — |
| Accessibility | DEVICE-UNVERIFIED | preserved semantics | existing suites | hardware SR/Dynamic Type |
| Performance | GREEN | skeletons/pagination preserved | existing suites | — |
| Future Admin readiness | GREEN (backend) / DEFERRED (panel) | admin API + lifecycle live | backend specs | panel integration |

CONTENT / PRO / DEEP-LINK IMPLEMENTATION COMPLETE
