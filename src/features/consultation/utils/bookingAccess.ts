const BOOKING_PERMISSIONS = new Set([
  "BOOK_APPOINTMENTS",
  "BOOK_APPOINTMENT",
  "CAN_BOOK_APPOINTMENTS",
  "APPOINTMENT_BOOKING",
]);

function permissionValues(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.flatMap((value) => permissionValues(value));
  }
  if (typeof raw === "string") {
    const text = raw.trim();
    if (!text) return [];
    try {
      const parsed = JSON.parse(text) as unknown;
      if (parsed !== raw) return permissionValues(parsed);
    } catch {
      // The backend's simple-array representation is comma-separated.
    }
    return text.split(",");
  }
  if (raw && typeof raw === "object") {
    const record = raw as Record<string, unknown>;
    if ("permissions" in record) {
      return [
        ...permissionValues(record.permissions),
        ...Object.entries(record)
          .filter(([key, enabled]) => key !== "permissions" && enabled === true)
          .map(([key]) => key),
      ];
    }
    return Object.entries(record)
      .filter(([, enabled]) => enabled === true)
      .map(([key]) => key);
  }
  return [];
}

/**
 * The UI must not advertise a booking action that the server will reject.
 * General care/profile management permissions do not imply appointment booking.
 */
export function canBookForCompanion(connection: unknown): boolean {
  if (!connection || typeof connection !== "object") return false;
  const candidate = connection as Record<string, unknown>;
  if (
    candidate.status &&
    String(candidate.status).trim().toLowerCase() !== "active"
  ) {
    return false;
  }
  if (
    candidate.can_book === false ||
    candidate.can_book_appointments === false ||
    candidate.book_appointments === false ||
    candidate.book_appointment === false ||
    candidate.allow_booking === false
  ) {
    return false;
  }
  return permissionValues(candidate.permissions).some((permission) =>
    BOOKING_PERMISSIONS.has(permission.trim().toUpperCase()),
  );
}

/**
 * Return only the canonical auth user id projected by the connections API.
 * target_person_id is a patients.patient_id for caregiver/doctor connections,
 * so using it as patient_user_id would mix two different identifier spaces.
 */
export function connectionPatientUserId(connection: unknown): string | null {
  if (!connection || typeof connection !== "object") return null;
  const value = (connection as Record<string, unknown>).target_user_id;
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

type BookingIdentityShape = {
  subject_mode?: unknown;
  patient_user_id?: unknown;
  care_circle_connection_id?: unknown;
  new_patient_details?: unknown;
};

/** Whether the authenticated account is the exact patient subject of a booking. */
export function isSelfBookingSubject(
  booking: BookingIdentityShape,
  actorUserId?: string | null,
): boolean {
  if (!actorUserId || booking.subject_mode === "new") return false;
  return (
    typeof booking.patient_user_id === "string" &&
    booking.patient_user_id === actorUserId
  );
}

/**
 * Find the party-only connection associated with a server booking subject.
 * An explicit connection id is authoritative; subject matching is only a
 * compatibility fallback for older circle rows without that column.
 */
export function connectionForBooking(
  connections: unknown[],
  booking: BookingIdentityShape,
): Record<string, any> | undefined {
  if (
    booking.subject_mode &&
    booking.subject_mode !== "circle"
  ) {
    return undefined;
  }
  const connectionId =
    typeof booking.care_circle_connection_id === "string" &&
    booking.care_circle_connection_id.trim()
      ? booking.care_circle_connection_id.trim()
      : null;
  if (connectionId) {
    return connections.find((candidate) => {
      if (!candidate || typeof candidate !== "object") return false;
      return (candidate as Record<string, unknown>).id === connectionId;
    }) as Record<string, any> | undefined;
  }
  if (typeof booking.patient_user_id !== "string") return undefined;
  return connections.find(
    (candidate) =>
      connectionPatientUserId(candidate) === booking.patient_user_id,
  ) as Record<string, any> | undefined;
}

/** Opaque correlation ref for a local-only recipient; never an auth identity. */
export function localRecipientRefForBooking(
  booking: BookingIdentityShape,
): string | null {
  if (booking.subject_mode !== "new") return null;
  let details = booking.new_patient_details;
  if (typeof details === "string") {
    try {
      details = JSON.parse(details) as unknown;
    } catch {
      return null;
    }
  }
  if (!details || typeof details !== "object") return null;
  const ref = (details as Record<string, unknown>).client_recipient_ref;
  return typeof ref === "string" && ref.trim() ? ref.trim() : null;
}

export function isLocalBookingRecipient(
  booking: BookingIdentityShape,
  recipientId: string,
): boolean {
  return Boolean(
    recipientId && localRecipientRefForBooking(booking) === recipientId,
  );
}
