/**
 * The shared online/offline submit orchestration: fixed call order, one
 * stable attempt root, and a distinct scoped idempotency key per endpoint.
 */
import {
  buildMedicationWizardSubmission,
  submitMedicationWizardSubmission,
  type MedicationWizardApi,
} from "./medicationWizardSubmit";
import {
  createInitialWizardDraft,
  type MedicationWizardDraft,
} from "../types/medicationWizard.types";

function draft(overrides: Partial<MedicationWizardDraft> = {}): MedicationWizardDraft {
  return {
    ...createInitialWizardDraft(),
    medication: {
      medicationId: "med-1",
      medicationName: "متفورمین",
      isCustom: false,
      doseQuantity: 1,
      unitLabel: "قرص",
    },
    recipient: { patientId: "patient-1", name: "مادر", isSelf: false },
    frequencyMode: "advanced",
    advancedKind: "cyclic",
    cyclic: { onDays: 21, offDays: 7 },
    startDate: "2026-09-01",
    times: ["09:00"],
    inventory: {
      enabled: true,
      currentQuantity: 30,
      lowStockThreshold: 5,
    },
    condition: { state: "PREFER_NOT_TO_SAY" },
    ...overrides,
  };
}

describe("medicationWizardSubmit", () => {
  it("builds a serializable submission without a patient-medication id in inventory", () => {
    const submission = buildMedicationWizardSubmission(draft())!;
    expect(submission.patientId).toBe("patient-1");
    expect(submission.schedule).toMatchObject({
      plan_type: "cyclic",
      cycle_on_days: 21,
      cycle_off_days: 7,
      time_of_day: ["09:00"],
    });
    expect(submission.inventory).toEqual({
      initial_count: 30,
      remaining_count: 30,
      refill_threshold: 5,
      refill_reminder_enabled: true,
    });
    // Safe to persist/replay verbatim.
    expect(JSON.parse(JSON.stringify(submission))).toEqual(submission);
  });

  it("runs patient-medication -> plan -> inventory with scoped keys", async () => {
    const calls: { name: string; key: string; payload: unknown }[] = [];
    const api: MedicationWizardApi = {
      createPatientMedication: jest.fn(async (_patientId, payload, key) => {
        calls.push({ name: "patient-medication", key, payload });
        return { patient_medication_id: "pm-1" };
      }),
      createMedicationPlan: jest.fn(async (_patientId, payload, key) => {
        calls.push({ name: "plan", key, payload });
        return {};
      }),
      createMedicationInventory: jest.fn(async (_patientId, payload, key) => {
        calls.push({ name: "inventory", key, payload });
        return {};
      }),
    };

    const submission = buildMedicationWizardSubmission(draft())!;
    const result = await submitMedicationWizardSubmission(
      api,
      submission,
      "attempt-1",
    );

    expect(result).toEqual({ patientMedicationId: "pm-1" });
    expect(calls.map((c) => c.name)).toEqual([
      "patient-medication",
      "plan",
      "inventory",
    ]);
    expect(calls.map((c) => c.key)).toEqual([
      "attempt-1-patient-medication",
      "attempt-1-plan",
      "attempt-1-inventory",
    ]);
    expect(calls[1]!.payload).toMatchObject({
      patient_medication_id: "pm-1",
      plan_type: "cyclic",
    });
    expect(calls[2]!.payload).toMatchObject({
      patient_medication_id: "pm-1",
      initial_count: 30,
    });
  });

  it("a replay with the same attempt key reuses exactly the same scoped keys", async () => {
    const keys: string[] = [];
    const api: MedicationWizardApi = {
      createPatientMedication: jest.fn(async (_p, _payload, key) => {
        keys.push(key);
        return { patient_medication_id: "pm-1" };
      }),
      createMedicationPlan: jest
        .fn()
        .mockRejectedValueOnce(new Error("response lost"))
        .mockImplementation(async (_p, _payload, key) => {
          keys.push(key);
          return {};
        }),
      createMedicationInventory: jest.fn(async () => ({})),
    };
    const submission = buildMedicationWizardSubmission(
      draft({
        inventory: {
          enabled: false,
          currentQuantity: 0,
          lowStockThreshold: 0,
        },
      }),
    )!;

    await expect(
      submitMedicationWizardSubmission(api, submission, "attempt-9"),
    ).rejects.toThrow("response lost");
    await submitMedicationWizardSubmission(api, submission, "attempt-9");

    expect(keys).toEqual([
      "attempt-9-patient-medication",
      "attempt-9-patient-medication",
      "attempt-9-plan",
    ]);
  });
});
