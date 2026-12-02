import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTreatmentPlanStore } from "./treatmentPlanStore";
import { STORAGE_KEYS } from "@/src/lib/storage/keys";

describe("treatmentPlanStore", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useTreatmentPlanStore.getState().resetForTests();
  });

  it("hydrates empty plans by default", async () => {
    await useTreatmentPlanStore.getState().hydrate();
    expect(useTreatmentPlanStore.getState().plans).toEqual([]);
    expect(useTreatmentPlanStore.getState().hydrated).toBe(true);
  });

  it("adds a new treatment plan and saves to AsyncStorage", async () => {
    const item = await useTreatmentPlanStore.getState().addPlan({
      id: "plan-1",
      sectionId: "measurement",
      title: "فشار خون",
      unitCode: "mmHg",
      scheduleLabel: "روزانه، ۰۸:۰۰",
      pattern: "daily",
      times: ["08:00"],
    });

    expect(item.title).toBe("فشار خون");
    expect(useTreatmentPlanStore.getState().plans).toHaveLength(1);
    expect(useTreatmentPlanStore.getState().plans[0].title).toBe("فشار خون");

    const raw = await AsyncStorage.getItem(STORAGE_KEYS.TREATMENT_PLANS);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw!)).toHaveLength(1);
  });

  it("updates existing plan with identical title in the same section", async () => {
    await useTreatmentPlanStore.getState().addPlan({
      id: "plan-1",
      sectionId: "measurement",
      title: "فشار خون",
      unitCode: "mmHg",
      scheduleLabel: "روزانه، ۰۸:۰۰",
    });

    await useTreatmentPlanStore.getState().addPlan({
      id: "plan-2",
      sectionId: "measurement",
      title: "فشار خون",
      unitCode: "mmHg",
      scheduleLabel: "روزانه، ۱۰:۰۰",
    });

    expect(useTreatmentPlanStore.getState().plans).toHaveLength(1);
    expect(useTreatmentPlanStore.getState().plans[0].scheduleLabel).toBe(
      "روزانه، ۱۰:۰۰",
    );
  });

  it("removes a plan by id", async () => {
    await useTreatmentPlanStore.getState().addPlan({
      id: "plan-1",
      sectionId: "activities",
      title: "پیاده‌روی",
    });

    await useTreatmentPlanStore.getState().removePlan("plan-1");
    expect(useTreatmentPlanStore.getState().plans).toHaveLength(0);
  });
});
