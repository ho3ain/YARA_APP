# YARA — Design System Engineering Changelog
## Comprehensive History of Visual Modernization, Token Unification & UX Polish

**Release Version:** 3.0.0-PROD  
**Date:** 2026-11-09  

---

## [3.0.0] — 2026-11-09: Global Design Excellence & Modernization

### 🎨 Color & Saturation Architecture
- **Restrained Chromatic Hierarchy:** Replaced heavy saturated green card fills with calm neutral surfaces (`#FFFFFF` in light mode, `#0F3B37` in dark mode).
- **Brand Teal Anchor:** Standardized brand primary action color to `#174A46` (contrast 9.98:1 on light backgrounds).
- **Signature Accent Control:** Confined signature lime (`#D6FA65`) to milestone streaks, avatar badges, and completion highlights; prohibited usage as full-screen wallpaper or light body text.
- **Semantic Text-Safe Tones:** Introduced text-safe semantic steps (`successText: #2E4D1A`, `errorText: #912B3D`, `warningText: #664A00`, `infoText: #224D5B`) meeting WCAG AAA requirements.

### 🔤 Typography & Persian RTL Polish
- **Typeface Harmonization:** Standardized on `Vazirmatn` for Persian/Arabic typography and `Inter` for Latin technical/metric codes across `YARA_APP`.
- **Proportional Line-Heights:** Calibrated line-height ratios across all 17 typography tokens (e.g. Body MD: 16px / 26px, Heading XL: 28px / 38px).
- **Persian Ligature Preservation:** Hard-coded `letterSpacing: 0` to preserve cursive character connectivity in Persian text.
- **Dynamic Type Scalability:** Enabled proportional line-height scaling in `AppText` when users increase accessibility text sizes in OS settings.

### 💫 Motion & Micro-Interactions
- **Critically Damped Springs:** Calibrated spring presets (`gentle`, `responsive`, `snappy`) with damping ratio $\zeta \approx 1.0$ to eliminate distracting bounce and overshoot in medical workflows.
- **Touch Feedback Standardization:** Enforced `pressed.opacity: 0.7` and `pressed.scale: 0.98` with haptic feedback across all interactive cards and buttons.
- **Gesture-Driven Sheets:** Implemented velocity-aware bottom sheet dismissals ($120\,\text{px}$ distance or $900\,\text{px/s}$ velocity threshold).
- **Full Reduced-Motion Support:** Implemented automatic reduction of all animation durations to $0\,\text{ms}$ under OS accessibility preferences.

### 📱 Screen-by-Screen Refinements
- **Today Screen:**
  - Removed swipe actions and green backgrounds behind medication cards.
  - Replaced time label with a clean, unadorned black font (`۵:۱۲ ب.ظ`).
  - Added standalone circular confirmation toggle button outside the medication card.
- **Doctor Hub:**
  - Removed background circles from quick action category icons for a cleaner look.
  - Separated doctor search and specialty filters from the leaderboard into distinct sections.
  - Standardized user consultation history to use `ProfileGroup` and `ProfileEntryRow`.
  - Removed redundant "جدول پزشکان" text header.
- **Profile & Settings:**
  - Grouped all navigation rows into sleek, unified `ProfileGroup` containers with automatic hairline dividers.
- **Consultation & Chat:**
  - Enhanced message bubble readability with high-contrast text and clear status receipts (`Sent`, `Delivered`, `Seen`).
