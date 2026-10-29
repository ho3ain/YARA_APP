# YARA Font Assets (P0)

Registered at bootstrap (`src/app/bootstrap/fonts.ts`) per weight:

| Family (registered name) | File | Weight |
|---|---|---|
| Vazirmatn | Vazirmatn-Regular.ttf | 400 |
| Vazirmatn-Medium | Vazirmatn-Medium.ttf | 500 |
| Vazirmatn-SemiBold | Vazirmatn-SemiBold.ttf | 600 |
| Vazirmatn-Bold | Vazirmatn-Bold.ttf | 700 |
| Inter | Inter-Regular.otf | 400 |
| Inter-Medium | Inter-Medium.otf | 500 |
| Inter-SemiBold | Inter-SemiBold.otf | 600 |
| Inter-Bold | Inter-Bold.otf | 700 |

- **Vazirmatn** — Persian/Latin UI font by Saber Rastikerdar — https://github.com/rastikerdar/vazirmatn — SIL Open Font License 1.1 (v33.0.3, static TTFs from the `vazirmatn` npm package; license text in `Vazirmatn-OFL.txt`). Persian UI family for the app.
- **Inter** — Latin font by Rasmus Andersson — https://rsms.me/inter/ — SIL Open Font License 1.1 (v4.1, static OTFs; license text in `Inter-LICENSE.txt`).

Only 400/500/600/700 are exposed to the UI (P0 §18). Weight→family resolution:
`src/constants/fonts.ts` → `resolveFontFamily()`. Load failure ⇒ system-font fallback.
