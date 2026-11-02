/**
 * Server -> local adoption: only an unambiguous, wizard-expressible plan is
 * adopted; the timezone comes from the backend preview; refresh never
 * overwrites pending local work.
 */
import type {
  MedicationPlanResponse,
  PatientMedicationResponse,
} from "@/src/lib/api/endpoints/medication";

import {
  adoptServerMedication,
  buildDraftFromServerMedication,
  parseQuantityPerDose,
  refreshLocalMedicationFromServer,
  type MedicationAdoptionApi,
} from "./localMedicationAdoption";
import { getLocalMedicationManagement } from "./localMedicationManagement";
import {
  setLocalMedicationReminderStorageForTests,
  useLocalMedicationReminderStore,
  type LocalReminderStorage,
} from "./localMedicationReminderStore";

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

const PM: PatientMedicationResponse = {
  patient_medication_id: "pm-1",
  client_id: null,
  patient_id: "patient-1",
  medication_id: "med-1",
  custom_name: null,
  is_active: true,
  condition_state: "PREFER_NOT_TO_SAY",
  condition_id: null,
  condition_custom: null,
  intake_advice: "همراه غذا",
  critical_reminder_enabled: true,
  medication: { medication_id: "med-1", name: "متفورمین", generic_name: "Metformin" },
  created_at: "2026-09-01T00:00:00Z",
  updated_at: "2026-09-01T00:00:00Z",
};

const PLAN: MedicationPlanResponse = {
  plan_id: "plan-1",
  client_id: null,
  patient_medication_id: "pm-1",
  start_date: "2026-09-01",
  end_date: "2026-12-31",
  plan_type: "twice_daily",
  frequency_count: null,
  frequency_unit: null,
  specific_days: null,
  time_of_day: ["09:00:00", "21:00:00"],
  weekend_days: ["5"],
  weekend_time_of_day: ["11:00:00", "23:00:00"],
  cycle_on_days: null,
  cycle_off_days: null,
  condition: null,
  quantity_per_dose: "0.5 قرص",
  created_at: "2026-09-01T00:00:00Z",
  updated_at: "2026-09-01T00:00:00Z",
};

test("adopts a thirty-minute server plan as half an hour without changing it", () => {
  const plan = { ...PLAN, plan_type: "interval", frequency_count: 30, frequency_unit: "minute", time_of_day: ["09:00:00"], weekend_days: null, weekend_time_of_day: null } as MedicationPlanResponse;
  expect(buildDraftFromServerMedication(PM, plan, { name: "خودم", isSelf: true }, null)?.interval).toEqual({ unit: "hour", value: 0.5 });
});

function fakeApi(
  overrides: Partial<MedicationAdoptionApi> = {},
): MedicationAdoptionApi {
  return {
    listMedicationPlans: jest.fn(async () => [PLAN]),
    getPatientMedication: jest.fn(async () => PM),
    getMedicationInventory: jest.fn(async () => {
      throw Object.assign(new Error("not found"), { status: 404 });
    }),
    listMedicationInventoryEvents: jest.fn(async () => []),
    previewMedicationSchedule: jest.fn(async () => ({
      timezone: "Asia/Tehran",
      doses: [],
    })),
    ...overrides,
  };
}

beforeEach(() => {
  setLocalMedicationReminderStorageForTests(memoryStorage());
  useLocalMedicationReminderStore.getState().resetInMemoryForTests();
});

afterAll(() => setLocalMedicationReminderStorageForTests(null));

describe("parseQuantityPerDose", () => {
  it("parses fractional and localized dose strings", () => {
    expect(parseQuantityPerDose("0.5 قرص")).toEqual({
      doseQuantity: 0.5,
      unitLabel: "قرص",
    });
    expect(parseQuantityPerDose("۲ قرص")).toEqual({
      doseQuantity: 2,
      unitLabel: "قرص",
    });
    expect(parseQuantityPerDose("یک قرص")).toEqual({});
    expect(parseQuantityPerDose(null)).toEqual({});
  });
});

describe("buildDraftFromServerMedication", () => {
  it("rebuilds times, weekend override, end date and dose", () => {
    const draft = buildDraftFromServerMedication(
      PM,
      PLAN,
      { name: "من", isSelf: true },
      null,
    );
    expect(draft).not.toBeNull();
    expect(draft!.frequencyMode).toBe("twiceDaily");
    expect(draft!.times).toEqual(["09:00", "21:00"]);
    expect(draft!.endDate).toBe("2026-12-31");
    expect(draft!.weekendOverride).toEqual({
      enabled: true,
      days: ["5"],
      timesCount: 2,
    });
    expect(draft!.weekendTimes).toEqual(["11:00", "23:00"]);
    expect(draft!.medication?.doseQuantity).toBe(0.5);
  });

  it("rejects plan shapes the wizard cannot faithfully express", () => {
    expect(
      buildDraftFromServerMedication(
        PM,
        { ...PLAN, plan_type: "weekly" },
        { name: "من", isSelf: true },
        null,
      ),
    ).toBeNull();
    expect(
      buildDraftFromServerMedication(
        PM,
        { ...PLAN, weekend_time_of_day: null },
        { name: "من", isSelf: true },
        null,
      ),
    ).toBeNull();
    expect(
      buildDraftFromServerMedication(
        PM,
        {
          ...PLAN,
          plan_type: "interval",
          frequency_count: 2,
          frequency_unit: "week",
          time_of_day: ["09:00:00"],
          weekend_days: null,
          weekend_time_of_day: null,
        },
        { name: "من", isSelf: true },
        null,
      ),
    ).toBeNull();
  });
});

describe("adoptServerMedication", () => {
  it("adopts exactly one plan into a synced local record with management state", async () => {
    const outcome = await adoptServerMedication({
      pm: PM,
      patientId: "patient-1",
      ownerUserId: "user-1",
      recipient: { name: "من", isSelf: true },
      api: fakeApi(),
    });
    expect(outcome.status).toBe("adopted");
    if (outcome.status !== "adopted") return;
    const record = outcome.record;
    expect(record.server).toMatchObject({
      patientMedicationId: "pm-1",
      planId: "plan-1",
    });
    expect(record.syncState).toBe("synced");
    expect(record.timezone).toBe("Asia/Tehran");
    const management = getLocalMedicationManagement(record);
    expect(management.intakeAdvice).toBe("همراه غذا");
    expect(management.criticalReminderEnabled).toBe(true);
    expect(
      useLocalMedicationReminderStore.getState().records,
    ).toHaveLength(1);
  });

  it("recreates new saved appearance choices on another device", async () => {
    const outcome = await adoptServerMedication({
      pm: { ...PM, appearance_icon: "other_leaf", appearance_color: "no_color" },
      patientId: "patient-1",
      ownerUserId: "user-1",
      recipient: { name: "من", isSelf: true },
      api: fakeApi(),
    });
    expect(outcome.status).toBe("adopted");
    if (outcome.status !== "adopted") throw new Error("adoption failed");
    expect(getLocalMedicationManagement(outcome.record)).toMatchObject({
      appearanceIcon: "other_leaf",
      appearanceColor: "no_color",
    });
  });

  it("refuses to guess among multiple plans and persists nothing", async () => {
    const outcome = await adoptServerMedication({
      pm: PM,
      patientId: "patient-1",
      ownerUserId: "user-1",
      recipient: { name: "من", isSelf: true },
      api: fakeApi({
        listMedicationPlans: jest.fn(async () => [
          PLAN,
          { ...PLAN, plan_id: "plan-2" },
        ]),
      }),
    });
    expect(outcome).toEqual({ status: "multiple_plans", count: 2 });
    expect(
      useLocalMedicationReminderStore.getState().records,
    ).toHaveLength(0);
  });

  it("reports no_plan and unsupported_plan without writing a record", async () => {
    const noPlan = await adoptServerMedication({
      pm: PM,
      patientId: "patient-1",
      ownerUserId: "user-1",
      recipient: { name: "من", isSelf: true },
      api: fakeApi({ listMedicationPlans: jest.fn(async () => []) }),
    });
    expect(noPlan.status).toBe("no_plan");

    const unsupported = await adoptServerMedication({
      pm: PM,
      patientId: "patient-1",
      ownerUserId: "user-1",
      recipient: { name: "من", isSelf: true },
      api: fakeApi({
        listMedicationPlans: jest.fn(async () => [
          { ...PLAN, plan_type: "weekly" },
        ]),
      }),
    });
    expect(unsupported.status).toBe("unsupported_plan");
    expect(
      useLocalMedicationReminderStore.getState().records,
    ).toHaveLength(0);
  });
});

describe("refreshLocalMedicationFromServer", () => {
  it("skips a record with pending local work", async () => {
    const outcome = await adoptServerMedication({
      pm: PM,
      patientId: "patient-1",
      ownerUserId: "user-1",
      recipient: { name: "من", isSelf: true },
      api: fakeApi(),
    });
    if (outcome.status !== "adopted") throw new Error("adoption failed");
    const store = useLocalMedicationReminderStore.getState();
    await store.applyManagementUpdate(outcome.record.localId, (current) => ({
      ...current,
      management: {
        ...getLocalMedicationManagement(current),
        intakeAdvice: "تغییر محلی",
      },
    }));
    const api = fakeApi();
    const result = await refreshLocalMedicationFromServer(
      outcome.record.localId,
      api,
    );
    expect(result).toBe("skipped_dirty");
    expect(api.getPatientMedication).not.toHaveBeenCalled();
    const after = useLocalMedicationReminderStore.getState().records[0];
    expect(getLocalMedicationManagement(after).intakeAdvice).toBe(
      "تغییر محلی",
    );
  });

  it("retains inactive interval preferences while server current interval wins", async () => {
    const outcome = await adoptServerMedication({ pm: PM, patientId: "patient-1", ownerUserId: "user-1", recipient: { name: "من", isSelf: true }, api: fakeApi() });
    if (outcome.status !== "adopted") throw new Error("adoption failed");
    await useLocalMedicationReminderStore.getState().updateRecord(outcome.record.localId, current => ({ ...current, draft: { ...current.draft, intervalValues: { hour: 8, day: 4, month: 2 } } }));
    const changed = { ...PLAN, plan_type: "interval", frequency_unit: "hour", frequency_count: 12, time_of_day: ["09:00:00"], weekend_days: null, weekend_time_of_day: null } as MedicationPlanResponse;
    const result = await refreshLocalMedicationFromServer(outcome.record.localId, fakeApi({ listMedicationPlans: jest.fn(async () => [changed]) }));
    expect(result).toBe("refreshed");
    const after = useLocalMedicationReminderStore.getState().records[0];
    expect(after.draft.interval).toEqual({ unit: "hour", value: 12 });
    expect(after.draft.intervalValues).toEqual({ hour: 12, day: 4, month: 2 });
  });

  it("refreshes server truth into a clean synced record", async () => {
    const outcome = await adoptServerMedication({
      pm: PM,
      patientId: "patient-1",
      ownerUserId: "user-1",
      recipient: { name: "من", isSelf: true },
      api: fakeApi(),
    });
    if (outcome.status !== "adopted") throw new Error("adoption failed");
    const api = fakeApi({
      getPatientMedication: jest.fn(async () => ({
        ...PM,
        intake_advice: "بعد از غذا",
        appearance_icon: "Syringe",
        appearance_color: "sky",
        updated_at: "2026-09-05T00:00:00Z",
      })),
    });
    const result = await refreshLocalMedicationFromServer(
      outcome.record.localId,
      api,
    );
    expect(result).toBe("refreshed");
    const after = useLocalMedicationReminderStore.getState().records[0];
    expect(getLocalMedicationManagement(after).intakeAdvice).toBe("بعد از غذا");
    expect(getLocalMedicationManagement(after)).toMatchObject({ appearanceIcon: "Syringe", appearanceColor: "sky" });
    expect(after.syncState).toBe("synced");
  });
});
