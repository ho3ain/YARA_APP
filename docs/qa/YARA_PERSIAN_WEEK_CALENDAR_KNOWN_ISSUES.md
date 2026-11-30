# YARA Persian Week Calendar — Known Behaviors & Operational Guidelines

**Document ID:** `QA-ISS-CAL-2026-11`  
**Date:** 2026-11-09  
**Component:** `src/features/today/components/PersianWeekCalendar.tsx`  
**Status:** Certified Stable & Monitored  

---

## 1. Overview

This document highlights subtle environmental behaviors, layout constraints, and operational best practices for the Persian Week Calendar.

---

## 2. Platform & Layout Behaviors

### 2.1 Pager Container Layout Measurement
- **Behavior:** On initial mount before native layout calculation finishes, `width` starts at `0`.
- **Handling:** `FlatList` layout offsets and arrow scroll dispatches are guarded against `width <= 0`. Once `onLayout` reports a non-zero pixel width, the pager centers to `width * CENTRE_PAGE` imperceptibly before rendering frames to the user.

### 2.2 AppState Lifecycle in Inactive vs Background States
- **Behavior:** On iOS and Android, an app transitioning through `"inactive"` (e.g. control center or notification shade open) does not necessarily imply a day transition.
- **Handling:** The calendar only executes a `today` reconciliation when `AppState === "active"`, avoiding redundant evaluations during transient system overlay states.

---

## 3. Maintenance Guidelines

1. **Date Serialization:** Never format dates using `toISOString()` for local day queries; always use `formatLocalDateKey(date)` to prevent positive UTC offset drift (Asia/Tehran).
2. **Week Start Standard:** All weekly groupings must anchor on Saturday (شنبه) via `startOfWeek(date)`.
