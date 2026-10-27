/**
 * Local-first synchronization: dependency order, stable identities,
 * partial-success recovery, permanent/transient classification, conflict
 * safety and pre-sync occurrence-action reconciliation.
 */
import {
  createInitialWizardDraft,
  type MedicationWizardDraft,
} from "../types/medicationWizard.types";
import {
  buildLocalMedicationReminderRecord,
  setLocalMedicationReminderStorageForTests,
  useLocalMedicationReminderStore,
  type LocalReminderStorage,
} from "./localMedicationReminderStore";
import {
  classifyLocalSyncFailure,
  syncLocalMedicationReminder,
  type LocalMedicationSyncApi,
} from "./localMedicationReminderSync";

function memoryStorage(): LocalReminderStorage {
  const map = new Map<string, string>();
  return {
    getItemAsync: async (key) => map.get(key) ?? null,
    setItemAsync: async (key, value) => {
      map.set(key, value);
    },
    deleteItemAsync: async (key) => {
      map.delete(key);
    },
  };
}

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
    recipient: { patientId: "patient-1", name: "من", isSelf: true },
    frequencyMode: "onceDaily",
    startDate: "2026-09-01",
    times: ["09:00"],
    inventory: { enabled: true, currentQuantity: 30, lowStockThreshold: 5 },
    condition: { state: "PREFER_NOT_TO_SAY" },
    ...overrides,
  };
}

async function seed() {
  const record = buildLocalMedicationReminderRecord({
    draft: draft(),
    ownerUserId: "user-1",
    subjectPatientId: "patient-1",
    timezone: "Asia/Tehran",
    ids: {
      localId: "11111111-1111-4111-8111-111111111111",
      patientMedicationClientId: "22222222-2222-4222-8222-222222222222",
      planClientId: "33333333-3333-4333-8333-333333333333",
    },
  });
  await useLocalMedicationReminderStore.getState().createRecord(record);
  return record;
}

function fakeApi(overrides: Partial<LocalMedicationSyncApi> = {}) {
  const api: LocalMedicationSyncApi = {
    createPatientMedication: jest.fn(async () => ({
      patient_medication_id: "pm-1",
      updated_at: "2026-09-01T00:00:00Z",
    })),
    createMedicationPlan: jest.fn(async () => ({
      plan_id: "plan-1",
      updated_at: "2026-09-01T00:00:00Z",
    })),
    createMedicationInventory: jest.fn(async () => ({ inventory_id: "inv-1" })),
    listMedicationPlans: jest.fn(async () => []),
    updatePatientMedication: jest.fn(async () => ({})),
    updateMedicationPlan: jest.fn(async () => ({
      plan_id: "plan-1",
      updated_at: "2026-09-02T00:00:00Z",
    })),
    deleteMedicationPlan: jest.fn(async () => ({ deleted: true })),
    getOccurrenceRange: jest.fn(async () => []),
    completeOccurrence: jest.fn(async () => ({})),
    skipOccurrence: jest.fn(async () => ({})),
    updateOccurrence: jest.fn(async () => ({})),
    ...overrides,
  };
  return api;
}

const current = () => useLocalMedicationReminderStore.getState().records[0];

beforeEach(() => {
  setLocalMedicationReminderStorageForTests(memoryStorage());
  useLocalMedicationReminderStore.getState().resetInMemoryForTests();
});

afterAll(() => setLocalMedicationReminderStorageForTests(null));

describe("syncLocalMedicationReminder", () => {
  it("creates PM -> plan -> inventory with stable client ids and maps server ids", async () => {
    const record = await seed();
    const api = fakeApi();

    const outcome = await syncLocalMedicationReminder(record.localId, api);

    expect(outcome?.state).toBe("synced");
    expect(api.createPatientMedication).toHaveBeenCalledWith(
      "patient-1",
      expect.objectContaining({
        client_id: "22222222-2222-4222-8222-222222222222",
        medication_id: "med-1",
      }),
      expect.stringContaining("-patient-medication"),
    );
    expect(api.createMedicationPlan).toHaveBeenCalledWith(
      "patient-1",
      expect.objectContaining({
        client_id: "33333333-3333-4333-8333-333333333333",
        patient_medication_id: "pm-1",
      }),
      expect.stringContaining("-plan"),
    );
    expect(api.createMedicationInventory).toHaveBeenCalledTimes(1);
    expect(current().server).toEqual({
      patientMedicationId: "pm-1",
      planId: "plan-1",
      inventoryId: "inv-1",
    });
    expect(current().syncedRevision).toBe(1);
  });

  it("partial success persists the PM mapping and a retry never recreates it", async () => {
    const record = await seed();
    const api = fakeApi({
      createMedicationPlan: jest
        .fn()
        .mockRejectedValueOnce(new Error("response lost"))
        .mockResolvedValue({ plan_id: "plan-1", updated_at: "2026-09-01T00:00:00Z" }),
    });

    const first = await syncLocalMedicationReminder(record.localId, api);
    expect(first?.state).toBe("retryable_failure");
    expect(current().server.patientMedicationId).toBe("pm-1");
    expect(current().server.planId).toBeUndefined();

    const second = await syncLocalMedicationReminder(record.localId, api, {
      force: true,
    });
    expect(second?.state).toBe("synced");
    expect(api.createPatientMedication).toHaveBeenCalledTimes(1);
    expect(api.createMedicationPlan).toHaveBeenCalledTimes(2);
  });

  it("validation failures are permanent and keep the local record inspectable", async () => {
    const record = await seed();
    const api = fakeApi({
      createPatientMedication: jest.fn(async () => {
        throw { status: 400, code: "VALIDATION_ERROR" };
      }),
    });
    const outcome = await syncLocalMedicationReminder(record.localId, api);
    expect(outcome?.state).toBe("permanent_failure");
    expect(current().activeState).toBe("active");
    expect(current().lastSyncError?.kind).toBe("validation");
  });

  it("refuses to overwrite a server schedule changed on another device", async () => {
    const record = await seed();
    const api = fakeApi();
    await syncLocalMedicationReminder(record.localId, api);

    // Local edit (revision 2)…
    await useLocalMedicationReminderStore
      .getState()
      .applyEditedDraft(record.localId, draft({ times: ["08:00"] }));
    // …but the server plan also changed since our last sync.
    (api.listMedicationPlans as jest.Mock).mockResolvedValue([
      {
        plan_id: "plan-1",
        client_id: "33333333-3333-4333-8333-333333333333",
        patient_medication_id: "pm-1",
        plan_type: "once_daily",
        start_date: "2026-09-01",
        time_of_day: ["07:00"],
        quantity_per_dose: "2 قرص",
        updated_at: "2026-09-05T00:00:00Z",
      },
    ]);

    const outcome = await syncLocalMedicationReminder(record.localId, api, {
      force: true,
    });
    expect(outcome?.state).toBe("conflict");
    expect(api.updateMedicationPlan).not.toHaveBeenCalled();
    // The local schedule was not silently replaced either.
    expect(current().submission.schedule.time_of_day).toEqual(["08:00"]);
  });

  it("cancelling a synced reminder deletes the server plan", async () => {
    const record = await seed();
    const api = fakeApi();
    await syncLocalMedicationReminder(record.localId, api);
    await useLocalMedicationReminderStore.getState().cancelRecord(record.localId);

    const outcome = await syncLocalMedicationReminder(record.localId, api, {
      force: true,
    });
    expect(api.deleteMedicationPlan).toHaveBeenCalledWith(
      "patient-1",
      "plan-1",
      expect.stringContaining("-cancel-r"),
    );
    expect(outcome?.state).toBe("synced");
    expect(current().activeState).toBe("cancelled");
  });

  it("reconciles a pre-sync completed dose to its server occurrence", async () => {
    const record = await seed();
    // 09:00 Asia/Tehran on 2026-09-01 = 05:30 UTC.
    await useLocalMedicationReminderStore
      .getState()
      .setOccurrenceAction(record.localId, "2026-09-01T05:30:00.000Z", {
        status: "completed",
        actionedAt: "2026-09-01T05:35:00.000Z",
        syncState: "pending",
      });
    const api = fakeApi({
      getOccurrenceRange: jest.fn(async () => [
        {
          occurrence_id: "occ-1",
          reminder_id: "rem-1",
          patient_id: "patient-1",
          due_at: "2026-09-01T05:30:00.000Z",
          status: "DUE" as const,
          reminder: { entity_type: "medication_plan", entity_id: "plan-1" },
        },
      ]),
    });

    await syncLocalMedicationReminder(record.localId, api);

    expect(api.completeOccurrence).toHaveBeenCalledWith(
      "occ-1",
      undefined,
      expect.stringContaining("-occurrence-"),
    );
    expect(
      current().occurrenceActions["2026-09-01T05:30:00.000Z"].syncState,
    ).toBe("synced");
  });

  it("an unmatched pre-sync dose keeps the record pending instead of claiming full sync", async () => {
    const record = await seed();
    await useLocalMedicationReminderStore
      .getState()
      .setOccurrenceAction(record.localId, "2026-09-01T05:30:00.000Z", {
        status: "completed",
        actionedAt: "2026-09-01T05:35:00.000Z",
        syncState: "pending",
      });
    const api = fakeApi({ getOccurrenceRange: jest.fn(async () => []) });

    const outcome = await syncLocalMedicationReminder(record.localId, api);

    expect(current().server.planId).toBe("plan-1");
    expect(
      current().occurrenceActions["2026-09-01T05:30:00.000Z"].syncState,
    ).toBe("unmatched");
    expect(outcome?.state).toBe("pending");
    expect(current().syncState).toBe("pending");
  });

  it("classification keeps permanent, transient and conflict apart", () => {
    expect(classifyLocalSyncFailure({ status: 400 }, 1).state).toBe(
      "permanent_failure",
    );
    expect(classifyLocalSyncFailure({ status: 503 }, 1).state).toBe(
      "retryable_failure",
    );
    expect(classifyLocalSyncFailure({ status: 409 }, 1).state).toBe("conflict");
    expect(classifyLocalSyncFailure(new Error("offline"), 3).retryAfterMs).toBe(
      120_000,
    );
  });
});
