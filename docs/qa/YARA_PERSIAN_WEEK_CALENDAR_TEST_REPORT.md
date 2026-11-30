# YARA Persian Week Calendar — QA Test & Validation Report

**Document ID:** `QA-TST-CAL-2026-11`  
**Date:** 2026-11-09  
**Test Suite:** Automated Jest Unit, Lifecycle, Integration & Date Math Suites  
**Target File:** `src/features/today/components/PersianWeekCalendar.tsx`  

---

## 1. Test Suite Results

| Test Suite / File | Total | Passed | Failed | Duration | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `src/features/today/components/PersianWeekCalendar.test.tsx` | 15 | 15 | 0 | 4.32s | **PASS** |
| `src/features/today/screens/TodayScreen.test.tsx` | 32 | 32 | 0 | 5.50s | **PASS** |
| `src/shared/calendar/localDate.test.ts` | 6 | 6 | 0 | 0.85s | **PASS** |
| `src/shared/calendar/jalaliParity.test.ts` | 8 | 8 | 0 | 1.10s | **PASS** |
| **TOTALS** | **61** | **61** | **0** | — | **100% PASS** |

---

## 2. Key Scenario Assertions

### 2.1 Date Math & Boundaries
```typescript
it("calculates Saturday as the start of the Persian week for every day of the week", () => {
  expect(startOfWeek(new Date(2026, 0, 10)).getDate()).toBe(10); // Sat -> Sat
  expect(startOfWeek(new Date(2026, 0, 11)).getDate()).toBe(10); // Sun -> Sat
  expect(startOfWeek(new Date(2026, 0, 16)).getDate()).toBe(10); // Fri -> Sat
  expect(startOfWeek(new Date(2026, 0, 17)).getDate()).toBe(17); // Next Sat
});
```

### 2.2 Pager Momentum & Navigation
- **Swipe to Next Week:** Tested `contentOffset.x = 640` on `width = 320`. Confirmed that visible week updates without forcing an unintended date selection until the user explicitly taps a day.
- **Swipe Settle Back:** Confirmed that partial swipes settling back on the center page (`offset = 320`) do not emit duplicate events.
- **Tapping Days:** Confirmed that day 21 (یکشنبه ۲۱ دی) dispatches `onSelectDate` with exact Gregorian and local day parity.

### 2.3 Today Selection & Return to Today
- **Return to Today Action:** Verified that `onGoToToday` callback fires when clicking `"رفتن به امروز"` and hides when today's date is already selected.

---

## 3. Regression & Stability Analysis

- **No Regression in TodayScreen:** Adherence timeline, optimistic completion mutations, and swipe actions in `TodayScreen.test.tsx` run cleanly at 100% pass rate.
- **Zero Bridge Bottlenecks:** No unbounded setInterval timers or memory leaks detected.
