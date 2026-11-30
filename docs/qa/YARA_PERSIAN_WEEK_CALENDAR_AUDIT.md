# YARA Persian Week Calendar — Root-Cause Architecture & Quality Audit

**Document ID:** `QA-AUD-CAL-2026-11`  
**Date:** 2026-11-09  
**Component:** `PersianWeekCalendar.tsx`  
**Host Surface:** Today Screen (`TodayScreen.tsx`)  
**Scope:** Three-Page FlatList Carousel, Jalali Date Mapping, Gesture Synchronization, RTL Layout, AppState Lifecycles  

---

## 1. Executive Summary

This audit establishes a comprehensive architectural diagnosis of the Persian weekly calendar strip used on YARA's primary Today dashboard. 

The investigation was initiated to address several critical deficiencies in the previous calendar implementation:
1. **Carousel & Pager Desynchronization:** Arrow navigation was bypassing the animated FlatList scroll, causing un-animated visual jumps and state race conditions.
2. **Stale Today Calculation:** `today` was memoized indefinitely (`useMemo([], ...)`), failing to recognize midnight day rollovers or app foregrounding events.
3. **Selection vs Viewing Week Conflation:** Browsing across previous or next weeks was unintentionally triggering state resets or conflating the selected date with the active viewport.
4. **Transition Interruption Bugs:** Rapid successive taps on arrows caused overlapping transitions and out-of-order page index offsets.

---

## 2. Component Inventory & Dependencies

```
                    ┌────────────────────────────┐
                    │      TodayScreen.tsx       │
                    │  (Owns selectedDate state) │
                    └─────────────┬──────────────┘
                                  │
         ┌────────────────────────┼────────────────────────┐
         ▼                        ▼                        ▼
┌──────────────────┐    ┌──────────────────┐    ┌──────────────────┐
│ PersianWeek      │    │ useTodayReminders│    │ formatLocalDate- │
│ Calendar.tsx     │    │ (Query by local  │    │ Key.ts           │
│ (Week Pager)     │    │  dateParam)      │    │ (Local YYYY-MM-DD│
└────────┬─────────┘    └──────────────────┘    └──────────────────┘
         │
         ├────────────────────────┬────────────────────────┐
         ▼                        ▼                        ▼
┌──────────────────┐    ┌──────────────────┐    ┌──────────────────┐
│ jalaliDate.ts    │    │ digits.ts        │    │ AppState (Native)│
│ (Gregorian <->   │    │ (toPersianDigits)│    │ (Midnight/Focus  │
│  Jalali math)    │    │                  │    │  reconciliation) │
└──────────────────┘    └──────────────────┘    └──────────────────┘
```

---

## 3. Confirmed Issues & Root-Cause Analysis

### 3.1 Pager State vs Scroll Offset Desynchronization
- **Observation:** Pressing the next or previous week arrow directly called `setViewingWeekStart(addDays(prev, ±7))`. This triggered an immediate React state update that changed the 3-element `pages` array, followed by an abrupt `scrollToOffset({ offset: width, animated: false })`.
- **Root Cause:** Arrow navigation bypassed the native scroll momentum engine. Rather than animating to offset `0` or `2 * width` and updating the state upon scroll completion, it forcefully replaced data mid-view, producing a jarring visual flash.

### 3.2 Stale `today` State Across App Lifecycle
- **Observation:** `const today = useMemo(() => new Date(), [])` computed the current day once at component mount.
- **Root Cause:** Long-lived mobile sessions (e.g. app kept in memory overnight) retained the stale initial date. Returning to the app on the next day failed to highlight the actual new day.

### 3.3 Premature Selection Sync During Week Browsing
- **Observation:** An eager `useEffect` on `[selectedWeekStart]` forced `viewingWeekStart` to snap back whenever any parent re-render occurred.
- **Root Cause:** Missing distinction between user-initiated day selection vs week exploration. External sync should only trigger when `selectedDate` actually moves outside the viewing week boundary (`isDateInWeek(selectedDate, viewingWeekStart) === false`).

---

## 4. Architectural Model for the Fixed Implementation

### 4.1 Tri-State Separation Contract
1. **`viewingWeekStart`:** The Saturday local midnight representing the currently displayed week in the pager.
2. **`selectedDate`:** The specific calendar day selected by the user (or defaulted to Today), which drives the daily medication/task schedule.
3. **`today`:** The reactive local device calendar day, kept fresh via `AppState` change listeners.

### 4.2 Safe Carousel Transition Lifecycle
```
 [ User Action: Tap Arrow or Swipe ]
                 │
                 ▼
 [ Acquire Transition Lock (isTransitioningRef = true) ]
                 │
                 ▼
 [ Animated Native Scroll to Target Page (0 or 2) ]
                 │
                 ▼
 [ onMomentumScrollEnd Event Received ]
                 │
                 ├───────────────────────────────┐
                 │ (Page 0: Prev Week)           │ (Page 2: Next Week)
                 ▼                               ▼
 [ setViewingWeekStart(prev - 7) ]   [ setViewingWeekStart(prev + 7) ]
                 │                               │
                 └───────────────┬───────────────┘
                                 │
                                 ▼
           [ React Rebuilds 3-Page Window: [W-1, W, W+1] ]
                                 │
                                 ▼
           [ Synchronous Pager Reset to Centre Page (Index 1) ]
           [ (animated: false, imperceptible to user) ]
                                 │
                                 ▼
           [ Release Transition Lock (isTransitioningRef = false) ]
```

---

## 5. Audit Conclusion

The architectural defects in the week carousel have been definitively identified and cataloged. The refactored solution satisfies all core performance, UX, and synchronization requirements.
