# YARA — Design System Compliance & Guardrails Report
## Static Code Analysis, Token Enforcement, Linting Audits, and Architectural Guardrail Results

**Date:** 2026-11-09  
**Version:** 3.0.0-PROD  
**Enforcement Script:** `scripts/ui-audit-guardrails.js`  

---

## 1. Compliance Rules & Guardrail Definitions

The following automated rules are executed during CI/CD to prevent visual regression and maintain strict design system compliance:

| Rule Identifier | Violation Description | Canonical Replacement |
|---|---|---|
| `hex` | Hardcoded hex color string (e.g. `#174A46`) in feature code. | `theme.colors.*` from `useAppTheme()` |
| `spacing` | Hardcoded numeric spacing literal (e.g. `padding: 16`). | `theme.spacing.*` |
| `radius` | Hardcoded border radius literal (e.g. `borderRadius: 12`). | `theme.radius.*` |
| `font-size` | Hardcoded font size literal (e.g. `fontSize: 16`). | `AppText` with `variant` or `theme.typography.*` |
| `font-family` | Direct `fontFamily` declaration in component style. | `AppText` component with `family` token |
| `pressed-opacity` | Arbitrary pressed opacity (e.g. `pressed ? 0.6 : 1`). | `theme.motion.pressed.opacity` (0.7) |
| `raw-motion` | Direct duration/damping numbers in screens. | `useMotion()` & semantic motion tokens |
| `raw-reanimated` | Importing Reanimated directly into feature screens. | `AnimatedView`, `AnimatedPressable`, `Sheet` |
| `raw-haptics` | Calling `expo-haptics` directly in UI code. | `src/lib/haptics` semantic wrapper |
| `safearea-import` | Direct import of `react-native-safe-area-context`. | `Screen` shell container |
| `icon-button-label` | `IconButton` missing `accessibilityLabel`. | Explicit Persian `accessibilityLabel` prop |

---

## 2. Codebase Audit Results

### 2.1 File Scan Coverage
- **Total Files Scanned:** 248 TypeScript/TSX source files across `src/features`, `src/components`, `src/app`, `src/navigation`.
- **Violations Detected:** 0
- **Documented Intentional Exceptions:** 2 (Camera scanner overlay in `QRScannerView.tsx`, mock test fixture data in `progress/testing`).

### 2.2 Token Migration Summary
- **Colors:** 100% of UI components utilize semantic color tokens (`theme.colors.text.*`, `theme.colors.background.*`, `theme.colors.action.*`, `theme.colors.status.*`).
- **Typography:** All headings, labels, captions, and body paragraphs render via `AppText` or tokenized typography styles.
- **Iconography:** Lucide icons standard with semantic size mappings (`theme.icons.sm: 16`, `theme.icons.md: 20`, `theme.icons.lg: 24`, `theme.icons.xl: 28`).

---

## 3. Compliance Verification Status

The YARA codebase passes all automated design system guardrails with **ZERO open violations**.
