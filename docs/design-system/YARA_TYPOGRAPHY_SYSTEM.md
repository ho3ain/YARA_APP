# YARA — Typography System & Persian RTL Engineering Specification
## Typeface Architecture, Proportional Line Heights, Dynamic Type Scaling, and RTL Typographic Rules

**Version:** 3.0.0-PROD  
**Author:** Principal Product Designer & Design Systems Architect  

---

## 1. Typeface Selection & Font Assets

### 1.1 Multi-Script Typographic Strategy
1. **Persian & Arabic Script (Primary):**
   - **Typeface:** `Vazirmatn` (OFL 1.1) in `YARA_APP`; `Estedad` (OFL 1.1) in `YARA_PANEL`.
   - **Characteristics:** Open counters, legible baseline, distinct diacritics, and exceptional clarity at small sizes ($11\text{--}14\,\text{px}$).
   - **Bundled Fonts:** `Vazirmatn-Regular.ttf`, `Vazirmatn-Medium.ttf`, `Vazirmatn-SemiBold.ttf`, `Vazirmatn-Bold.ttf`.
2. **Latin Script & Technical Codes (Secondary):**
   - **Typeface:** `Inter` (OFL 1.1).
   - **Usage:** Technical IDs, ISO date strings, email addresses, medical dosage codes.
3. **Fallback:** `System` (Native San Francisco on iOS, Roboto on Android).

---

## 2. Type Scale & Metric Specifications

| Semantic Role | Variant Key | Font Size | Line Height | Weight | Usage |
|---|---|---|---|---|---|
| **Display LG** | `displayLg` | $40\,\text{px}$ | $52\,\text{px}$ | 600 (SemiBold) | Splash hero titles, major milestones |
| **Display MD** | `displayMd` | $32\,\text{px}$ | $42\,\text{px}$ | 600 (SemiBold) | Primary screen headlines |
| **Heading XL (H1)** | `headingXl` | $28\,\text{px}$ | $38\,\text{px}$ | 600 (SemiBold) | Modal titles, top-level screen headers |
| **Heading LG (H2)** | `headingLg` | $24\,\text{px}$ | $34\,\text{px}$ | 600 (SemiBold) | Section headers, card titles |
| **Heading MD (H3)** | `headingMd` | $20\,\text{px}$ | $30\,\text{px}$ | 600 (SemiBold) | Module titles, subheadings |
| **Heading SM (H4)** | `headingSm` | $18\,\text{px}$ | $28\,\text{px}$ | 600 (SemiBold) | Group titles, emphasized callouts |
| **Body LG** | `bodyLg` | $18\,\text{px}$ | $28\,\text{px}$ | 400 (Regular) | Intro paragraphs, article lead text |
| **Body MD** | `bodyMd` | $16\,\text{px}$ | $26\,\text{px}$ | 400 (Regular) | Standard body text, form inputs |
| **Body SM** | `bodySm` | $14\,\text{px}$ | $22\,\text{px}$ | 400 (Regular) | Secondary descriptions, list item notes |
| **Label LG** | `labelLg` | $14\,\text{px}$ | $22\,\text{px}$ | 500 (Medium) | Primary button labels, input labels |
| **Label MD** | `labelMd` | $13\,\text{px}$ | $20\,\text{px}$ | 500 (Medium) | Chip labels, tab titles |
| **Label SM** | `labelSm` | $12\,\text{px}$ | $18\,\text{px}$ | 500 (Medium) | Profile group headers, badge text |
| **Caption MD** | `captionMd` | $12\,\text{px}$ | $18\,\text{px}$ | 400 (Regular) | Timestamps, helper text |
| **Caption SM** | `captionSm` | $11\,\text{px}$ | $16\,\text{px}$ | 400 (Regular) | Legal disclaimers, micro metadata |
| **Metric XL** | `metricXl` | $32\,\text{px}$ | $42\,\text{px}$ | 600 (SemiBold) | Adherence percentages, blood pressure |
| **Metric LG** | `metricLg` | $28\,\text{px}$ | $38\,\text{px}$ | 600 (SemiBold) | Heart rate, glucose numbers |
| **Metric MD** | `metricMd` | $22\,\text{px}$ | $32\,\text{px}$ | 600 (SemiBold) | Step counts, daily dosage counts |

---

## 3. Persian & RTL Typographic Rules

1. **Zero Letter-Spacing:**
   - In Persian script, letters connect cursively within words. Applying positive `letterSpacing` breaks character ligatures and distorts the glyph stems.
   - Enforced rule: `letterSpacing: 0` across all variants.
2. **Tabular Numerals for Medical Data:**
   - Health metrics and countdown timers use `numeric="tabular"` (`fontVariant: ["tabular-nums"]`) to prevent horizontal jitter during real-time value updates.
3. **Dynamic Type & Line-Height Scaling:**
   - When a user increases their device OS text scale (Accessibility settings), `AppText.tsx` scales both `fontSize` and `lineHeight` proportionally with `fontScale`, preventing vertical text clipping.
4. **Punctuation & Direction:**
   - Persian commas (`،`), question marks (`؟`), and percent signs (`٪`) are correctly mapped. Numbers with units render with appropriate non-breaking spaces.
