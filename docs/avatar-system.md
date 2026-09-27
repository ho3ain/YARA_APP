# YARA Avatar System (P6)

The canonical avatar system: one domain model, one rendering component, one
picker — over the avatar model the backend has persisted since the
care-recipient feature shipped (`avatar_color` + `avatar_icon`, nullable).

## Engine decision (§0/§4/§5/§71)

**Rejected: DiceBear / external generators.** The backend already persists an
avatar model (`user_profiles.patients.avatar_color` / `avatar_icon`), three
surfaces already render it, and care recipients are created with it. A
generator engine would have required a second persisted representation (style
+ seed), a new dependency, an SVG rendering stack per surface and a
migration — a parallel avatar system. YARA's native model is deterministic,
offline, privacy-clean (nothing leaves the app) and zero-dependency. This
document is the license decision record: no third-party avatar assets ship
with the app.

## Domain (`src/lib/avatar/`)

| Module | Role |
|---|---|
| `avatar.types` | `AvatarValue {color, icon}` (both nullable), the 12-icon allowlist (`AVATAR_ICON_NAMES`) + Persian labels |
| `avatar.constants` | curated color ids/labels + `avatarColorOptions(theme)` — tokens → hex, never raw values in features |
| `avatarValidation` | `#RRGGBB` format gate, icon allowlist gate, `normalizeAvatarValue` (untrusted → safe, malformed → null) |
| `avatar.presets` | `avatarForSeed` (FNV-1a → deterministic pick), `nextAvatarSeed` (shuffle) |

## Component (`src/components/avatar/`)

- **`Avatar`** — the only avatar renderer. Photo → icon → initials fallback
  ladder; sizes `xs24/sm32/md40/lg64/xl104`; decorative by default, `label`
  makes it announce, `onPress` makes it a 44-target button; `selected` ring
  (+ `accessibilityState.selected`) for picker cells. Malformed server values
  degrade to the safe fallback by construction.
- **`AvatarPickerSheet`** — the only picker. Canonical `Sheet`; local draft
  (cancel never persists); curated color row + icon grid; «تصویر دیگری»
  shuffles a deterministic preview; «تأیید» hands the value to the caller
  (`confirming` mirrors mutation pending; duplicate submits blocked by the P1
  Button contract). Selection = ring + label + `accessibilityState`, never
  color alone.

## Consumers (consolidated)

- `ProgressAvatar` (hub/progress) — person record → `AvatarValue` mapping.
- `CareRecipientAvatar` (treatment) — thin wrapper: canonical `Avatar` + edit
  badge (its prop shape preserved).
- `AddCareRecipientScreen` — uses `AvatarPickerSheet` (creation draft commits
  with the form, per §20).
- Profile hub — «تغییر آواتار» (patient role only) → picker →
  `useUpdatePatientAvatar` → `setSelfPatient` + query invalidation +
  `celebrate("profileUpdated")` + toast.

## Persistence & cache (§21/§22)

Server-first (the repo convention, no optimistic write): PATCH
`/patient/profile/me` with `avatar_color`/`avatar_icon`; on success
`patientProfileKeys.all` + `progressKeys.persons()` invalidate and the
account store syncs — no surface can show a stale avatar. Offline = honest
error toast via the central error mapper; the sheet stays open for retry.

## Backend contract

- Entity: `Patient.avatar_color varchar(7) | null`, `avatar_icon varchar(100)
  | null` — **no migration** (nullable columns, `null` = default state §39).
- `UpdatePatientProfileDto` (P6 §9): `avatar_color` validated by anchored
  `^#[0-9A-Fa-f]{6}$`; `avatar_icon` validated by `@IsIn(ALLOWED_AVATAR_ICONS)`
  (`dto/avatar-preset.constants.ts`, mirrors the client list); `null` clears.
  Allowlist spec: `update-patient-profile.dto.spec.ts`.

### Caregiver avatar (B8, full-stack)

- Entity: `Caregiver.avatar_color varchar(7) | null`, `avatar_icon
  varchar(100) | null` — migration `1797200000000-CaregiverAvatarColumns`,
  backward-compatible (nullable adds only; existing rows read as default).
- `UpdateCaregiverProfileDto` reuses the SAME preset constants
  (`dto/avatar-preset.constants.ts`) and the same anchored validators as the
  patient — one allowlist contract, no parallel system.
- Service whitelist (`caregivers.service.ts`): `{first_name, last_name,
  relationship_to_patient, profile_picture_url, avatar_color, avatar_icon}` —
  the avatar fields ride the existing caregiver PATCH.
- **Object-level authorization:** the caregiver row is pre-scoped by the
  caller's `user_id` before any write — a caregiver can only ever mutate
  their own record.
- FE: `useUpdateCaregiverAvatar` (server-first, invalidates
  `["account","caregiver-profile","me"]`); `ProfileHomeScreen` routes the
  confirm by `identity.editTarget` and never touches the patient's
  `setSelfPatient` on the caregiver path.

## Privacy

The avatar is two short strings rendered on-device from the existing icon
font. No third-party service, no network render, no name/health data ever
leaves the app for avatar purposes (§6).

## Accessibility / theming

RTL-safe (logical properties; the app hand-mirrors), token-driven so the
senior preset and dark theme apply automatically; reduced motion is inherited
from the Sheet/Button motion primitives — the picker introduces no motion of
its own beyond state changes.

## Known limits

- Caregiver-role profiles have no avatar columns in the schema — the hub
  hides the affordance for them (honest scoping, no fake control).
- `profile_picture_url` remains the legacy photo layer; the picker does not
  upload photos (no upload infrastructure exists to reuse).
