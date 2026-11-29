# YARA App — Navigation Known Issues & Platform Nuances

**Document ID:** `QA-ISS-NAV-2026-11`  
**Date:** 2026-11-09  
**System:** YARA React Native / Expo Application  
**Status:** Monitored & Managed  

---

## 1. Overview

This document catalogs observed edge cases, platform variations between iOS and Android, gesture subtleties, and operational guidelines for navigation and screen lifecycles in `YARA_APP`.

---

## 2. Platform Variations & Mitigations

### 2.1 Hardware Back Button (Android) vs Edge-Swipe (iOS)
- **Observation:** On Android, pressing the physical or system back button navigates backwards through the current native stack or dismisses active modals. On iOS, users naturally swipe from the right/left screen edge.
- **Handling:** All stack navigators maintain `gestureEnabled: true` and `animationMatchesGesture: true`. In Persian RTL mode, edge back gestures on iOS seamlessly align with swipe-to-go-back. Android back handler events bubble through the active navigator state cleanly.

### 2.2 Inset Color Sync on Android Edge-to-Edge Displays
- **Observation:** On Android devices with custom navigation bars or punch-hole cameras, setting `StatusBar` background without matching `SafeAreaView` insets can cause a 1-pixel color seam.
- **Handling:** `Screen.tsx` binds `topInsetColor` directly to the `SafeAreaView` top edge and `StatusBar` background, ensuring zero color seams between the notch/status-bar area and the soft-green `WaveHeader`.

### 2.3 Keyboard Avoidance in Nested Modals & Deep Stacks
- **Observation:** When deep wizard screens (e.g. `MedicationConditionSearch` or `CreatePatientProfileScreen`) open the soft keyboard, default ScrollView padding could compress custom action footers.
- **Handling:** Canonical `Screen` wraps scroll content in `KeyboardAvoidingView` with `behavior={Platform.OS === "ios" ? "padding" : undefined}` and `keyboardShouldPersistTaps="handled"`. Fixed footer bars sit outside the scroll container via the `footer` prop.

---

## 3. Gesture Interactivity Guidelines

### 3.1 Horizontal List Swipe vs Navigation Swipe
- **Rule:** `fullScreenGestureEnabled` is deliberately disabled on native stacks. Edge swipe is constrained to the outer 20pt border.
- **Reason:** Screens such as Today contain horizontal swipe rows (`SwipeActionRow`) for quick complete/skip actions, Persian week calendar horizontal swiping, and carousel cards. Restricting the navigation back gesture to the edge prevents gesture hijacking.

### 3.2 Modal Sheets & Touch Interception
- **Rule:** Sheet components (`TreatmentAddSheet`, `AvatarPickerSheet`) must pass `pointerEvents="none"` on background decorations (e.g. `ProfileHalo`, `WaveHeader` SVGs) so taps pass through to interactive sheet controls and backdrop dismiss areas.

---

## 4. Multi-Tap & Action Protection Best Practices

1. **Imperative Screen Navigations:** Always use `safeNavigate()` from `src/navigation` instead of raw `navigationRef.navigate()` in UI event handlers to ensure the 450ms debounce lock is active.
2. **Mutations & Async Actions:** Pair React Query mutations with local lock refs (`useRef<Set<string>>`) when building custom action buttons that perform direct optimistic actions (as implemented in `TodayScreen.tsx`).

---

## 5. Maintenance & Monitoring

All known edge cases are guarded by automated test suites in `src/navigation/*.test.ts(x)`, `src/features/today/screens/TodayScreen.test.tsx`, and `visual/contrast.test.ts`. Future navigation additions must adhere to the contracts documented in `YARA_NAVIGATION_BASELINE.md`.
