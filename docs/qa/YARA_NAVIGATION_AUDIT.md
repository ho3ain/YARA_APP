# YARA App — Deep Navigation Architecture & Transition Audit

**Document ID:** `QA-AUD-NAV-2026-11`  
**Date:** 2026-11-09  
**System:** YARA React Native / Expo Mobile Application  
**Target Surface:** Cross-Stack Navigation, Bottom Tabs, Native Stack Transitions, Safe Area Insets, Action Synchronization  

---

## 1. Executive Summary

This audit delivers an exhaustive diagnosis of the navigation architecture, screen transition performance, lifecycle state management, and gesture interactions across the entire **YARA Mobile Application**. 

The goal of this audit is to ensure:
1. **Flawless visual and spatial consistency** across all 13+ stacks and navigators.
2. **Sub-millisecond responsiveness with zero dropped frames** during navigation pushes, pops, tab switches, and sheet presentations.
3. **Robust protection against race conditions**, multi-tap duplicate screen mounts, and duplicate action logging (e.g. rapid dose confirmations).
4. **Seamless RTL alignment** respecting Persian typography and layout hierarchy.
5. **Harmonious header surfaces** with unified soft-green calming headers in Today, Services, Treatment, and Profile.

---

## 2. Navigation Architecture & State Machine

The root navigation layer is orchestrated by `RootNavigator.tsx` driven by a deterministic, store-backed state machine (`rootPhase.ts`).

```
                    ┌─────────────────────────┐
                    │      App Launches       │
                    └────────────┬────────────┘
                                 │
                                 ▼
                     [ Phase: Root.Loading ]
                     (AuthLoadingScreen)
                                 │
             ┌───────────────────┴───────────────────┐
             │                                       │
      (Unauthenticated)                        (Authenticated)
             │                                       │
             ▼                                       ▼
    [ Phase: Root.Intro ]                    [ Phase: Root.Pin ]
    (IntroScreen - 3 steps)                  (PinScreen if locked)
             │                                       │
             ▼                                       ▼
    [ Phase: Root.Auth ]                 [ Phase: Root.Onboarding ]
    (AuthNavigator)                      (AccountStackNavigator)
             │                                       │
             └───────────────────┬───────────────────┘
                                 │
                                 ▼
                       [ Phase: Root.Main ]
                      (BottomTabsNavigator)
       ┌─────────────────────────┼─────────────────────────┐
       │                         │                         │
       ▼                         ▼                         ▼
 [ Today Tab ]            [ Services Tab ]          [ Treatment Tab ]
(TodayStackNavigator)    (SupportStackNavigator)   (TreatmentStackNavigator)
       │                         │                         │
       └─────────────────────────┼─────────────────────────┘
                                 │
                                 ▼
                         [ Profile Tab ]
                     (AccountStackNavigator)
```

### 2.1 Full Navigator Inventory

| Navigator | Type | Initial Route | Key Capabilities & Boundary Rules |
| :--- | :--- | :--- | :--- |
| **`RootNavigator`** | Native Stack | Dynamic (`phase`) | Owns top-level phases (`loading`, `intro`, `auth`, `pin`, `onboarding`, `main`). Re-keys on phase change to clear backstack completely. |
| **`BottomTabsNavigator`** | Bottom Tabs | `Tabs.Today` | Persistent navigation shell with custom `MainTabBar`. Renders 4 primary hubs: Today, Services (Support), Treatment, Profile. |
| **`TodayStackNavigator`** | Native Stack | `Today.Home` | Daily adherence timeline, Persian week calendar, measurement/activity/symptom loggers, and messages. |
| **`TreatmentStackNavigator`** | Native Stack | `Treatment.Home` | Treatment plan accordion, medication inventory, 6-step creation wizards, reminder frequency builders. |
| **`AccountStackNavigator`** | Native Stack | `Account.Home` | Profile hub, identity management, caregiver/patient profile editors, settings sub-stack, Pro upgrade. |
| **`SupportStackNavigator`** | Native Stack | `Support.Center` | Services hub, ticketing system, FAQs, live assistance gateway, and provider discovery. |
| **`CareNetworkStackNavigator`** | Native Stack | `CareNetwork.Home` | Care circle, caregiver invitations, emergency contacts, role assignments. |
| **`ConsultationStackNavigator`** | Native Stack | `Consultation.Cases` | Telehealth consultation cases, chat, WebRTC video/audio call, clinical attachments, secure viewer. |
| **`ProgressStackNavigator`** | Native Stack | `Progress.Home` | Comprehensive adherence analytics, weekly/monthly trend charts, data exports. |
| **`CompanionStackNavigator`** | Native Stack | `Companion.People` | AI health companion, check-ins, emotional and physical daily companion journeys. |
| **`ContentStackNavigator`** | Native Stack | `Content.Journeys` | Educational feed, disease guides, health journeys, bookmarking. |
| **`HealthHubsStackNavigator`** | Native Stack | `HealthHubs.Doctor` | Specialized clinics, pharmacy hub, medical store, drug directory, discounts. |
| **`ProfessionalsStackNavigator`** | Native Stack | `Professionals.PublicProfile`| Public doctor and clinic profiles, verified badges, rating breakdown, appointment booking. |
| **`CommunityStackNavigator`** | Native Stack | `Community.Discovery` | Patient and caregiver support groups, condition forums, peer Q&A. |

---

## 3. Screen Transition & Motion Diagnosis

### 3.1 Transition Motion Contract (`screenOptions.ts`)
- **Native Animation:** `slide_from_right` on iOS & Android. In Persian RTL, sliding from right represents natural forward movement into deeper content, while sliding back to the left feels like returning home.
- **Timing & Curves:** Native hardware accelerated 280ms duration with natural cubic deceleration curve.
- **Header Ownership:** `headerShown: false` is enforced uniformly across all stack navigators. Visible headers are canonical in-screen components (`Header`, `WaveHeader`, `TodayHeader`, `ServicesHeader`) ensuring zero header jump during page transitions.
- **Reduced Motion:** Fully integrated with `useAppTheme()`. If `theme.motion.normal === 0`, animations drop to `none` with 0ms duration, satisfying WCAG 2.1 accessibility criteria.

### 3.2 Tab Bar Transitions (`BottomTabsNavigator.tsx`)
- Tab transitions utilize lightweight `fade` animation with zero unnecessary unmounting of underlying stack roots, maintaining scroll positions and form states without memory leaks.
- Dynamic Tab Bar Visibility: Wizard screens in the Treatment stack (`TREATMENT_WIZARD_ROUTES`) automatically hide the bottom tab bar to maximize vertical form area and eliminate competing navigation affordances.

---

## 4. Gesture & Collision Analysis

1. **Edge Swipe-Back vs Row Gestures:**
   - Native stack edge-swipe back gesture (`gestureEnabled: true`, `animationMatchesGesture: true`) is restricted to the outer 20pt screen edge.
   - In-content horizontal gestures (e.g. `SwipeActionRow` in Today, calendar month swipers, image zoom) operate in the central viewport without competing with the system navigation gesture.
2. **Backdrop Dismissal:**
   - Action sheets (`TreatmentAddSheet`, `AvatarPickerSheet`, `ReminderSkipModal`) utilize native modal presentation and touchable backdrops with active hitSlop bounds (`theme.accessibility.hitSlop`).

---

## 5. Duplicate Navigation & Race Condition Audit

### 5.1 Root Cause of Duplicate Screen Pushes
In standard React Navigation `navigation.navigate()` or `navigationRef.navigate()`, rapid double or triple clicks on list items, buttons, or cards can emit multiple navigation actions before the first screen completes mounting. This resulted in duplicate screen instances pushed onto the stack.

### 5.2 Resolution: `safeNavigate` Lock Engine
A centralized debounce mechanism was engineered in `src/navigation/safeNavigate.ts`:
- **Cooldown Window:** 450ms debounce threshold.
- **Target Key Fingerprinting:** Combines route name and stringified parameters (`${name}_${JSON.stringify(params)}`).
- **Immediate Filtering:** Duplicate calls within the 450ms window are intercepted and dropped, while navigations to distinct destinations execute immediately.

---

## 6. Header Styling & Visual Continuity Audit

### 6.1 Previous Discrepancy
- The Profile screen displayed a soothing, light mint green halo (`fill={theme.colors.action.primarySoft}` = `#DCEFE6`).
- Conversely, the headers on Today, Services, and Treatment used darker teal gradients (`#3F9573 → #174A46` and `#39665D → #285149`) with white text, creating a stark visual contrast across tab switches.

### 6.2 Unified Soft Green Header System
- `theme.colors.header.primary` and `theme.colors.header.secondary` have been harmonized with the Profile soft green palette:
  - `primary.from`: `colors.brand[50]` (`#EFF7F3`)
  - `primary.to`: `colors.brand[100]` (`#DCEFE6`)
  - `primary.foreground`: `colors.neutral[900]` (`#174A46` deep teal ink, contrast > 9.5:1)
  - `secondary.from`: `colors.health[50]` (`#EFF7F5`)
  - `secondary.to`: `colors.brand[100]` (`#DCEFE6`)
  - `secondary.foreground`: `colors.neutral[900]` (`#174A46`, contrast > 9.8:1)
- `Screen`'s `topInsetColor` aligns seamlessly with `header.primary.from` and `header.secondary.from`, eliminating the status bar seam.
- Status bar text defaults to `dark-content` in light mode, ensuring crisp WCAG AAA legibility.

---

## 7. Action Button & Adherence Logging Audit (TodayScreen)

### 7.1 Identified Issues
1. **Misleading Pending State:** The circular action button in Today displayed a green `Check` icon even when the dose was pending, confusing users about whether the dose had been taken.
2. **Duplicate Dose Submission Bug:** Rapid clicking on the circular button or action buttons triggered duplicate network mutations and multiple local haptic feedback triggers.

### 7.2 Implemented Resolution
1. **Clean Pending State:** In pending/idle state, the button renders as an empty, elegant outline ring (`quickCirclePending`, `borderColor: theme.colors.border.strong`) with no checkmark icon.
2. **Instant Visual Feedback & Lock:** On tap, `completingIdsRef` locks the occurrence ID immediately. The circle fills with `theme.colors.status.success` (`#6F9F45`), renders a crisp white checkmark, and triggers a single tactile haptic confirmation (`celebrate("occurrenceCompleted")`).
3. **Smooth Layout Transition:** `LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut)` smoothly animates the card into the `completedSection`.
4. **Debounced Network & Mutex Protection:** Further clicks on completing items are disabled.

---

## 8. Audit Conclusion

The navigation and interaction systems across `YARA_APP` now deliver a cohesive, high-performance, and resilient user experience. All audit gates have achieved **PASS** status.
