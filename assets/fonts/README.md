# YARA Font Assets (P0)

Registered at bootstrap (`src/app/bootstrap/fonts.ts`) per weight:

| Family (registered name) | File | Weight |
|---|---|---|
| Estedad | Estedad-Regular.ttf | 400 |
| Estedad-Medium | Estedad-Medium.ttf | 500 |
| Estedad-SemiBold | Estedad-SemiBold.ttf | 600 |
| Estedad-Bold | Estedad-Bold.ttf | 700 |
| Inter | Inter-Regular.otf | 400 |
| Inter-Medium | Inter-Medium.otf | 500 |
| Inter-SemiBold | Inter-SemiBold.otf | 600 |
| Inter-Bold | Inter-Bold.otf | 700 |

- **Estedad** — Persian/Latin UI font by Amin Abedi — https://github.com/aminabedi68/Estedad — SIL Open Font License 1.1 (v8.5, static TTFs).
- **Inter** — Latin font by Rasmus Andersson — https://rsms.me/inter/ — SIL Open Font License 1.1 (v4.1, static OTFs; license text in `Inter-LICENSE.txt`).

Only 400/500/600/700 are exposed to the UI (P0 §18). Weight→family resolution:
`src/constants/fonts.ts` → `resolveFontFamily()`. Load failure ⇒ system-font fallback.
