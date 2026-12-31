import {
  canBookForCompanion,
  connectionForBooking,
  connectionPatientUserId,
  isLocalBookingRecipient,
  isSelfBookingSubject,
  localRecipientRefForBooking,
} from "./bookingAccess";
import { buildNewPatientDetails } from "./bookingHoldPayload";

describe("booking access and canonical recipient identity", () => {
  it.each([
    ["BOOK_APPOINTMENTS"],
    ["book_appointments"],
    "BOOK_APPOINTMENTS,view_profile",
    { book_appointments: true },
  ])("accepts only an explicit booking grant: %p", (permissions) => {
    expect(
      canBookForCompanion({ status: "active", permissions }),
    ).toBe(true);
  });

  it.each([
    [],
    ["VIEW_PROFILE"],
    ["MANAGE_CARE_TASKS"],
    ["EDIT_PROFILE"],
    "view_profile,manage_care_tasks",
  ])("does not infer booking access from %p", (permissions) => {
    expect(canBookForCompanion({ status: "active", permissions })).toBe(false);
  });

  it("rejects inactive connections and explicit booking denial", () => {
    expect(
      canBookForCompanion({
        status: "revoked",
        permissions: ["BOOK_APPOINTMENTS"],
      }),
    ).toBe(false);
    expect(
      canBookForCompanion({
        status: "active",
        can_book_appointments: false,
        permissions: ["BOOK_APPOINTMENTS"],
      }),
    ).toBe(false);
    expect(
      canBookForCompanion({
        status: "active",
        book_appointments: false,
        permissions: ["BOOK_APPOINTMENTS"],
      }),
    ).toBe(false);
  });

  it("uses target_user_id and never mistakes target_person_id for an auth user", () => {
    const connection = {
      id: "connection-1",
      target_person_id: "patient-profile-id",
      target_user_id: "patient-auth-user-id",
    };
    expect(connectionPatientUserId(connection)).toBe("patient-auth-user-id");
    expect(
      connectionPatientUserId({ target_person_id: "patient-profile-id" }),
    ).toBeNull();
  });

  it("matches booking connections by connection id or canonical subject", () => {
    const connections = [
      {
        id: "connection-1",
        target_person_id: "patient-profile-id",
        target_user_id: "patient-auth-user-id",
      },
    ];
    expect(
      connectionForBooking(connections, {
        care_circle_connection_id: "connection-1",
        patient_user_id: "patient-auth-user-id",
      }),
    ).toBe(connections[0]);
    expect(
      connectionForBooking(connections, {
        patient_user_id: "patient-profile-id",
      }),
    ).toBeUndefined();
    expect(
      connectionForBooking(connections, {
        subject_mode: "circle",
        care_circle_connection_id: "missing-connection",
        patient_user_id: "patient-auth-user-id",
      }),
    ).toBeUndefined();
    expect(
      connectionForBooking(connections, {
        subject_mode: "self",
        patient_user_id: "patient-auth-user-id",
      }),
    ).toBeUndefined();
  });

  it("distinguishes self, circle-subject, and local new-patient bookings", () => {
    expect(
      isSelfBookingSubject(
        { subject_mode: "self", patient_user_id: "actor-user" },
        "actor-user",
      ),
    ).toBe(true);
    expect(
      isSelfBookingSubject({ subject_mode: "self" }, "actor-user"),
    ).toBe(false);
    expect(
      isSelfBookingSubject(
        { subject_mode: "self", patient_user_id: "other-user" },
        "actor-user",
      ),
    ).toBe(false);
    expect(
      isSelfBookingSubject(
        { subject_mode: "circle", patient_user_id: "subject-user" },
        "subject-user",
      ),
    ).toBe(true);
    expect(
      isSelfBookingSubject(
        { subject_mode: "circle", patient_user_id: "subject-user" },
        "booker-user",
      ),
    ).toBe(false);
    expect(
      isSelfBookingSubject(
        { subject_mode: "new", patient_user_id: "guardian-user" },
        "guardian-user",
      ),
    ).toBe(false);
  });

  it("correlates local-only bookings by new_patient_details, never patient_user_id", () => {
    const booking = {
      subject_mode: "new",
      patient_user_id: "guardian-auth-user-id",
      new_patient_details: { client_recipient_ref: "care-recipient-1" },
    };
    expect(localRecipientRefForBooking(booking)).toBe("care-recipient-1");
    expect(isLocalBookingRecipient(booking, "care-recipient-1")).toBe(true);
    expect(isLocalBookingRecipient(booking, "guardian-auth-user-id")).toBe(false);
    expect(
      isLocalBookingRecipient(
        { ...booking, subject_mode: "circle" },
        "care-recipient-1",
      ),
    ).toBe(false);
    expect(
      localRecipientRefForBooking({
        subject_mode: "new",
        new_patient_details: "not-json",
      }),
    ).toBeNull();
  });

  it("persists only an opaque local recipient correlation ref", () => {
    expect(
      buildNewPatientDetails(
        { id: " care-recipient-1 ", name: " مادر ", relationship: " والد " },
        true,
      ),
    ).toEqual({
      full_name: "مادر",
      guardian_relationship: "والد",
      legal_representation_acknowledged: true,
      client_recipient_ref: "care-recipient-1",
    });
  });
});
