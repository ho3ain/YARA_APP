export interface NewPatientRecipient {
  id?: string;
  name: string;
  relationship: string;
}

export interface NewPatientDetails {
  full_name: string;
  national_id?: string;
  guardian_relationship: string;
  legal_representation_acknowledged: boolean;
  /** Opaque UI correlation only; never an identity or authorization grant. */
  client_recipient_ref?: string;
}

/**
 * Build new-patient details only after an explicit legal-representation
 * acknowledgement. There is deliberately no default-true fallback.
 */
export function buildNewPatientDetails(
  recipient: NewPatientRecipient,
  acknowledged: boolean,
): NewPatientDetails {
  if (!acknowledged) {
    throw new Error("LEGAL_REPRESENTATION_AFFIRMATION_REQUIRED");
  }
  const fullName = recipient.name.trim();
  const guardianRelationship = recipient.relationship.trim();
  if (!fullName || !guardianRelationship) {
    throw new Error("NEW_PATIENT_DETAILS_REQUIRED");
  }
  return {
    full_name: fullName,
    guardian_relationship: guardianRelationship,
    legal_representation_acknowledged: acknowledged,
    ...(recipient.id?.trim()
      ? { client_recipient_ref: recipient.id.trim() }
      : {}),
  };
}
