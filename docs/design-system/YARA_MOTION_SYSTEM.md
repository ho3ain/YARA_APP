# YARA — Motion System & Interaction Physics Specification
## Timing Scales, Easing Curves, Critically Damped Springs, Micro-Interactions, and Reduced Motion Support

**Version:** 3.0.0-PROD  
**Author:** Principal Product Designer & Senior Motion Engineer  

---

## 1. Motion Philosophy

In a medical and healthcare application, motion serves three precise purposes:
1. **Spatial Clarity:** Helps the user understand where they came from and where they are going.
2. **Immediate Feedback:** Confirms that a tap, toggle, or data entry was successfully registered.
3. **Calm Precision:** Motion must feel responsive, organic, and instantaneous—never playful, bouncy, or delayed.

---

## 2. Motion Duration Ramp

| Token | Duration (ms) | Usage Scenario |
|---|---|---|
| `duration.instant` | $0\,\text{ms}$ | Reduced-motion mode, immediate state toggle |
| `duration.fast` | $150\,\text{ms}$ | Button press, toggle switch, checkbox check, chip selection |
| `duration.normal` | $250\,\text{ms}$ | Card expansion, accordion collapse, fade in/out |
| `duration.emphasized` | $400\,\text{ms}$ | Full-surface presentation, bottom sheet slide-in, dialog reveal |
| `duration.slow` | $600\,\text{ms}$ | Milestone celebration, progress bar filling on launch |

---

## 3. Easing Curves & Mathematical Physics

### 3.1 Easing Curves (Cubic Bézier)
- **Standard (`easing.standard`):** `cubic-bezier(0.2, 0.0, 0.0, 1.0)` — used for symmetric element movement and general transitions.
- **Decelerate (`easing.decelerate`):** `cubic-bezier(0.05, 0.7, 0.1, 1.0)` — used for incoming elements entering the viewport.
- **Accelerate (`easing.accelerate`):** `cubic-bezier(0.3, 0.0, 0.8, 0.15)` — used for dismissed elements exiting the viewport.

### 3.2 Spring Physics Configurations
All spring transitions in YARA are **critically damped** ($\zeta = \frac{c}{2\sqrt{km}} \approx 1.0$) to guarantee zero overshoot bounce:

$$\text{Damping Ratio } \zeta = \frac{\text{damping}}{2 \cdot \sqrt{\text{stiffness} \cdot \text{mass}}}$$

| Spring Profile | Damping | Stiffness | Mass | $\zeta$ Value | Behavior |
|---|---|---|---|---|---|
| **`spring.gentle`** | 31 | 240 | 1.0 | $\approx 1.00$ | Long-travel sheet release settling |
| **`spring.responsive`** | 38 | 360 | 1.0 | $\approx 1.00$ | Standard interactive elements, chips |
| **`spring.snappy`** | 44 | 480 | 1.0 | $\approx 1.00$ | Fast switch toggles, keypad press |

---

## 4. Micro-Interactions & Gestures

### 4.1 Touch Feedback
- **Opacity Feedback:** `pressed.opacity = 0.7`
- **Scale Feedback:** `pressed.scale = 0.98` (Smooth spring scaling via `AnimatedPressable.tsx`)
- **Haptic Feedback:** `haptics.selection()` on chip taps, `haptics.toggle()` on switches, `haptics.impactMedium()` on primary action confirmations.

### 4.2 Bottom Sheet Gestures
- **Dismiss Distance:** Pulling downward $>120\,\text{px}$ dismisses the sheet.
- **Velocity Dismissal:** Swiping downward with velocity $>900\,\text{px/s}$ triggers rapid dismissal.
- **Pan Activation:** Vertical threshold of $16\,\text{px}$ before pan activates, allowing horizontal list scrolling without gesture collision.

### 4.3 Staggered Entrances
Entrances for complex lists (e.g. daily medication list) use structured choreography:
- Base Delay: $60\,\text{ms}$
- Stagger Step: $70\,\text{ms}$ per item
- Hard Cap: Max $240\,\text{ms}$ total delay to ensure the screen feels instantaneous.

---

## 5. Reduced Motion Accessibility

When `reduceMotion` is enabled (either via device OS preferences or app settings):
- All durations collapse to `duration.instant` ($0\,\text{ms}$).
- `pressed.scale` defaults to $1.0$.
- Spring physics are bypassed in favor of instant layout updates.
- Loading skeletons switch from shimmering animations to static, low-contrast indicators.
