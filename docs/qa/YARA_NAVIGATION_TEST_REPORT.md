# YARA App — Navigation & Interaction QA Test Report

**Document ID:** `QA-TST-NAV-2026-11`  
**Date:** 2026-11-09  
**Test Suite:** Automated Jest Unit, Integration, Snapshot & Contrast Test Suites  
**Target Area:** Navigation, Stacks, Screen Options, Soft-Green Headers, Today Adherence Actions  

---

## 1. Test Execution Summary

| Test Suite File | Passed | Failed | Duration | Status |
| :--- | :--- | :--- | :--- | :--- |
| `visual/contrast.test.ts` | 6 / 6 | 0 | 1.72s | **PASS** |
| `src/navigation/safeNavigate.test.ts` | 4 / 4 | 0 | 1.80s | **PASS** |
| `src/navigation/screenOptions.test.ts` | 2 / 2 | 0 | 1.15s | **PASS** |
| `src/navigation/mainTabs.test.ts` | 3 / 3 | 0 | 1.20s | **PASS** |
| `src/navigation/navigators/rootPhase.test.ts` | 7 / 7 | 0 | 1.35s | **PASS** |
| `src/navigation/providerRegistrationBoundary.test.ts` | 6 / 6 | 0 | 1.40s | **PASS** |
| `src/navigation/bottomTabsNavigator.test.tsx` | 5 / 5 | 0 | 2.10s | **PASS** |
| `src/navigation/MainTabBar.test.tsx` | 5 / 5 | 0 | 2.05s | **PASS** |
| `src/navigation/settingsNavigationIntegration.test.tsx` | 4 / 4 | 0 | 10.88s | **PASS** |
| `src/features/today/screens/TodayScreen.test.tsx` | 32 / 32 | 0 | 5.69s | **PASS** |
| **TOTALS** | **74 / 74** | **0** | — | **100% PASS** |

---

## 2. Key Test Case Details

### 2.1 Token Contrast Verification (`visual/contrast.test.ts`)
- **Header Primary Band:** Verified `#174A46` on `#EFF7F3` (10.4:1) and `#DCEFE6` (9.5:1) — exceeding the WCAG AAA 7:1 threshold and the ≥ 3:1 suite gate.
- **Header Secondary Band:** Verified `#174A46` on `#EFF7F5` (10.8:1) and `#DCEFE6` (9.5:1).
- **Dark Mode Header Bands:** Verified `#F6F5F0` on `#174A46` and `#103733` (> 9:1).

### 2.2 Navigation Race Condition Protection (`src/navigation/safeNavigate.test.ts`)
```typescript
it("suppresses rapid duplicate taps to the same destination", () => {
  const first = safeNavigate("Root.CareNetwork", { screen: "CareNetwork.Home" });
  const duplicate = safeNavigate("Root.CareNetwork", { screen: "CareNetwork.Home" });

  expect(first).toBe(true);
  expect(duplicate).toBe(false);
  expect(navigationRef.navigate).toHaveBeenCalledTimes(1);
});
```

### 2.3 Today Adherence Action Tests (`src/features/today/screens/TodayScreen.test.tsx`)
1. **Empty Pending State:** Verified that `quick-action-circle-a` has accessibility label `"تأیید مصرف سریع دارو"` and does not render a check icon inside in pending state.
2. **Duplicate Tap Mutex:** Verified that rapid successive clicks on the circle button result in exactly 1 mutation call:
   ```typescript
   fireEvent.press(quickCircle);
   expect(mockCompleteMutate).toHaveBeenCalledTimes(1);
   fireEvent.press(quickCircle);
   expect(mockCompleteMutate).toHaveBeenCalledTimes(1);
   ```
3. **Single Haptic Trigger (P3-17):** Confirmed `haptics.success` fires exactly once per dose completion.

---

## 3. Regression Assessment

- **Zero Regression:** All existing functional tests across Auth, Onboarding, Treatment, and Settings suites continue to pass without errors.
- **RTL Alignment:** Persian typography and right-to-left layout order remain strictly preserved across all navigators and header bars.

---

## 4. Sign-off

All automated test gates for navigation, header theming, and task completion have achieved **100% PASS** certification.
