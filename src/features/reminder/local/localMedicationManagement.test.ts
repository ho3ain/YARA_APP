/**
 * Medication-management extension of the durable local record: derived
 * defaults for pre-management records, the inventory ledger rules,
 * recipient-correction safety, future-effective schedule history and the
 * critical-presentation boundary.
 */
import {
  createInitialWizardDraft,
  type MedicationWizardDraft,
} from "../types/medicationWizard.types";
import {
  applyLocalInventoryCorrection,
  applyLocalInventorySettings,
  applyLocalPackageAdded,
  canCorrectLocalRecipient,
  criticalReminderEnabledAt,
  getLocalMedicationManagement,
  hasPendingManagementWork,
  managementAfterScheduleEdit,
  scheduleVersionsForRecord,
  setupLocalInventory,
} from "./localMedicationManagement";
import { buildLocalMedicationReminderRecord } from "./localMedicationReminderStore";
import type { LocalMedicationReminderRecord } from "./localMedicationReminder.types";

function draft(
  overrides: Partial<MedicationWizardDraft> = {},
): MedicationWizardDraft {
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

function record(
  overrides: Partial<MedicationWizardDraft> = {},
): LocalMedicationReminderRecord {
  return buildLocalMedicationReminderRecord({
    draft: draft(overrides),
    ownerUserId: "user-1",
    subjectPatientId: "patient-1",
    timezone: "Asia/Tehran",
    ids: {
      localId: "11111111-1111-4111-8111-111111111111",
      patientMedicationClientId: "22222222-2222-4222-8222-222222222222",
      planClientId: "33333333-3333-4333-8333-333333333333",
    },
  });
}

describe("getLocalMedicationManagement", () => {
  it("derives safe defaults for a pre-management record", () => {
    const management = getLocalMedicationManagement(record());
    expect(management.intakeAdvice).toBeNull();
    expect(management.criticalReminderEnabled).toBe(false);
    expect(management.inventory).toMatchObject({
      baselineInitialCount: 30,
      baselineRemainingCount: 30,
      remainingCount: 30,
      refillThreshold: 5,
      serverBaselineCreated: false,
      settingsDirty: false,
      events: [],
    });
  });

  it("does not resurrect cleared advice or appearance from an older submission", () => {
    const old = record();
    const current: LocalMedicationReminderRecord = {
      ...old,
      submission: { ...old.submission, patientMedication: { ...old.submission.patientMedication, intake_advice: "همراه غذا", appearance_icon: "Pill", appearance_color: "sky" } },
      management: { ...getLocalMedicationManagement(old), intakeAdvice: null, appearanceIcon: null, appearanceColor: null },
    };
    expect(getLocalMedicationManagement(current)).toMatchObject({ intakeAdvice: null, appearanceIcon: null, appearanceColor: null });
  });

  it("seeds synced signatures for a fully synced old record (no spurious PATCH)", () => {
    const synced: LocalMedicationReminderRecord = {
      ...record(),
      server: { patientMedicationId: "pm-1", planId: "plan-1" },
      syncState: "synced",
      syncedRevision: 1,
      inventorySyncedRevision: 1,
    };
    expect(hasPendingManagementWork(synced)).toBe(false);
  });

  it("normalizes stored pre-appearance signatures without manufacturing an edit", () => {
    const synced: LocalMedicationReminderRecord = { ...record(), server: { patientMedicationId: "pm-1", planId: "plan-1" }, syncState: "synced", syncedRevision: 1, inventorySyncedRevision: 1 };
    const management = getLocalMedicationManagement(synced);
    const oldPayload = JSON.parse(management.syncedPatientMedicationSignature!) as Record<string, unknown>;
    delete oldPayload.appearance_icon;
    delete oldPayload.appearance_color;
    const legacy = { ...synced, management: { ...management, syncedPatientMedicationSignature: JSON.stringify(oldPayload) } };
    expect(hasPendingManagementWork(legacy)).toBe(false);
  });

  it("reports pending work after an advice edit", () => {
    const synced: LocalMedicationReminderRecord = {
      ...record(),
      server: { patientMedicationId: "pm-1", planId: "plan-1" },
      syncState: "synced",
      syncedRevision: 1,
      inventorySyncedRevision: 1,
    };
    const edited: LocalMedicationReminderRecord = {
      ...synced,
      management: {
        ...getLocalMedicationManagement(synced),
        intakeAdvice: "همراه غذا",
      },
    };
    expect(hasPendingManagementWork(edited)).toBe(true);
  });
});

describe("inventory ledger", () => {
  it("setup allows zero stock and a threshold above initial; negatives and fractions are rejected", () => {
    const bare = record({
      inventory: { enabled: false, currentQuantity: 0, lowStockThreshold: 0 },
    });
    expect(() =>
      setupLocalInventory(bare, {
        initialCount: -1,
        refillThreshold: 0,
        refillReminderEnabled: true,
        clientEventId: "e1",
      }),
    ).toThrow(RangeError);
    expect(() =>
      setupLocalInventory(bare, {
        initialCount: 1.5,
        refillThreshold: 0,
        refillReminderEnabled: true,
        clientEventId: "e1",
      }),
    ).toThrow(RangeError);

    // Zero stock: tracking starts while out of stock; no zero-delta event.
    const zeroSetup = setupLocalInventory(bare, {
      initialCount: 0,
      refillThreshold: 5,
      refillReminderEnabled: true,
      clientEventId: "e0",
    });
    expect(getLocalMedicationManagement(zeroSetup).inventory).toMatchObject({
      baselineInitialCount: 0,
      baselineRemainingCount: 0,
      remainingCount: 0,
      refillThreshold: 5,
      events: [],
    });

    // A warning level above the registered stock is legitimate.
    const highThreshold = setupLocalInventory(bare, {
      initialCount: 10,
      refillThreshold: 30,
      refillReminderEnabled: true,
      clientEventId: "e1",
    });
    expect(
      getLocalMedicationManagement(highThreshold).inventory?.refillThreshold,
    ).toBe(30);
    const setUp = setupLocalInventory(bare, {
      initialCount: 20,
      refillThreshold: 4,
      refillReminderEnabled: false,
      clientEventId: "e1",
    });
    expect(
      getLocalMedicationManagement(setUp).inventory,
    ).toMatchObject({
      baselineInitialCount: 20,
      remainingCount: 20,
      refillReminderEnabled: false,
    });
  });

  it("package addition and manual correction update stock with traceable events", () => {
    let current = record();
    current = applyLocalPackageAdded(current, {
      quantityAdded: 20,
      clientEventId: "pkg-1",
      reason: "خرید جدید",
    });
    let inventory = getLocalMedicationManagement(current).inventory!;
    expect(inventory.initialCount).toBe(50);
    expect(inventory.remainingCount).toBe(50);
    expect(inventory.baselineInitialCount).toBe(30);
    expect(inventory.events.at(-1)).toMatchObject({
      type: "package_added",
      deltaCount: 20,
      beforeCount: 30,
      afterCount: 50,
      syncStatus: "pending",
    });

    current = applyLocalInventoryCorrection(current, {
      targetRemainingCount: 44,
      clientEventId: "corr-1",
      reason: "شمارش دستی",
    });
    inventory = getLocalMedicationManagement(current).inventory!;
    expect(inventory.remainingCount).toBe(44);
    expect(inventory.events.at(-1)).toMatchObject({
      type: "manual_adjustment",
      deltaCount: -6,
      expectedRemainingCount: 50,
      targetRemainingCount: 44,
    });
    expect(hasPendingManagementWork(current)).toBe(true);
  });

  it("a no-op manual correction is rejected locally (backend forbids zero delta)", () => {
    expect(() =>
      applyLocalInventoryCorrection(record(), {
        targetRemainingCount: 30,
        clientEventId: "corr-0",
      }),
    ).toThrow("inventory_correction_no_change");
  });

  it("settings before baseline creation travel with the baseline; after it they go dirty", () => {
    const before = applyLocalInventorySettings(record(), {
      refillThreshold: 3,
      refillReminderEnabled: false,
    });
    expect(
      getLocalMedicationManagement(before).inventory?.settingsDirty,
    ).toBe(false);

    const syncedRecord: LocalMedicationReminderRecord = {
      ...record(),
      server: { inventoryId: "inv-1" },
      inventorySyncedRevision: 1,
    };
    const after = applyLocalInventorySettings(syncedRecord, {
      refillThreshold: 3,
      refillReminderEnabled: false,
    });
    expect(
      getLocalMedicationManagement(after).inventory?.settingsDirty,
    ).toBe(true);
  });

  it("settings accept a threshold above the registered stock", () => {
    const updated = applyLocalInventorySettings(record(), {
      refillThreshold: 90,
      refillReminderEnabled: true,
    });
    expect(
      getLocalMedicationManagement(updated).inventory?.refillThreshold,
    ).toBe(90);
  });
});

describe("recipient correction safety", () => {
  it("permits transfer of local history only when no server request was ever attempted", () => {
    expect(canCorrectLocalRecipient(record())).toBe(true);
    expect(
      canCorrectLocalRecipient({ ...record(), syncAttemptCount: 1 }),
    ).toBe(false);
    expect(
      canCorrectLocalRecipient({
        ...record(),
        server: { patientMedicationId: "pm-1" },
      }),
    ).toBe(false);
    expect(
      canCorrectLocalRecipient({
        ...record(),
        occurrenceActions: {
          "2026-09-01T05:30:00.000Z": {
            status: "completed",
            actionedAt: "2026-09-01T05:31:00.000Z",
            syncState: "pending",
          },
        },
      }),
    ).toBe(true);
    expect(canCorrectLocalRecipient({ ...record(), syncState: "syncing" })).toBe(false);
    // applyManagementUpdate may reset syncAttemptCount; this timestamp is the durable proof.
    expect(canCorrectLocalRecipient({ ...record(), syncAttemptCount: 0, lastSyncAttemptAt: "2026-09-01T00:00:00Z" })).toBe(false);
  });
});

describe("schedule history & critical boundary", () => {
  it("appends the outgoing schedule version on edit and keeps versions ordered", () => {
    const base = record();
    const nextSchedule = {
      ...base.submission.schedule,
      time_of_day: ["21:00"],
    };
    const editedAt = new Date("2026-09-10T00:00:00Z");
    const management = managementAfterScheduleEdit(base, nextSchedule, editedAt);
    const withEdit: LocalMedicationReminderRecord = {
      ...base,
      submission: { ...base.submission, schedule: nextSchedule },
      management,
    };
    const versions = scheduleVersionsForRecord(withEdit);
    expect(versions).toHaveLength(2);
    expect(versions[0].schedule.time_of_day).toEqual(["09:00"]);
    expect(versions[0].effectiveFrom).toBeUndefined();
    expect(versions[1].schedule.time_of_day).toEqual(["21:00"]);
    expect(versions[1].effectiveFrom).toBe(editedAt.toISOString());

    // No schedule change -> no history growth.
    const unchanged = managementAfterScheduleEdit(
      withEdit,
      nextSchedule,
      new Date("2026-09-11T00:00:00Z"),
    );
    expect(unchanged.scheduleHistory).toHaveLength(1);
  });

  it("critical presentation flips only after the effective boundary", () => {
    const base = record();
    const boundary = "2026-09-10T12:00:00.000Z";
    const toggled: LocalMedicationReminderRecord = {
      ...base,
      management: {
        ...getLocalMedicationManagement(base),
        criticalReminderEnabled: true,
        previousCriticalReminderEnabled: false,
        notificationEffectiveFrom: boundary,
      },
    };
    expect(
      criticalReminderEnabledAt(toggled, new Date("2026-09-10T12:00:00.000Z")),
    ).toBe(false);
    expect(
      criticalReminderEnabledAt(toggled, new Date("2026-09-10T12:00:00.001Z")),
    ).toBe(true);
  });
});
