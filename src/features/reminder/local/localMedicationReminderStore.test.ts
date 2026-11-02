/**
 * Durable local-first record lifecycle: persistence-before-claims, restart
 * survival, account isolation, edit/cancel revisions and local occurrence
 * actions — all against an in-memory stand-in for SecureStore.
 */
import {
  createInitialWizardDraft,
  type MedicationWizardDraft,
} from "../types/medicationWizard.types";
import { applyLocalInventorySettings, getLocalMedicationManagement, setupLocalInventory } from "./localMedicationManagement";
import {
  buildLocalMedicationReminderRecord,
  selectLocalMedicationReminders,
  setLocalMedicationReminderStorageForTests,
  useLocalMedicationReminderStore,
  type LocalReminderStorage,
} from "./localMedicationReminderStore";

function memoryStorage(): LocalReminderStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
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
    recipient: { name: "من", isSelf: true },
    frequencyMode: "twiceDaily",
    startDate: "2026-09-01",
    times: ["09:00", "21:00"],
    condition: { state: "PREFER_NOT_TO_SAY" },
    ...overrides,
  };
}

function buildRecord(ownerUserId = "user-1") {
  return buildLocalMedicationReminderRecord({
    draft: draft(),
    ownerUserId,
    subjectPatientId: "patient-1",
    timezone: "Asia/Tehran",
    now: new Date("2026-08-31T10:00:00Z"),
    ids: {
      localId: "11111111-1111-4111-8111-111111111111",
      patientMedicationClientId: "22222222-2222-4222-8222-222222222222",
      planClientId: "33333333-3333-4333-8333-333333333333",
    },
  });
}

const store = () => useLocalMedicationReminderStore.getState();

beforeEach(() => {
  setLocalMedicationReminderStorageForTests(memoryStorage());
  store().resetInMemoryForTests();
});

afterAll(() => {
  setLocalMedicationReminderStorageForTests(null);
});

describe("localMedicationReminderStore", () => {
  it("persists a fully usable record that survives an app restart", async () => {
    const record = buildRecord();
    await store().createRecord(record);
    expect(store().records).toHaveLength(1);

    // Simulate restart: drop memory, hydrate from durable storage only.
    store().resetInMemoryForTests();
    await store().hydrate();

    const restored = store().records[0];
    expect(restored.localId).toBe(record.localId);
    expect(restored.activeState).toBe("active");
    expect(restored.syncState).toBe("pending");
    expect(restored.submission.schedule).toMatchObject({
      plan_type: "twice_daily",
      time_of_day: ["09:00", "21:00"],
    });
    expect(restored.submission.patientMedication.client_id).toBe(
      "22222222-2222-4222-8222-222222222222",
    );
    expect(restored.submission.planClientId).toBe(
      "33333333-3333-4333-8333-333333333333",
    );
  });

  it("never claims a save when durable persistence fails", async () => {
    setLocalMedicationReminderStorageForTests({
      getItemAsync: async () => null,
      setItemAsync: async () => {
        throw new Error("disk full");
      },
      deleteItemAsync: async () => undefined,
    });
    await expect(store().createRecord(buildRecord())).rejects.toThrow(
      "disk full",
    );
    expect(store().records).toHaveLength(0);
  });

  it("isolates records per account and subject", async () => {
    const mine = buildRecord("user-1");
    const other = {
      ...buildRecord("user-2"),
      localId: "44444444-4444-4444-8444-444444444444",
    };
    await store().createRecord(mine);
    await store().createRecord(other);

    expect(
      selectLocalMedicationReminders(store().records, "user-1", "patient-1"),
    ).toEqual([mine]);
    expect(selectLocalMedicationReminders(store().records, null)).toEqual([]);
    expect(
      selectLocalMedicationReminders(store().records, "user-1", "patient-9"),
    ).toEqual([]);
  });

  it("editing increments the revision and keeps stable client identities", async () => {
    const record = buildRecord();
    await store().createRecord(record);

    const edited = await store().applyEditedDraft(
      record.localId,
      draft({ times: ["08:00", "20:00"] }),
    );

    expect(edited?.revision).toBe(2);
    expect(edited?.syncState).toBe("pending");
    expect(edited?.submission.schedule.time_of_day).toEqual(["08:00", "20:00"]);
    expect(edited?.patientMedicationClientId).toBe(
      record.patientMedicationClientId,
    );
    expect(edited?.planClientId).toBe(record.planClientId);
    expect(edited?.attemptKey).toBe(record.attemptKey);
  });

  it("does not move a medication when a stale schedule editor has a different recipient", async () => {
    const record = buildRecord();
    await store().createRecord(record);
    const newerRecipient = { patientId: "patient-2", name: "دیگری", isSelf: false };
    await store().applyManagementUpdate(record.localId, (current) => ({
      ...current, subjectPatientId: "patient-2", recipientName: "دیگری", isSelfRecipient: false,
      draft: { ...current.draft, recipient: newerRecipient },
      submission: { ...current.submission, patientId: "patient-2" },
    }));
    await expect(store().applyEditedDraft(record.localId, draft({ times: ["08:00"] }))).rejects.toThrow("recipient_changed_during_edit");
    expect(store().records[0].subjectPatientId).toBe("patient-2");
    expect(store().records[0].submission.patientId).toBe("patient-2");
  });

  it("preserves a newer inventory threshold unless it was explicitly edited in this wizard session", async () => {
    const record = buildRecord();
    await store().createRecord(record);
    await store().applyManagementUpdate(record.localId, (current) => setupLocalInventory(current, {
      initialCount: 5, refillThreshold: 3, refillReminderEnabled: true, clientEventId: "event-1",
    }));
    const staleDraft = draft({ inventory: { enabled: true, currentQuantity: 5, lowStockThreshold: 7, lowStockThresholdWasEdited: false } });
    await store().applyEditedDraft(record.localId, staleDraft);
    expect(getLocalMedicationManagement(store().records[0]).inventory?.refillThreshold).toBe(3);
    await store().applyEditedDraft(record.localId, { ...staleDraft, inventory: { ...staleDraft.inventory, lowStockThreshold: 8, lowStockThresholdWasEdited: true } });
    expect(getLocalMedicationManagement(store().records[0]).inventory?.refillThreshold).toBe(8);
  });

  it("rejects an explicitly edited threshold if the inventory changed during the wizard session", async () => {
    const record = buildRecord();
    await store().createRecord(record);
    await store().applyManagementUpdate(record.localId, (current) => setupLocalInventory(current, {
      initialCount: 5, refillThreshold: 3, refillReminderEnabled: true, clientEventId: "event-2",
    }));
    const edit = draft({ inventory: { enabled: true, currentQuantity: 5, lowStockThreshold: 8, lowStockThresholdWasEdited: true, lowStockThresholdBaseline: 3 } });
    await store().applyManagementUpdate(record.localId, (current) => applyLocalInventorySettings(current, { refillThreshold: 4, refillReminderEnabled: true }));
    await expect(store().applyEditedDraft(record.localId, edit)).rejects.toThrow("inventory_changed_during_edit");
    expect(getLocalMedicationManagement(store().records[0]).inventory?.refillThreshold).toBe(4);
  });

  it("a never-synced cancellation is local-only; a touched record stays pending", async () => {
    const fresh = buildRecord();
    await store().createRecord(fresh);
    const cancelledFresh = await store().cancelRecord(fresh.localId);
    expect(cancelledFresh?.activeState).toBe("cancelled");
    expect(cancelledFresh?.syncState).toBe("local_only_cancelled");

    const touched = {
      ...buildRecord(),
      localId: "55555555-5555-4555-8555-555555555555",
      syncAttemptCount: 1,
    };
    await store().createRecord(touched);
    const cancelledTouched = await store().cancelRecord(touched.localId);
    // A create may have landed server-side before its response was lost:
    // sync must still reconcile and stop it.
    expect(cancelledTouched?.syncState).toBe("pending");
  });

  it("occurrence actions persist across restart", async () => {
    const record = buildRecord();
    await store().createRecord(record);
    await store().setOccurrenceAction(
      record.localId,
      "2026-09-01T05:30:00.000Z",
      {
        status: "completed",
        actionedAt: "2026-09-01T05:35:00.000Z",
        syncState: "pending",
      },
    );

    store().resetInMemoryForTests();
    await store().hydrate();
    expect(
      store().records[0].occurrenceActions["2026-09-01T05:30:00.000Z"].status,
    ).toBe("completed");
  });
});
