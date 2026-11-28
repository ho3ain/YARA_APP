# YARA — Component Inventory & UI Kit Specification
## Comprehensive Catalogue of Shared Primitives, Layout Containers, Interactive Controls, and Complex Domain Modules

**Version:** 3.0.0-PROD  
**Frameworks:** React Native (Mobile) & React MUI (Panel)  

---

## 1. Core Primitives & Layout Containers

### 1.1 `Screen`
- **Location:** `src/components/layout/Screen.tsx`
- **Variants:** `scrollable={true|false}`, `keyboardAvoiding={true|false}`, `noTopInset={true|false}`
- **Props:** `contentPadding`, `contentContainerStyle`, `refreshControl`, `footer`, `statusBarStyle`, `topInsetColor`
- **Accessibility:** Manages `SafeAreaView` insets and limits tablet maximum content measure to $720\,\text{px}$.

### 1.2 `Header`
- **Location:** `src/components/layout/Header.tsx`
- **Props:** `title`, `titleVariant`, `subtitle`, `showBack`, `onBackPress`, `rightIcon`, `rightLabel`, `leading`, `trailing`, `align`
- **RTL Features:** Direction-aware back icon (`ChevronRight` on RTL, `ChevronLeft` on LTR) with explicit `accessibilityLabel="بازگشت"`.

### 1.3 `Card`
- **Location:** `src/components/ui/Card.tsx`
- **Variants:** `default` (subtle hairline + soft shadow), `outlined` (1px border), `elevated` (medium shadow), `flat` (tinted surface, no shadow).
- **Interactive State:** When `interactive={true}` and `onPress` provided, renders as accessible `Pressable` with token-based pressed opacity and selection border highlights.

---

## 2. Interactive Controls & Form Elements

### 2.1 `Button`
- **Location:** `src/components/ui/Button.tsx`
- **Variants:** `primary` (deep teal `#174A46`), `secondary` (soft teal `#DCEFE6`), `outline`, `ghost`, `destructive` (`#B9344A`).
- **Sizes:** `sm` (minHeight 40px), `md` (minHeight 52px), `lg` (minHeight 60px).
- **States:** `default`, `pressed` (opacity 0.7), `focused` (border highlight), `loading` (spinner), `success` (animated checkmark), `disabled` (opacity 0.5, non-interactive).

### 2.2 `IconButton`
- **Location:** `src/components/ui/IconButton.tsx`
- **Variants:** `ghost`, `soft`, `outline`, `solid`.
- **Enforcement:** Requires `accessibilityLabel` prop (guarded by `scripts/ui-audit-guardrails.js`). Minimum touch target guaranteed ($44 \times 44\,\text{pt}$).

### 2.3 `Input`
- **Location:** `src/components/ui/Input.tsx`
- **Variants:** `singleline`, `multiline`, `password`, `numeric`.
- **States:** `default` (border `#DCDDD2`), `focused` (border `#3F9573`), `error` (border `#B9344A`), `success` (border `#466B2D` + check icon), `loading` (inline spinner), `readOnly` (non-interactive, preserved contrast).

### 2.4 `Checkbox` & `Radio`
- **Location:** `src/components/ui/Checkbox.tsx`, `src/components/ui/Radio.tsx`
- **Semantic Mapping:** Maps selection states to `theme.colors.action.primary`. High contrast focus ring for keyboard/switch accessibility.

### 2.5 `Sheet` (Bottom Sheet)
- **Location:** `src/components/ui/Sheet.tsx`
- **Gesture Physics:** Direct manipulation drag with gesture threshold dismissal ($120\,\text{px}$ travel or $900\,\text{px/s}$ velocity).
- **Spring Transition:** Critically damped spring settling with full reduced motion override.

---

## 3. List & Navigation Groups

### 3.1 `ProfileGroup`
- **Location:** `src/features/account/components/ProfileGroup.tsx`
- **Purpose:** Surfaces grouped rows in a unified rounded container with automatic internal hairline dividers. Eliminates nested card clutter.

### 3.2 `ProfileEntryRow`
- **Location:** `src/features/account/components/ProfileEntryRow.tsx`
- **Slots:** Leading Icon, Title, Subtitle, Value Badge, Trailing Chevron / Custom Switch.
- **RTL Support:** Full Persian layout alignment with proper icon flipping and hit slop targets.

---

## 4. Feedback & Status Components

### 4.1 `LoadingState` & `Spinner`
- **Location:** `src/components/feedback/LoadingState.tsx`, `src/components/ui/Spinner.tsx`
- **Behavior:** Calm rotational pulse, scalable sizes (`sm`, `md`, `lg`), token-mapped brand ink.

### 4.2 `EmptyState`
- **Location:** `src/components/feedback/EmptyState.tsx`
- **Composition:** Contextual illustration (SVG), Title (`headingSm`), Description (`bodySm`), Optional Action Button (`Button`).

### 4.3 `ErrorBanner` & `ErrorState`
- **Location:** `src/components/feedback/ErrorBanner.tsx`, `src/components/feedback/ErrorState.tsx`
- **Coloration:** Soft error container (`#FFDDE2`) with text-safe dark red ink (`#912B3D`) and retry callback.

### 4.4 `Toast`
- **Location:** `src/components/feedback/toastConfig.tsx`
- **Types:** `success`, `error`, `info`, `warning`.
- **Accessibility:** Screen-reader live region announcement (`accessibilityLiveRegion="polite"`).

---

## 5. Component Verification Status

All components are strictly typed, unit-tested (`jest`), and verified across all viewport sizes and theme modes.
