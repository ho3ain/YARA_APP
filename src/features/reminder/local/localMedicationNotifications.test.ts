/**
 * Pre-sync local notifications: scheduled through the existing pipeline,
 * scoped pruning, and honest persisted outcomes when the runtime or the
 * OS permission cannot schedule anything.
 */
import {
  getLocalNotificationAvailability,
  reconcileLocalNotifications,
} from "@/src/app/offline/localNotifications";
import {
  createInitialWizardDraft,
  type MedicationWizardDraft,
} from "../types/medicationWizard.types";
import { localNotificationSignature, reconcileLocalMedicationNotifications } from "./localMedicationNotifications";
import {
  buildLocalMedicationReminderRecord,
  setLocalMedicationReminderStorageForTests,
  useLocalMedicationReminderStore,
  type LocalReminderStorage,
} from "./localMedicationReminderStore";

jest.mock("@/src/app/offline/localNotifications", () => ({
  getLocalNotificationAvailability: jest.fn(),
  reconcileLocalNotifications: jest.fn(),
}));

const mockAvailability = jest.mocked(getLocalNotificationAvailability);
const mockReconcile = jest.mocked(reconcileLocalNotifications);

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

function draft(): MedicationWizardDraft {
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
    frequencyMode: "onceDaily",
    startDate: "2026-09-01",
    times: ["09:00"],
    condition: { state: "PREFER_NOT_TO_SAY" },
  };
}

async function seed() {
  const record = buildLocalMedicationReminderRecord({
    draft: draft(),
    ownerUserId: "user-1",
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

const current = () => useLocalMedicationReminderStore.getState().records[0];

beforeEach(() => {
  jest.clearAllMocks();
  setLocalMedicationReminderStorageForTests(memoryStorage());
  useLocalMedicationReminderStore.getState().resetInMemoryForTests();
});

afterAll(() => setLocalMedicationReminderStorageForTests(null));

describe("reconcileLocalMedicationNotifications", () => {
  it("schedules pre-sync occurrences with local-scoped pruning and records success", async () => {
    const record = await seed();
    mockAvailability.mockResolvedValue("available");
    mockReconcile.mockImplementation(async (occurrences) => ({
      armedOccurrenceIds: occurrences.map((item) => item.occurrence_id),
    }));

    await reconcileLocalMedicationNotifications(
      [record],
      new Date("2026-09-01T00:00:00Z"),
    );

    expect(mockReconcile).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ due_at: "2026-09-01T05:30:00.000Z" }),
      ]),
      {
        pruneUnlisted: true,
        pruneOnlyLocalOccurrences: true,
        prunePlanIds: [],
      },
    );
    expect(current().notificationState).toBe("scheduled");
  });

  it("changes its reconciliation signature when a medication moves to another patient", async () => {
    const record = await seed();
    const before = localNotificationSignature([record]);
    const after = localNotificationSignature([{ ...record, subjectPatientId: "patient-2" }]);
    expect(after).not.toBe(before);
  });

  it("permission denial is persisted honestly and nothing is scheduled", async () => {
    const record = await seed();
    mockAvailability.mockResolvedValue("permission_denied");

    await reconcileLocalMedicationNotifications([record]);

    expect(mockReconcile).not.toHaveBeenCalled();
    expect(current().notificationState).toBe("permission_denied");
    // The reminder itself remains fully active locally.
    expect(current().activeState).toBe("active");
  });

  it("an unavailable runtime (Expo Go) is not reported as scheduled", async () => {
    const record = await seed();
    mockAvailability.mockResolvedValue("unavailable");

    await reconcileLocalMedicationNotifications([record]);

    expect(mockReconcile).not.toHaveBeenCalled();
    expect(current().notificationState).toBe("unavailable");
  });

  it("a scheduling failure is persisted as failed, never as scheduled", async () => {
    const record = await seed();
    mockAvailability.mockResolvedValue("available");
    mockReconcile.mockRejectedValue(new Error("os rejected"));

    await reconcileLocalMedicationNotifications([record]);

    expect(current().notificationState).toBe("failed");
  });
});
