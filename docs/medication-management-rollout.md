# Medication management rollout

This change is a **partial release**. Medication appearance, intake advice and
inventory management use the existing local-first medication record and sync
with the server. The backend must be deployed first and the migration
`AddMedicationAppearance1799000000000` and the additive
`ExpandMedicationAppearanceChoices1799100000000` must be applied before
publishing the new app. The second migration preserves the original tokens;
rollback is deliberately blocked while any of the new choices is in use, so an
operator must explicitly migrate those choices rather than losing them. Run the
project's usual migration and deployment checks; deploying the app alone does
not apply a database migration.

## Recipient changes

A medication whose server synchronization has started **cannot currently be
transferred**. The recipient control remains disabled for those records; do not
remove that guard or change `patient_id` directly. A never-synchronized local
record can change recipient only after the backend confirms edit access and a
matching effective schedule timezone for both people.

Completing server transfer requires an atomic, retry-safe move of the medication
and its related reminder occurrences and refill ownership, authorization for
both people, conflict/audit handling, and coordination with concurrent writers
and notification dispatch. Already delivered communications cannot be recalled.

## Existing server records

Management on another device can adopt a server medication only when exactly
one supported plan can be faithfully reconstructed. A missing, ambiguous or
unsupported plan is reported and is not rewritten automatically.

## Verification limits

Automated app tests, type checking, UI lint, Android export, backend tests,
PostgreSQL appearance migration and concurrent versioned-update checks were
run. These do not substitute for a real-device accessibility/notification
check or a deployed cross-device test. Notification permission is not requested
by the medication save flow.
