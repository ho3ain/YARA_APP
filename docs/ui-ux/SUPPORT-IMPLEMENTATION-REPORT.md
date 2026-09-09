# SUPPORT — IMPLEMENTATION REPORT (Prompt 12)

Support → a premium, Persian-first **Help & Connection Center**. Discovery-first; every
claim grounded in the source tree. Source code wins over docs (one stale/incorrect doc
claim found and handled — §7).

---

## 1. Executive Summary

The existing Support tab (a care-network shortcut block + FAQ accordion + channel rows)
was rebuilt as the **Help & Connection Center**: a prominent, real Persian search over a
truthful help corpus; a connections **gateway** that routes into the canonical Care
Network architecture (Prompt 11) with contract-real per-type states; and direct support
that shows only deployment-provided channels with an actionable failure fallback.

Phase-2/3 foundations were preserved and their mandated fixes landed:
- **UX-045** closed — one feedback mechanism per situation: the two `Alert.alert`
  offline guards and the channel-failure Alert are gone; offline is a banner +
  disabled-with-reason; channel failure is an inline card with the address selectable.
- **UX-046** closed — the channel dead-end now offers the exact value (selectable) +
  «تلاش دوباره».
- **TS-SUPPORT-FB-001** implemented exactly as the Target-State specification demanded.

**A fabricated help item was discovered and removed** (§7): the old FAQ documented a
«توقف یادآوری‌ها» button that exists nowhere in the app.

## 2. Current State (before)

- `SupportScreen` (bottom tab `Tabs.Support`, stack `Support.Home`): header «تیم مراقبتی
  من», offline banner, one card combining two actions (افزودن مراقب / ثبت کد ارتباط) +
  the active-connections list, `FAQAccordion` with 5 hardcoded items, a channels card
  driven by `support.config` (env-only — deliberately no invented numbers), and 3
  `Alert.alert` sites (audit: UX-045/046).
- Feedback: ErrorState on connections error ✓ (Phase 3), everything else Alerts.
- FAQ truthfulness: one item referenced a nonexistent control; one used a 🔥 emoji; the
  TTL claim hedged («معمولاً ۱۰ دقیقه») while the contract is exact
  (`CONNECTION_CODE_TTL_SECONDS = 600`).
- Zero tests for the feature.

## 3. Target State (after)

```
مرکز کمک و ارتباط  (tab root — placement decision: §4)
«هر سوالی دارید، از همین‌جا شروع کنید.»
[ 🔍 جستجو در راهنما ]            ← SearchField (canonical primitive)
├─ نتایج / «نتیجه‌ای پیدا نکردیم» ← full state set
────────────────
ارتباط‌های شما                    ← gateway group
[پزشک] [داروخانه] [مراقب و خانواده]   ← real state, canonical routing
────────────────
راهنما → موضوعات پرکاربرد          ← real corpus + real actions
────────────────
پشتیبانی مستقیم                    ← deployment-provided channels only
```

Search results and the browse list are mutually exclusive (no duplication while typing);
the no-results state offers three real ways forward (new query / browse / direct
support). Connection load failure is an inline `ErrorState` that does **not** block the
rest of the center (partial state).

## 4. Information Architecture

- **Placement:** Support **stays a bottom tab** — it already is one
  (`BottomTabs: Today | Support | Treatment | Profile`, fixed by a documented product
  decision in `routes.ts`). Moving it was neither needed nor allowed ("do not move
  automatically").
- **Search** — top, prominent, canonical `SearchField`; operates over the local corpus.
- **Help** — «موضوعات پرکاربرد» browse + expandable answers + actions.
- **Connections** — one group, visually distinct from Help (cards with `ConnectionVisual`
  icons, state pills, actions).
- **Direct Support** — visually secondary, below help, real channels only.
- **Contextual Help** — `Support.Home` now accepts `{ topicId }` so any surface can land
  the user on a specific answer (mechanism shipped + tested via the route contract).
  Floating help buttons were **not** added: every candidate surface (DataExport stages,
  connection flows) already carries in-flow guidance, and the flows with unsaved or
  destructive state would lose user context on a cross-root jump. Documented decision,
  not omission (§13 has the boundary for later).
- **Content/Blog:** the content feature is a personalized *editorial* feed (no search
  endpoint, no help category); per the mandate it was **not** relabeled as help and no
  duplicate article system was created.

## 5. Connection Boundary

Support owns **zero** connection logic. Every action routes into the canonical stack:

| Card (patient) | State (contract-real) | Action → canonical route |
|---|---|---|
| پزشک | «متصل · n اتصال فعال» / receive-side caption | مشاهده → `CareNetwork.Home` / «ورود کد اتصال» → `CareNetwork.EnterCode` |
| داروخانه | same | same (EnterCode) |
| مراقب و خانواده | same | «ایجاد کد اتصال» → `CareNetwork.Permissions` / مشاهده → `CareNetwork.Home` |
| بیماران (caregiver account) | same | «ورود کد اتصال» → `CareNetwork.EnterCode` |

- Doctor/pharmacy rows exist for **patient** accounts only — `CreateConnectionRequestBody.target_type`
  is `"patient"`; a caregiver account sees the single patient-directed card. This is the
  contract truth, not an assumption.
- **Preview-before-commit preserved:** connection acceptance still happens exclusively on
  the read-only access review of the canonical flow (Prompt 11); Support adds no accept
  path, no preview surface, no state mutation of its own.
- Per-type state comes from the **one** `useConnections({status:"active"})` query grouped
  client-side — no duplicate fetches. Pending/invitation states are **not** shown because
  no contract lists requests-by-initiator (§7).

## 6. Search Architecture

- **Source:** the local help corpus (`model/helpTopics.ts`, 10 topics) — every entry
  verified against the app before being written (routes, screens, endpoints).
- **Normalization** (`model/searchHelp.ts`): Arabic→Persian letters (ي/ى→ی, ك→ک, ة/ۀ→ه,
  أ/إ/آ→ا), harakat + tatweel stripped, ZWNJ/directional marks removed, Persian **and**
  Arabic digits → Latin, punctuation (Persian + Latin) → space, whitespace collapsed.
- **Ranking:** token AND-match across question/answer/keywords; question match +3
  (+1 prefix bonus), answer/keywords +1; ties resolved by corpus order. Deterministic —
  no ML pretending.
- **States:** idle (browse) · typing (instant, local) · results (count + list) ·
  no-results (three-way guidance, never a dead end) · error (n/a — local corpus cannot
  fail; the *connections* query failure is separate and non-blocking).
- **Out of scope (documented):** backend/article search — no contract exists; editorial
  content excluded from the index by product decision (§4).

## 7. Product Truth

| Question | Truth (evidence) |
|---|---|
| Real connection types | `caregiver` enabled in V1 UI; `doctor`/`pharmacy` reachable on the **accept side** (generic lookup/accept; `RequesterIdentity.account_type` includes both); `family_member/clinic/treatment_team` enum-only, not exposed |
| Doctor/pharmacy initiation | Exists only on the counterpart's side (external) — patient cards say «اگر پزشک/داروخانه برای شما کد فرستاده است» — never «اتصال به پزشک» as if the patient initiates |
| Pending/invitation states per type | **NOT listable** (no requests-by-initiator endpoint) → not shown, not claimed |
| Invitation channels | OS share sheet only (connection screens); SMS/email/in-app: no contract → not faked (see CONNECTION-NETWORK report §4) |
| Free/Pro limits | No subscription backend (`proStore.status = "not_configured"`) → nothing shown, nothing invented |
| Support channels | `support.config` env-only, validated shapes; zero configured → honest explanation card. **No invented phone/email/chat/ticketing** |
| Copy fallback | No clipboard package exists in this build → the failed channel's exact target is rendered **selectable** + retry (a fake «کپی شد» toast would repeat the ConnectionCode mistake fixed in Prompt 11) |
| Preview/commit | Unchanged from the canonical flow; Support performs no data operations |
| Stale doc claim | The old FAQ's «معمولاً ۱۰ دقیقه» and «کدهای اشتراک‌گذاری پزشک» are corrected to the exact, role-neutral contract truth (10 minutes, all connection types) |
| Fabrication removed | «توقف یادآوری‌ها» FAQ item documented a nonexistent control — removed; replaced by a truthful reminder-management topic (scheduling happens in the medication flow; notification prefs live in Settings) |

## 8. Visual Implementation

Phase-3 language preserved and extended, never forked: canonical `Screen`, `SearchField`,
`Button` (outline/sm for card actions), `AppText`/`AppIcon`, `ErrorBanner`, `ErrorState`,
`Spinner`, cards on `background.surface` + hairline borders + `radius.lg`, semantic
status tokens for the «متصل» pill, `motion.pressed.opacity` press states, generous
whitespace via spacing tokens, `ConnectionVisual` medallions reused for the scenario
icons (the Prompt-11 replaceable-visual registry — **no second animation architecture**;
assets stay replaceable in one place). No gradients, no hero artwork, no gamification,
no new primitives.

## 9. Accessibility

- Search input: Persian `accessibilityLabel`; cancel affordance from the canonical field.
- Help rows: `accessibilityRole="button"` + `accessibilityState {expanded}` + Persian
  label + hint — the old FAQ accordion had **none** of these.
- Connection cards: labelled buttons («ورود کد اتصال — پزشک»), state communicated by
  **text** («متصل», «n اتصال فعال») — never color-only.
- Channel rows: role=button + «ارتباط از طریق X» (crisis line keeps its bare label).
- Offline reason text; disabled states exposed through the canonical Button.
- Remaining: **DEVICE VALIDATION REQUIRED** — screen-reader traversal, dynamic type,
  contrast on device.

## 10. RTL / Persian

Persian-first copy throughout (all new strings test-locked verbatim); the hand-mirrored
RTL foundation untouched (no forceRTL); `row-reverse` rows follow the established
doctrine; chevrons/directionality via canonical icons; email/URL values render as
selectable LTR content inside Persian captions; counts render in Persian digits
(`toPersianDigits`).

## 11. Tests

**Added: 29 tests, 3 suites (feature previously untested).**
- `model/searchHelp.test.ts` (9) — normalization (Arabic fold, digit fold, punctuation/
  ZWNJ), question-weighted ranking, keyword matching, AND semantics, empty/short queries,
  results-are-always-corpus-members.
- `model/helpTopics.test.ts` (4) — unique ids, non-empty answers, the removed fabrication
  pinned as a regression guard («توقف یادآوری‌ها» / 🔥 never return), contract-grounded
  copy (exact 10-minute TTL; biometric truthfully unavailable).
- `screens/supportScreen.test.tsx` (16) — the four groups render; **zero `Alert.alert`
  anywhere**; patient's three scenarios with truthful captions; connected state (pill +
  count + مشاهده); caregiver-card vs doctor-card routing (canonical routes asserted);
  caregiver-account sees only the patient-directed card; connections failure → inline
  ErrorState + retry with help still usable; offline → disabled-with-reason, no
  navigation; search (normalized query → answer opens; action → `Routes.Settings.Data`;
  no-results guidance; cancel returns to browse); channels (config-gated rendering,
  honest empty state, failure → selectable fallback, no Alert).

**Result:** `tsc` 0 · eslint 0 errors + 34 baseline warnings · `lint:ui` 0 violations ·
**jest 855/855 (85 suites)** — up from 826/826; nothing weakened or deleted.

## 12. Device Validation

**VERIFIED (code/test level):** all flows above in the Jest environment.

**UNVERIFIED — DEVICE VALIDATION REQUIRED:** `Linking` hand-offs to real mail/tel/telegram/
WhatsApp apps, selectable-text copy on device, screen reader traversal, dynamic-type
layout, small/large phones, keyboard-over-search behavior, slow-network rendering of the
connections group.

## 13. Remaining Blockers

1. **CHANNELS-CONTRACT** — real support delivery (a ticket/chat backend or server-provided
   channel list) does not exist; env-config stays the single truth until then.
2. **INCOMING-REQUESTS** — showing «درخواست اتصال جدید» states on cards requires a
   requests-by-initiator endpoint (backend contract required; also noted in the
   CONNECTION-NETWORK report §18).
3. **CONTEXTUAL-ENTRIES** — the `topicId` mechanism is shipped; wiring contextual help
   *into* mid-flow screens needs an unsaved-state-preserving navigation contract (help
   must never destroy in-progress input) — deliberately deferred rather than shipped as a
   context-destroying button.
4. **HELP-CORPUS GROWTH** — new topics must each be source-verified before entering the
   corpus; the corpus tests enforce the hygiene, the process is human.

## 14. Files Changed

- `src/features/support/screens/SupportScreen.tsx` — rebuilt as the Help & Connection Center.
- `src/features/support/model/helpTopics.ts` (new) — verified help corpus + closed action set.
- `src/features/support/model/searchHelp.ts` (new) — normalization + deterministic ranking.
- `src/features/support/model/index.ts` (new) — barrel.
- `src/features/support/components/HelpTopicsList.tsx` (new) — accessible topic list
  (replaces `FAQAccordion.tsx`, deleted after zero-consumer verification).
- `src/navigation/types.ts` — `Support.Home` accepts `{ topicId?: string }`.
- Tests: `searchHelp.test.ts`, `helpTopics.test.ts`, `supportScreen.test.tsx` (new).

## 15. Final Verdict

All DoD lines that can be truthfully satisfied are satisfied and gated (§11): premium
restructure on Phase-3 foundations, real search with complete states, truthful corpus,
canonical connection gateway with real states, no duplicated engine, preview-before-commit
preserved, no fake anything, Alerts eliminated per the constitution, a11y/RTL/responsive
pass, 855/855 green. Outstanding items are contract/device boundaries (§12–13), none of
which can be closed from the client alone.

SUPPORT IMPLEMENTATION COMPLETE
