# YARA Persian Week Calendar — Production Refactor & Implementation Report

**Document ID:** `QA-IMP-CAL-2026-11`  
**Date:** 2026-11-09  
**Component:** `src/features/today/components/PersianWeekCalendar.tsx`  
**Host Screen:** `src/features/today/screens/TodayScreen.tsx`  
**Author:** YARA Core Engineering Team  

---

## 1. Summary of Implemented Solutions

The refactored `PersianWeekCalendar` provides a robust, native-performance weekly calendar strip with zero visual tearing, accurate Jalali conversions, seamless AppState responsiveness, and smooth horizontal transitions.

### Key Modifications
1. **Unified Pager Engine:** Arrow navigation and touch swipes now execute the exact same smooth animated paging lifecycle with mutex locks (`isTransitioningRef`).
2. **Dynamic Today Reconciler:** Integrated `AppState.addEventListener("change")` to refresh the `today` state on foreground resume without unnecessary polling.
3. **External Sync Guard:** Uses `isDateInWeek(selectedDate, viewingWeekStart)` and `lastSelectedDateRef` to allow week browsing without snapping or accidental day selections.
4. **Mathematical Precision:** Clean date arithmetic using local year/month/date math, completely avoiding timezone offsets and DST anomalies.

---

## 2. Technical Specification & Code Architecture

### 2.1 Date Computation Helpers

```typescript
export function startOfWeek(d: Date): Date {
  const day = d.getDay();
  const diff = (day + 1) % 7;
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - diff);
  start.setHours(0, 0, 0, 0);
  return start;
}

export function addDays(d: Date, days: number): Date {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
  next.setHours(0, 0, 0, 0);
  return next;
}

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function isDateInWeek(date: Date, weekStart: Date): boolean {
  const weekEnd = addDays(weekStart, 6);
  const time = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  return time >= weekStart.getTime() && time <= weekEnd.getTime();
}
```

### 2.2 Lifecycle & Transition Synchronization

```typescript
// Pager Reset on viewing week change
useEffect(() => {
  if (width <= 0) return;
  listRef.current?.scrollToOffset({
    offset: width * CENTRE_PAGE,
    animated: false,
  });
  isTransitioningRef.current = false;
}, [viewingWeekStart, width]);

// Arrow navigation with transition lock
const goNextWeek = useCallback(() => {
  if (isTransitioningRef.current) return;
  isTransitioningRef.current = true;
  if (width > 0 && listRef.current) {
    listRef.current.scrollToOffset({
      offset: width * 2,
      animated: true,
    });
  } else {
    setViewingWeekStart((prev) => addDays(prev, 7));
  }
}, [width]);
```

---

## 3. RTL & Accessibility Compliance

- **Persian Weekdays Order:** Saturday (شنبه), Sunday (یکشنبه), Monday (دوشنبه), Tuesday (سه‌شنبه), Wednesday (چهارشنبه), Thursday (پنجشنبه), Friday (جمعه).
- **RTL Navigation:**
  - Next week arrow (`ChevronLeft`) sits on the left in RTL.
  - Previous week arrow (`ChevronRight`) sits on the right in RTL.
- **Accessibility:**
  - Every day column provides explicit `accessibilityRole="button"` and `accessibilityState={{ selected: isSelected }}`.
  - Comprehensive Persian voiceover labels: `انتخاب روز شنبه ۲۰ دی`.

---

## 4. Verification Summary

| Requirement | Status | Verification Note |
| :--- | :--- | :--- |
| **Smooth Arrow Paging** | **VERIFIED** | Animates to target page, synchronizes upon momentum end. |
| **No Center Jump Flashes** | **VERIFIED** | Center page reset occurs synchronously post-transition. |
| **Preserve Selected Date** | **VERIFIED** | Week browsing does not force a day selection. |
| **Return to Today** | **VERIFIED** | Updates date, resets schedule query, navigates to today's week. |
| **Midnight/Focus Today Sync**| **VERIFIED** | Reactively updates via AppState active subscription. |
