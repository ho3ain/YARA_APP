import AsyncStorage from "@react-native-async-storage/async-storage";
import { usePatientInjectionHistoryStore } from "./patientInjectionHistoryStore";

describe("patientInjectionHistoryStore", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    usePatientInjectionHistoryStore.getState().resetForTests();
  });

  it("records an injection event and persists it in patient history", async () => {
    const store = usePatientInjectionHistoryStore.getState();
    const created = await store.recordInjection({
      patientId: "patient-1",
      siteId: "abdomen_right_upper",
      medicationName: "انسولین لانتوس",
      injectedAt: "2026-11-09T08:00:00Z",
      dose: "10 واحد",
      occurrenceId: "occ-123",
    });

    expect(created.id).toBeTruthy();
    expect(created.siteId).toBe("abdomen_right_upper");

    const injections = store.getInjectionsForPatient("patient-1");
    expect(injections.length).toBe(1);
    expect(injections[0].medicationName).toBe("انسولین لانتوس");
  });

  it("shares injection history across multiple injectable medications for the same patient", async () => {
    const store = usePatientInjectionHistoryStore.getState();
    await store.recordInjection({
      patientId: "patient-1",
      siteId: "abdomen_right_upper",
      medicationName: "انسولین نوورپید",
      injectedAt: "2026-11-05T08:00:00Z",
      occurrenceId: "occ-1",
    });
    await store.recordInjection({
      patientId: "patient-1",
      siteId: "thigh_left_front",
      medicationName: "آمپول ب کمپلکس",
      injectedAt: "2026-11-08T10:00:00Z",
      occurrenceId: "occ-2",
    });

    const statusAbdomen = store.getSiteStatus(
      "abdomen_right_upper",
      "patient-1",
      new Date("2026-11-09T12:00:00Z"),
    );
    expect(statusAbdomen.daysAgo).toBe(4);
    expect(statusAbdomen.category).toBe("recent");
    expect(statusAbdomen.lastMedicationName).toBe("انسولین نوورپید");

    const statusThigh = store.getSiteStatus(
      "thigh_left_front",
      "patient-1",
      new Date("2026-11-09T12:00:00Z"),
    );
    expect(statusThigh.daysAgo).toBe(1);
    expect(statusThigh.isLastInjectedSite).toBe(true);

    const lastGlobal = store.getLastInjectedSite("patient-1");
    expect(lastGlobal?.siteId).toBe("thigh_left_front");
  });

  it("removes injection event by occurrenceId upon void/undo", async () => {
    const store = usePatientInjectionHistoryStore.getState();
    await store.recordInjection({
      patientId: "patient-1",
      siteId: "arm_right_front",
      medicationName: "پنی‌سیلین",
      injectedAt: "2026-11-09T09:00:00Z",
      occurrenceId: "occ-void-me",
    });

    expect(store.getInjectionsForPatient("patient-1").length).toBe(1);

    await store.removeInjectionByOccurrence("occ-void-me");
    expect(store.getInjectionsForPatient("patient-1").length).toBe(0);
  });
});
