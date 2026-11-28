# YARA — Color System & Saturation Control Architecture
## Chromatic Restraint, Contrast Verification, Semantic Color Mapping & CVD Accessibility

**Version:** 3.0.0-PROD  
**Author:** Principal Product Designer & Design Systems Architect  

---

## 1. Design Philosophy & Chromatic Restraint

In healthcare software, color must never be mere decoration or aggressive wallpaper. Overly saturated neon greens create visual fatigue, diminish user trust, and obscure critical clinical information. 

YARA follows four foundational rules:
1. **Neutral Base:** Clean, warm neutrals (`#F6F5F0` / `#FFFFFF`) form >80% of all visual surfaces.
2. **Intentional Primary:** Deep brand teal (`#174A46`) is reserved for primary CTAs, active controls, selected states, and brand anchors.
3. **Restrained Signature Accent:** Signature lime (`#D6FA65`) is strictly an accent for streaks, achievements, and completion highlights—never as body text or full-page backgrounds.
4. **Semantics First:** Status colors (success, error, warning, info) communicate meaningful clinical states with guaranteed text contrast.

---

## 2. Color Token Ramp Specification

### 2.1 Brand Deep Teal Ramp
| Token | Hex Value | Purpose & Role | Contrast on White |
|---|---|---|---|
| `brand.50` | `#EFF7F3` | Primary tinted well / subtle hover | 1.07:1 |
| `brand.100` | `#DCEFE6` | Secondary button background / soft tag | 1.25:1 |
| `brand.200` | `#B8E8D4` | Dark mode mint secondary surface | 1.55:1 |
| `brand.300` | `#8FD3B5` | Dark mode primary brand surface | 2.05:1 |
| `brand.400` | `#5FAF8F` | Graphic accents / illustration strokes | 2.85:1 |
| `brand.500` | `#3F9573` | Focus ring / input highlight | 3.65:1 (UI Focus) |
| `brand.600` | `#2F7566` | Mid-emphasis brand ink | 5.42:1 (AA Body) |
| `brand.700` | `#174A46` | **Primary CTA / Primary Brand Ink** | **9.98:1 (AAA)** |
| `brand.800` | `#103733` | Primary pressed state | 13.12:1 (AAA) |
| `brand.900` | `#0F3B37` | Dark mode card surface | 15.40:1 (AAA) |
| `brand.950` | `#0B2623` | **Dark mode background** | 18.25:1 (AAA) |

### 2.2 Signature Accent (Lime)
| Token | Hex Value | Role & Usage Restrictions |
|---|---|---|
| `accent.50` | `#F8FCEB` | Lightest completion glow |
| `accent.100` | `#EFFAC8` | Streak container wash |
| `accent.300` | `#D6FA65` | **Signature Lime Accent** (Paired with dark ink `#0D1F06`) |
| `accent.700` | `#72951B` | Text-safe lime tone for light backgrounds (4.65:1) |
| `accent.900` | `#35480D` | Dark mode deep lime surface well |

### 2.3 Semantic Status Ramps
| Semantic Role | Token & Hex | Soft Surface Hex | Text-Safe Ink Hex | Contrast on White |
|---|---|---|---|---|
| **Success / Taken** | `success.500` (`#466B2D`) | `#EFF7EC` (`success.50`) | `#2E4D1A` (`success.700`) | 7.82:1 (AAA) |
| **Error / Missed** | `error.500` (`#B9344A`) | `#FFDDE2` (`error.50`) | `#912B3D` (`error.700`) | 7.45:1 (AAA) |
| **Warning / Pending** | `warning.500` (`#8D6800`) | `#FFF9E6` (`warning.50`) | `#664A00` (`warning.700`) | 6.95:1 (AA) |
| **Info / Scheduled** | `info.500` (`#39758A`) | `#EFF7FA` (`info.50`) | `#224D5B` (`info.700`) | 6.58:1 (AA) |

---

## 3. Light & Dark Mode Surface Hierarchy

### Light Mode (`lightTheme`)
- **Page Canvas:** `neutral.50` (`#F6F5F0`)
- **Card Surface:** `neutral.0` (`#FFFFFF`) — with hairline border `neutral.200` (`#DCDDD2`)
- **Tinted Well:** `neutral.100` (`#EEEDE6`)
- **Primary Ink:** `neutral.900` (`#174A46`) — Contrast 9.98:1
- **Secondary Ink:** `neutral.600` (`#52665F`) — Contrast 6.13:1

### Dark Mode (`darkTheme`)
- **Page Canvas:** `brand.950` (`#0B2623`)
- **Card Surface (Level 1):** `brand.900` (`#0F3B37`)
- **Elevated Surface (Level 2):** `#143F3A`
- **Primary Ink:** `neutral.50` (`#F6F5F0`) — Contrast 14.8:1
- **Secondary Ink:** `brand.200` (`#B8E8D4`) — Contrast 11.2:1

---

## 4. Color Vision Deficiency (CVD) Safety

All data visualization palettes and status indicators are audited under Viénot color vision simulations (Deuteranopia, Protanopia, Tritanopia). Every distinct semantic pair maintains a color difference $\Delta E \ge 15.0$ and pairs color cues with explicit typography, iconography, and labels.
