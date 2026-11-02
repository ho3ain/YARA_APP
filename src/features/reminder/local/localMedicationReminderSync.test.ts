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
  applyLocalInventorySettings,
  applyLocalPackageAdded,
  getLocalMedicationManagement,
} from "./localMedicationManagement";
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
    getPatientMedication: jest.fn(async () => ({
      patient_medication_id: "pm-1",
      client_id: "22222222-2222-4222-8222-222222222222",
      patient_id: "patient-1",
      medication_id: "med-1",
      custom_name: null,
      is_active: true,
      condition_state: "PREFER_NOT_TO_SAY" as const,
      condition_id: null,
      condition_custom: null,
      intake_advice: null,
      critical_reminder_enabled: false,
      created_at: "2026-09-01T00:00:00Z",
      updated_at: "2026-09-01T00:00:00Z",
    })),
    getMedicationInventory: jest.fn(async () => {
      throw Object.assign(new Error("inventory not found"), { status: 404 });
    }),
    updateMedicationInventorySettings: jest.fn(async () => ({
      inventory_id: "inv-1",
      patient_medication_id: "pm-1",
      initial_count: 30,
      remaining_count: 30,
      refill_threshold: 5,
      refill_reminder_enabled: true,
      updated_at: "2026-09-02T00:00:00Z",
    })),
    applyMedicationInventoryEvent: jest.fn(
      async (_patientId, _pmId, payload) => ({
        inventory: {
          inventory_id: "inv-1",
          patient_medication_id: "pm-1",
          initial_count: 30,
          remaining_count: 30,
          refill_threshold: 5,
          refill_reminder_enabled: true,
          updated_at: "2026-09-02T00:00:00Z",
        },
        event: {
          event_id: "event-1",
          inventory_id: "inv-1",
          patient_medication_id: "pm-1",
          client_event_id: payload.client_event_id,
          event_type: payload.event_type,
          quantity_delta: payload.quantity_delta ?? 0,
          resulting_remaining_count: 30,
          note: payload.note ?? null,
          created_at: "2026-09-02T00:00:00Z",
        },
        replayed: false,
      }),
    ),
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

  it("includes the selected appearance in a new patient medication", async () => {
    const record = await seed();
    await useLocalMedicationReminderStore.getState().applyManagementUpdate(record.localId, (currentRecord) => ({
      ...currentRecord,
      management: { ...getLocalMedicationManagement(currentRecord), appearanceIcon: "Droplet", appearanceColor: "sky" },
    }));
    const api = fakeApi();
    expect((await syncLocalMedicationReminder(record.localId, api))?.state).toBe("synced");
    expect(api.createPatientMedication).toHaveBeenCalledWith("patient-1", expect.objectContaining({ appearance_icon: "Droplet", appearance_color: "sky" }), expect.any(String));
  });

  it("syncs new reference-palette shape and color identifiers without converting them", async () => {
    const record = await seed();
    await useLocalMedicationReminderStore.getState().applyManagementUpdate(record.localId, (currentRecord) => ({
      ...currentRecord,
      management: { ...getLocalMedicationManagement(currentRecord), appearanceIcon: "tablet_heart", appearanceColor: "orange" },
    }));
    const api = fakeApi();
    expect((await syncLocalMedicationReminder(record.localId, api))?.state).toBe("synced");
    expect(api.createPatientMedication).toHaveBeenCalledWith(
      "patient-1",
      expect.objectContaining({ appearance_icon: "tablet_heart", appearance_color: "orange" }),
      expect.any(String),
    );
  });

  it("syncs a wizard-valid zero-stock inventory (quantity 0, threshold above stock)", async () => {
    // Regression: the frozen wizard allows quantity 0 and any threshold
    // >= 0, while the backend used to require initial_count >= 1 and
    // threshold <= initial_count — such a record could never finish
    // Stage 3. The contracts now agree that both are valid.
    const record = buildLocalMedicationReminderRecord({
      draft: draft({
        inventory: { enabled: true, currentQuantity: 0, lowStockThreshold: 5 },
      }),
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
    const api = fakeApi();

    const outcome = await syncLocalMedicationReminder(record.localId, api);

    expect(outcome?.state).toBe("synced");
    expect(api.createMedicationInventory).toHaveBeenCalledWith(
      "patient-1",
      expect.objectContaining({
        initial_count: 0,
        remaining_count: 0,
        refill_threshold: 5,
      }),
      expect.any(String),
    );
    const inventory = getLocalMedicationManagement(current()).inventory;
    expect(inventory?.remainingCount).toBe(0);
    expect(inventory?.serverBaselineCreated).toBe(true);
  });

  it("syncs appearance for an adopted legacy medication whose server client_id is null", async () => {
    const record = await seed();
    const api = fakeApi();
    expect((await syncLocalMedicationReminder(record.localId, api))?.state).toBe("synced");
    await useLocalMedicationReminderStore.getState().applyManagementUpdate(record.localId, (currentRecord) => ({
      ...currentRecord,
      management: { ...getLocalMedicationManagement(currentRecord), appearanceIcon: "Droplet", appearanceColor: "sky" },
    }));
    const oldGet = api.getPatientMedication;
    api.getPatientMedication = jest.fn(async (patientId, medicationId) => ({ ...(await oldGet(patientId, medicationId)), client_id: null }));
    expect((await syncLocalMedicationReminder(record.localId, api))?.state).toBe("synced");
    expect(api.updatePatientMedication).toHaveBeenCalledWith("patient-1", "pm-1", expect.objectContaining({ appearance_icon: "Droplet", appearance_color: "sky" }), expect.any(String));
  });

  it("PATCHes new shape and explicit no-color on an already synced medication", async () => {
    const record = await seed();
    const api = fakeApi();
    expect((await syncLocalMedicationReminder(record.localId, api))?.state).toBe("synced");
    await useLocalMedicationReminderStore.getState().applyManagementUpdate(record.localId, (currentRecord) => ({
      ...currentRecord,
      management: { ...getLocalMedicationManagement(currentRecord), appearanceIcon: "other_leaf", appearanceColor: "no_color" },
    }));
    expect((await syncLocalMedicationReminder(record.localId, api))?.state).toBe("synced");
    expect(api.updatePatientMedication).toHaveBeenCalledWith(
      "patient-1",
      "pm-1",
      expect.objectContaining({ appearance_icon: "other_leaf", appearance_color: "no_color" }),
      expect.any(String),
    );
  });

  it("a newer local edit made while a sync response is in flight is preserved and stays pending", async () => {
    const record = await seed();
    const api = fakeApi({
      createPatientMedication: jest.fn(async () => {
        // The user edits intake advice while the PM create is in flight.
        await useLocalMedicationReminderStore
          .getState()
          .applyManagementUpdate(record.localId, (currentRecord) => ({
            ...currentRecord,
            management: {
              ...getLocalMedicationManagement(currentRecord),
              intakeAdvice: "ویرایش حین هم‌گام‌سازی",
            },
          }));
        return {
          patient_medication_id: "pm-1",
          updated_at: "2026-09-01T00:00:00Z",
        };
      }),
    });

    const outcome = await syncLocalMedicationReminder(record.localId, api);

    // The stale in-flight sync must not claim the newer edit is synced,
    // and must not overwrite it with snapshot values.
    expect(outcome?.state).toBe("pending");
    expect(current().server.patientMedicationId).toBe("pm-1");
    expect(getLocalMedicationManagement(current()).intakeAdvice).toBe(
      "ویرایش حین هم‌گام‌سازی",
    );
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

  it("does not resurrect a local-only cancellation when a caller forces sync", async () => {
    const record = await seed();
    const api = fakeApi();
    await useLocalMedicationReminderStore
      .getState()
      .cancelRecord(record.localId);
    expect(current().syncState).toBe("local_only_cancelled");

    const outcome = await syncLocalMedicationReminder(record.localId, api, {
      force: true,
    });

    expect(outcome?.state).toBe("local_only_cancelled");
    expect(api.createPatientMedication).not.toHaveBeenCalled();
    expect(api.createMedicationPlan).not.toHaveBeenCalled();
    expect(api.deleteMedicationPlan).not.toHaveBeenCalled();
    expect(current().activeState).toBe("cancelled");
    expect(current().syncState).toBe("local_only_cancelled");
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
    const profileRequired = classifyLocalSyncFailure(
      { status: 404, code: "PATIENT_PROFILE_REQUIRED" },
      1,
    );
    expect(profileRequired.state).toBe("retryable_failure");
    expect(profileRequired.error.kind).toBe("patient_profile_required");
    expect(profileRequired.error.message).toContain("پروفایل بیمار");
    expect(profileRequired.retryAfterMs).toBe(300_000);
    // A generic resource 404 remains a conflict; only the distinct profile
    // precondition is recoverable by completing onboarding.
    expect(classifyLocalSyncFailure({ status: 404 }, 1).state).toBe("conflict");
  });
});

describe("management sync", () => {
  async function seedSyncedWithManagementEdits() {
    const base = buildLocalMedicationReminderRecord({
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
    const synced = {
      ...base,
      server: {
        patientMedicationId: "pm-1",
        planId: "plan-1",
        inventoryId: "inv-1",
      },
      syncState: "synced" as const,
      syncedRevision: base.revision,
      patientMedicationSyncedRevision: base.revision,
      planSyncedRevision: base.revision,
      inventorySyncedRevision: base.revision,
    };
    const store = useLocalMedicationReminderStore.getState();
    await store.createRecord(synced);
    // Critical toggle + intake advice (PM-level management edit).
    await store.applyManagementUpdate(base.localId, (currentRecord) => ({
      ...currentRecord,
      management: {
        ...getLocalMedicationManagement(currentRecord),
        intakeAdvice: "همراه غذا",
        appearanceIcon: "Syringe",
        appearanceColor: "lavender",
        criticalReminderEnabled: true,
        previousCriticalReminderEnabled: false,
        notificationEffectiveFrom: "2026-09-10T00:00:00.000Z",
      },
    }));
    // Inventory settings + one package event, in ledger order.
    await store.applyManagementUpdate(base.localId, (currentRecord) =>
      applyLocalInventorySettings(currentRecord, {
        refillThreshold: 3,
        refillReminderEnabled: true,
      }),
    );
    await store.applyManagementUpdate(base.localId, (currentRecord) =>
      applyLocalPackageAdded(currentRecord, {
        quantityAdded: 20,
        clientEventId: "pkg-event-1",
        reason: "بستهٔ جدید",
      }),
    );
    return base.localId;
  }

  it("syncs PM advice/critical, then inventory settings, then the ordered event", async () => {
    const localId = await seedSyncedWithManagementEdits();
    const callOrder: string[] = [];
    const api = fakeApi({
      getPatientMedication: jest.fn(async () => ({
        patient_medication_id: "pm-1",
        client_id: "22222222-2222-4222-8222-222222222222",
        patient_id: "patient-1",
        medication_id: "med-1",
        custom_name: null,
        is_active: true,
        condition_state: "PREFER_NOT_TO_SAY" as const,
        condition_id: null,
        condition_custom: null,
        intake_advice: null,
        critical_reminder_enabled: false,
        created_at: "2026-09-01T00:00:00Z",
        updated_at: "2026-09-02T00:00:00Z",
      })),
      updatePatientMedication: jest.fn(async () => {
        callOrder.push("pm");
        return { updated_at: "2026-09-03T00:00:00Z" };
      }),
      getMedicationInventory: jest.fn(async () => ({
        inventory_id: "inv-1",
        patient_medication_id: "pm-1",
        initial_count: 30,
        remaining_count: 30,
        refill_threshold: 5,
        refill_reminder_enabled: true,
        updated_at: "2026-09-02T00:00:00Z",
      })),
      updateMedicationInventorySettings: jest.fn(async () => {
        callOrder.push("settings");
        return {
          inventory_id: "inv-1",
          patient_medication_id: "pm-1",
          initial_count: 30,
          remaining_count: 30,
          refill_threshold: 3,
          refill_reminder_enabled: true,
          updated_at: "2026-09-03T00:00:00Z",
        };
      }),
      applyMedicationInventoryEvent: jest.fn(
        async (
          _patientId: string | undefined,
          _pmId: string,
          payload: { client_event_id: string; quantity_delta?: number },
        ) => {
          callOrder.push("event");
          return {
            inventory: {
              inventory_id: "inv-1",
              patient_medication_id: "pm-1",
              initial_count: 50,
              remaining_count: 50,
              refill_threshold: 3,
              refill_reminder_enabled: true,
              updated_at: "2026-09-03T00:00:00Z",
            },
            event: {
              event_id: "event-9",
              inventory_id: "inv-1",
              patient_medication_id: "pm-1",
              client_event_id: payload.client_event_id,
              event_type: "package_added" as const,
              quantity_delta: payload.quantity_delta ?? 0,
              resulting_remaining_count: 50,
              created_at: "2026-09-03T00:00:00Z",
            },
            replayed: false,
          };
        },
      ),
    });

    const outcome = await syncLocalMedicationReminder(localId, api);

    expect(outcome?.state).toBe("synced");
    expect(callOrder).toEqual(["pm", "settings", "event"]);
    const pmPayload = (api.updatePatientMedication as jest.Mock).mock
      .calls[0][2];
    expect(pmPayload).toMatchObject({
      intake_advice: "همراه غذا",
      appearance_icon: "Syringe",
      appearance_color: "lavender",
      critical_reminder_enabled: true,
      expected_updated_at: expect.any(String),
    });
    const eventPayload = (api.applyMedicationInventoryEvent as jest.Mock).mock
      .calls[0][2];
    expect(eventPayload).toMatchObject({
      client_event_id: "pkg-event-1",
      event_type: "package_added",
      quantity_delta: 20,
    });
    // No plan rewrite for a management-only change.
    expect(api.updateMedicationPlan).not.toHaveBeenCalled();
    const after = current();
    const management = getLocalMedicationManagement(after);
    expect(management.inventory?.settingsDirty).toBe(false);
    expect(management.inventory?.events.at(-1)?.syncStatus).toBe("synced");
    expect(management.inventory?.events.at(-1)?.serverEventId).toBe("event-9");
    expect(after.syncState).toBe("synced");
  });

  it("preserves local management work when the server moved on (409 stays conflict, input intact)", async () => {
    const localId = await seedSyncedWithManagementEdits();
    const api = fakeApi({
      getPatientMedication: jest.fn(async () => ({
        patient_medication_id: "pm-1",
        client_id: "22222222-2222-4222-8222-222222222222",
        patient_id: "patient-1",
        medication_id: "med-1",
        custom_name: null,
        is_active: true,
        condition_state: "PREFER_NOT_TO_SAY" as const,
        condition_id: null,
        condition_custom: null,
        intake_advice: "ویرایش سرور",
        critical_reminder_enabled: false,
        created_at: "2026-09-01T00:00:00Z",
        updated_at: "2026-09-04T00:00:00Z",
      })),
    });

    const outcome = await syncLocalMedicationReminder(localId, api);

    expect(outcome?.state).toBe("conflict");
    expect(api.updatePatientMedication).not.toHaveBeenCalled();
    const after = getLocalMedicationManagement(current());
    expect(after.intakeAdvice).toBe("همراه غذا");
    expect(after.criticalReminderEnabled).toBe(true);
    expect(after.inventory?.events.at(-1)?.syncStatus).toBe("pending");
  });

  it("partial Stage-3 failure (event rejected after settings saved) retries only the pending event", async () => {
    const localId = await seedSyncedWithManagementEdits();
    const inventoryRow = {
      inventory_id: "inv-1",
      patient_medication_id: "pm-1",
      initial_count: 30,
      remaining_count: 30,
      refill_threshold: 3,
      refill_reminder_enabled: true,
      updated_at: "2026-09-03T00:00:00Z",
    };
    const api = fakeApi({
      getPatientMedication: jest.fn(async () => ({
        patient_medication_id: "pm-1",
        client_id: "22222222-2222-4222-8222-222222222222",
        patient_id: "patient-1",
        medication_id: "med-1",
        custom_name: null,
        is_active: true,
        condition_state: "PREFER_NOT_TO_SAY" as const,
        condition_id: null,
        condition_custom: null,
        intake_advice: null,
        critical_reminder_enabled: false,
        created_at: "2026-09-01T00:00:00Z",
        updated_at: "2026-09-02T00:00:00Z",
      })),
      updatePatientMedication: jest.fn(async () => ({
        updated_at: "2026-09-03T00:00:00Z",
      })),
      getMedicationInventory: jest.fn(async () => inventoryRow),
      updateMedicationInventorySettings: jest.fn(async () => inventoryRow),
      applyMedicationInventoryEvent: jest
        .fn()
        .mockRejectedValueOnce(new Error("connection reset"))
        .mockResolvedValue({
          inventory: { ...inventoryRow, initial_count: 50, remaining_count: 50 },
          event: {
            event_id: "event-9",
            inventory_id: "inv-1",
            patient_medication_id: "pm-1",
            client_event_id: "pkg-event-1",
            event_type: "package_added" as const,
            quantity_delta: 20,
            resulting_remaining_count: 50,
            created_at: "2026-09-03T00:00:00Z",
          },
          replayed: false,
        }),
    });

    const first = await syncLocalMedicationReminder(localId, api);
    expect(first?.state).toBe("retryable_failure");
    // Settings were persisted server-side and locally marked clean; the
    // event is still pending with its original stock effect intact.
    let management = getLocalMedicationManagement(current());
    expect(management.inventory?.settingsDirty).toBe(false);
    expect(management.inventory?.events.at(-1)?.syncStatus).toBe("pending");
    expect(management.inventory?.remainingCount).toBe(50);

    const second = await syncLocalMedicationReminder(localId, api, {
      force: true,
    });
    expect(second?.state).toBe("synced");
    // PM and settings are not rewritten; only the pending event replays,
    // with the same stable client_event_id (server-side replay-safe).
    expect(api.updatePatientMedication).toHaveBeenCalledTimes(1);
    expect(api.updateMedicationInventorySettings).toHaveBeenCalledTimes(1);
    expect(api.applyMedicationInventoryEvent).toHaveBeenCalledTimes(2);
    expect(
      (api.applyMedicationInventoryEvent as jest.Mock).mock.calls[1][2],
    ).toMatchObject({ client_event_id: "pkg-event-1", quantity_delta: 20 });
    management = getLocalMedicationManagement(current());
    expect(management.inventory?.events.at(-1)?.syncStatus).toBe("synced");
    expect(management.inventory?.remainingCount).toBe(50);
  });
});
