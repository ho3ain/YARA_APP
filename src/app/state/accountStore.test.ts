import type { PatientProfile } from "@/src/features/account/types/account.types";

import { SalamatError } from "@/src/lib/api/errors";

import {
  markSelfPatientAbsentFromError,
  selectHasServerPatientContext,
  useAccountStore,
} from "./accountStore";

function patient(): PatientProfile {
  return {
    patient_id: "patient-1",
    user_id: "user-1",
    first_name: "سارا",
    last_name: "محمدی",
    is_self: true,
    profile_picture_url: null,
  } as unknown as PatientProfile;
}

describe("accountStore patient context", () => {
  beforeEach(() => {
    useAccountStore.getState().clearAccount();
  });

  it("starts unknown and permissive while session hydration is unresolved", () => {
    const state = useAccountStore.getState();

    expect(state.selfPatientStatus).toBe("unknown");
    expect(selectHasServerPatientContext(state)).toBe(true);
  });

  it("marks a loaded self patient as present", () => {
    useAccountStore.getState().setSelfPatient(patient());

    const state = useAccountStore.getState();
    expect(state.selfPatientStatus).toBe("present");
    expect(selectHasServerPatientContext(state)).toBe(true);
  });

  it("suppresses implicit-self queries only after absence is known", () => {
    useAccountStore.getState().setSelfPatientStatus("absent");

    expect(selectHasServerPatientContext(useAccountStore.getState())).toBe(false);
  });

  it("an explicitly selected subject remains a valid context even without a self profile", () => {
    const store = useAccountStore.getState();
    store.setSelfPatientStatus("absent");
    store.setActivePerson({
      id: "patient-2",
      type: "caregiver-managed",
      displayName: "گیرندهٔ مراقبت",
      avatarUrl: undefined,
      relationship: "caregiver",
      permissions: [],
    });

    expect(selectHasServerPatientContext(useAccountStore.getState())).toBe(true);
  });

  it("learns absent only from an implicit PATIENT_PROFILE_REQUIRED verdict", () => {
    const profileRequired = new SalamatError(
      "PATIENT_PROFILE_REQUIRED",
      "Self patient profile not found",
      404,
    );

    expect(markSelfPatientAbsentFromError(profileRequired, "patient-2")).toBe(
      false,
    );
    expect(useAccountStore.getState().selfPatientStatus).toBe("unknown");

    expect(
      markSelfPatientAbsentFromError(
        new SalamatError("NOT_FOUND", "Patient not found", 404),
      ),
    ).toBe(false);
    expect(useAccountStore.getState().selfPatientStatus).toBe("unknown");

    expect(markSelfPatientAbsentFromError(profileRequired)).toBe(true);
    expect(useAccountStore.getState().selfPatientStatus).toBe("absent");
  });

  it("clears a stale self mirror when implicit resolution proves it absent", () => {
    const store = useAccountStore.getState();
    store.setSelfPatient(patient());

    expect(
      markSelfPatientAbsentFromError(
        new SalamatError(
          "PATIENT_PROFILE_REQUIRED",
          "Self patient profile not found",
          404,
        ),
      ),
    ).toBe(true);

    const state = useAccountStore.getState();
    expect(state.selfPatient).toBeNull();
    expect(state.selfPatientStatus).toBe("absent");
  });

  it("clearing the account returns the next session to unknown, not absent", () => {
    const store = useAccountStore.getState();
    store.setSelfPatient(patient());
    store.clearAccount();

    expect(useAccountStore.getState().selfPatientStatus).toBe("unknown");
  });
});
