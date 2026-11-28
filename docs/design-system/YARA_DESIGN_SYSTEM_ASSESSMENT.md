# YARA — Design System Assessment & Modernization Architecture
## Formal Evaluation of Design Infrastructure, Token Hierarchy & Cross-Surface Consistency

**Document Reference:** `DS-ASSESSMENT-2026-V3`  
**Standard Compliance:** WCAG 2.2 Level AA / Section 508 / Material 3 / Apple HIG

---

## 1. Design Token Layering Architecture

The YARA Design System enforces a strict three-tier token hierarchy to guarantee visual harmony and prevent hardcoded styling leaks:

```
┌─────────────────────────────────────────────────────────────────┐
│                    TIER 1: PRIMITIVE TOKENS                    │
│   Raw color ramps (brand 50-950, lime 50-900, neutral 0-900),   │
│   raw spacing (0, 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64),      │
│   raw radii (4, 8, 12, 16, 20, 24, pill), raw motion curves     │
└────────────────────────────────┬────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                    TIER 2: SEMANTIC TOKENS                      │
│   theme.colors.background.primary, theme.colors.text.primary,   │
│   theme.colors.action.primary, theme.colors.status.success,     │
│   theme.typography.heading.lg, theme.motion.spring.responsive   │
└────────────────────────────────┬────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                   TIER 3: COMPONENT TOKENS                      │
│   Button.minHeight.md (52px), Input.borderColor (status-driven),│
│   Card.borderRadius (xl: 20px), Sheet.dragHandle (4x36 pill)     │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. Evaluation of Design Tokens

### 2.1 Color Token Audit
- **Primitive Ramp Source:** `src/constants/colors.ts` & `docs/design-system/tokens.json`
- **Semantic Theme Consumers:** `src/theme/light.ts`, `src/theme/dark.ts`, `src/theme/types.ts`
- **Findings:**
  - Token names are strictly semantic (`background.surface`, `text.secondary`, `border.subtle`, `action.primarySoft`).
  - Dark mode does not invert RGB channels; it renders a deeply considered Level 1–4 surface hierarchy rooted in `#0B2623` and `#0F3B37`.
  - Contrast ratios for all text-on-surface pairings exceed the WCAG AA minimum threshold of 4.5:1.

### 2.2 Spacing & Sizing Scale
- **Spacing Grid:** 4pt base grid with deliberate 8pt cadence:
  - `none`: 0px
  - `3xs`: 2px
  - `2xs`: 4px
  - `xs`: 8px
  - `sm`: 12px
  - `md`: 16px
  - `lg`: 20px
  - `xl`: 24px
  - `2xl`: 32px
  - `3xl`: 40px
  - `4xl`: 48px
  - `5xl`: 64px
- **Touch Target Enforcements:** All interactive surfaces guarantee a minimum bounding box of $44 \times 44\,\text{pt}$ via `accessibility.touchTarget` tokens.

### 2.3 Radius & Elevation Hierarchy
- `sm` (4px): Inner tags, micro-badges.
- `md` (8px): Input fields, chip elements, secondary buttons.
- `lg` (12px): Standard cards, grouped list rows, dropdowns.
- `xl` (16px): Large cards, interactive cards, hero modules.
- `2xl` (20px): Bottom sheets, modal dialogs, primary action banners.
- `pill` (9999px): Action chips, circular icon buttons, status pills.

---

## 3. UI Kit & Component Infrastructure

### 3.1 Shared Component Catalogue

| Component | Path | Primary Responsibilities |
|---|---|---|
| `Screen` | `src/components/layout/Screen.tsx` | Safe-area edge management, keyboard avoidance, scroll views, tablet centering. |
| `Header` | `src/components/layout/Header.tsx` | App bar, RTL navigation buttons, titles, trailing actions. |
| `Button` | `src/components/ui/Button.tsx` | Primary/secondary/outline/ghost variants, spinner states, check success states. |
| `IconButton` | `src/components/ui/IconButton.tsx` | Accessible icon triggers, minimum touch bounds, variants. |
| `Card` | `src/components/ui/Card.tsx` | Neutral surface containers, hairline borders, elevated/flat/outline variants. |
| `Input` | `src/components/ui/Input.tsx` | Text inputs, floating labels, validation states, clear buttons, secure inputs. |
| `Sheet` | `src/components/ui/Sheet.tsx` | Gesture-driven bottom sheets, spring dismissal, backdrop dimming. |
| `Dialog` | `src/components/ui/Dialog.tsx` | Modal confirmation dialogs, high-contrast actions, focus traps. |
| `ProfileGroup` | `src/features/account/components/ProfileGroup.tsx` | Grouped list container with automatic hairline divider insertion. |
| `ProfileEntryRow`| `src/features/account/components/ProfileEntryRow.tsx`| Actionable rows with leading icon, title, subtitle, badge, trailing chevron. |

---

## 4. Modernization & Guardrail Enforcement

### 4.1 Linting & Static UI Guardrails
The build pipeline includes `scripts/ui-audit-guardrails.js` which performs automated AST and pattern-based audits:
1. **Hex Color Ban:** Prohibits inline `#HEX` color codes outside canonical token files.
2. **Raw Spacing Ban:** Flags non-token margin, padding, or gap literals.
3. **Typography Enforcement:** Prohibits hardcoded `fontFamily` or `fontSize` styling; requires `AppText` or `theme.typography.*`.
4. **Motion Isolation:** Prohibits arbitrary `duration` or `damping` numbers in feature screens; mandates `useMotion()` and semantic motion tokens.
5. **Accessibility Labeling:** Requires all `IconButton` and interactive elements to provide descriptive `accessibilityLabel` attributes.

---

## 5. Certification & Status

The YARA Design System architecture is fully verified, documented, and enforced across all product repositories.
