# PHASE 3 — Visual Direction (YARA design language)

North star: **trust · calm · health · competence · warmth · clarity** — premium but not luxurious,
clinical but not sterile, friendly but not childish. Premium comes from typography, spacing,
hierarchy, restrained color and polished states — **not decoration**. No copied reference; the
Phase-2 token system is the only foundation (no second color/typography system).

---

## 1. Color system
Semantic theme only (screen-local colors forbidden — lint:ui enforces).
- **Background:** `background.primary` (app canvas, pale) · `background.secondary` (subtle tint /
  wells) · `background.surface` (white cards) · **NEW `background.elevated`** (raised surfaces:
  overlays, floating bars; light = white, dark = one step lighter than surface).
- **Text:** primary / secondary / tertiary / disabled / inverse (existing).
- **Action:** primary / primaryPressed / primarySoft / primaryFaint / disabled (existing).
- **Border:** secondary (subtle hairlines) · primary (default) · **NEW `border.strong`**
  (emphasis/selected edges) · focus · error.
- **Semantic:** success/warning/error/info (+ Soft variants).
- **Health:** `status.taken/upcoming/missed/pending/expiringSoon` (existing, canonical for statuses).
- **DataViz:** existing 6-series scale; chart states reuse semantic colors.
- **Restraint rule:** color = action/meaning/state/hierarchy/data. Large surfaces stay calm
  (white/pale); tint is reserved for soft icon containers, selected states and status chips.

## 2. Typography system
`AppText` variants only (no raw sizes). Persian-first line-heights kept (body 16/28, heading 20/32).
Roles: Display=display.lg/md · Screen title=headingMd · Section title=headingSm · Card title=labelLg
or bodyMd semibold · Body=bodyMd · Secondary=bodySm · Caption=captionMd · Metadata=captionSm ·
Button label=labelLg/sm · Tab label=labelSm · Empty title=headingSm · Empty body=bodySm ·
Sheet/Dialog title=headingSm · **NEW `metric` group** (lg 28/36 bold, md 22/30 semibold) for large
health values & numerals (streaks, chart callouts) — a product-level concept, not decoration.
Digits: `toPersianDigits` for user-facing numerals (existing convention preserved).

## 3. Spacing system
Rhythm (token values): screen gutter **lg(16)** → section gap **xxl(24)** → card internal **md(16)**
(compact sm(12)) → title↔subtitle **xs–sm(4–8)** → icon↔text **sm(8)** → row padding **md(12–16)** →
sheet sections **md(16)** with **xxl(24)** top padding. No new spacing tokens; off-scale legacy
values remain documented debt (E7) and are migrated opportunistically.

## 4. Radius system
radius.xs–sm (4–8) compact controls · **md (12) inputs/small cards** · **lg (16) buttons/rows** ·
**xl (20) cards & major surfaces** · **2xl (24) sheet top** · pill only for chips/badges/status.
No new radii; "capsule everything" is explicitly avoided.

## 5. Border system
Widths: thin(1) default, medium(1.5) selected, thick(2) focus-drag handles. Hairline separators =
`border.secondary`; card outlines = `border.primary`; **selected/interactive edge = `border.strong`
or `action.primary` at thin**. Focus = `border.focus`. Borders before shadows.

## 6. Elevation system (4 levels)
- **L0** app canvas (`background.primary`, no shadow).
- **L1** cards (`background.surface` + `shadows.xs/sm` or flat tint+hairline idiom).
- **L2** interactive/elevated (`background.elevated` + `shadows.sm/md`, selected edges).
- **L3** overlays (`Sheet`/`Dialog`: surface + `shadows.lg` + backdrop token).
Not every card floats: lists use the flat idiom; shadow follows z-meaning.

## 7. Iconography
`AppIcon` Lucide outline, stroke 2 (unchanged). Sizes: 14 inline-meta · 16 row/label · 20 control ·
24 header/tab · 32–40 feature/empty moments only. Icon-in-soft-circle is the recurring container:
`action.primaryFaint` bg + `action.primary` glyph (primary), or `status.*Soft` + `status.*` for
semantic sections. Icon↔label gap sm(8). No new icon libraries.

## 8. Button hierarchy
`Button` canonical. Primary = one per view (the main action; primary bg, inverse label).
Secondary = `secondary` (primarySoft) or `outline`. Tertiary = `ghost`. Destructive = `destructive`.
States: default / pressed (`motion.pressed.opacity`) / disabled (token opacity + disabled colors) /
loading (built-in). Sizes sm(40) rows/sheets · md(52) default · lg(60) heroes. Row-level quick
actions use sm; row primary may be `size="sm"` primary — still canonical.

## 9. Input hierarchy
`Input` canonical (52 height, md radius, focus=border.focus, error=border.error+helper).
Search: **NEW canonical `SearchField`** (search icon, clear affordance, cancel handled by host
screens) replaces the 5 hand-rolled compositions. Code/OTP = `CodeInput`. Selection controls use
the Card selected language (§10), not inputs.

## 10. Card hierarchy
`Card` variants: **default** (white + xs/sm shadow) · **outlined** (hairline) · **flat** (tint +
hairline, lists) · **elevated** (md shadow). **NEW state props: `interactive`** (press feedback +
L2 hint) and **`selected`** (primary thin border + primarySoft wash + check slot convention).
Semantic composites (TreatmentItemCard, ReminderTimelineItem, profile cards) must sit on Card.
Selection = border + surface + check + typography (never color alone).

## 11. Header hierarchy
APP HEADER = canonical `Header` (title headingLg · subtitle bodySm · 24 icons · 44 side slots).
CONTENT HERO (TodayHeader, flow headers) = feature composites from primitives — same grammar:
leading identity/action, growing title block, trailing quiet actions, 40×40 icon targets with
pressed feedback. No per-feature app-bar inventions.

## 12. Sheet/Dialog language
One surface: `background.elevated`; Sheet radius.2xl-top + **grabber** (36×4, border color,
decorative) + backdrop token; Dialog radius.lg max 420; both title=headingSm right-aligned,
body gaps md, actions right-aligned (RTL), dismissal explicit (backdrop/back/buttons).

## 13. Navigation language
Quiet, stable: tab bar = `background.elevated`, **hairline `border.secondary`**, labels
`labelSm` token, active `action.primary` / inactive `text.tertiary`, icons 24, heights unchanged
(88/64). No pills/dots — tint is the selected language. Stack headers remain native (E5).

## 14. Status language
One vocabulary via `Chip` + `status.*`: taken=success · upcoming=info/primary · missed=error ·
pending=warning · neutral=neutral. Status is **icon + label + color** (check/clock/triangle-alert
glyphs) — never color alone. Health rows map `status.taken|upcoming|missed|pending` directly.

## 15. Empty / loading / error language
EmptyState = **icon in `action.primaryFaint` circle (32 glyph)** + headingSm title + bodySm message
+ ghost/secondary CTA. Loading: LoadingState (section) / Spinner (inline) / Button-loading /
static skeletons (geometry-matched). Error = `ErrorState` (retry) / `ErrorBanner` (inline);
Alert only for destructive/system confirmations.

## 16. Motion language
Existing tokens only. Press = `motion.pressed.opacity` (0.7) everywhere (Button included).
Sheet/Dialog entrance = fade (unchanged); LayoutAnimation stays for structural expands (E9);
RefreshControl native. No new animation infra; nothing exists "to impress".

## 17. RTL rules (unchanged Phase-2 core)
No `forceRTL`; hand-mirrored `row-reverse`; row-enter = ChevronLeft; calendar keeps carousel
semantics; numerals via `toPersianDigits`; charts via `useChartDirection`. Directional icons are
audited per-site, never globally mirrored.

## 18. Accessibility principles
Contrast: body text = text.primary on light surfaces (≥ AA); soft-chip text uses `status.*` on
`*Soft` (verified pairs). Touch targets ≥ 44 (or hitSlop). Selected/disabled = `accessibilityState`.
Status never color-only (§14). No control shrinks for aesthetics; dynamic text: headings wrap
(numberOfLines only on single-line titles), sheets scroll.

## State matrix (canonical components)
| Component | States |
|---|---|
| Button | default · pressed(0.7 token) · disabled · loading |
| Input | default · focused · filled · error · disabled |
| Card | default · flat · outlined · elevated · interactive · selected |
| Chip | default · sm/md · success/warning/error/info/neutral |
| Header | title · title+subtitle · leading · trailing |
| Sheet | open · backdrop · grabber · content · explicit close |
| Dialog | standard · destructive (variant via content) |
| EmptyState | icon-circle · CTA · ghost action |
| Loading | Spinner · LoadingState · skeleton |

## Execution order
A Foundation (theme tokens above) → B primitives → C shell → D flagship (Today/Treatment/Progress)
→ E flows (Reminders/Account/Support/Select) → F states → G micro-polish → H sweep + report.
Behavior, callbacks, data, testIDs: untouched. Every batch: tsc + lint + lint:ui + targeted jest.
