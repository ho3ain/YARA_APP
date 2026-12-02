import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCustomMeasurementStore } from "./customMeasurementStore";

describe("customMeasurementStore", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useCustomMeasurementStore.getState().resetForTests();
  });

  it("initializes with empty custom measurements and hydrates from AsyncStorage", async () => {
    await useCustomMeasurementStore.getState().hydrate();
    const store = useCustomMeasurementStore.getState();
    expect(store.customMeasurements).toEqual([]);
    expect(store.hydrated).toBe(true);
  });

  it("adds and persists a new custom measurement", async () => {
    const record = await useCustomMeasurementStore.getState().addCustomMeasurement({
      displayName: "تست قند ۲ ساعته",
      unitCode: "mg/dl",
      allowedUnitCodes: ["mg/dl", "mmol/l"],
    });

    expect(record.id).toContain("custom-");
    expect(record.displayName).toBe("تست قند ۲ ساعته");
    expect(record.unitCode).toBe("mg/dl");

    const storeState = useCustomMeasurementStore.getState().customMeasurements;
    expect(storeState).toHaveLength(1);
    expect(storeState[0].displayName).toBe("تست قند ۲ ساعته");

    // Rehydrate fresh instance
    useCustomMeasurementStore.getState().resetForTests();
    await useCustomMeasurementStore.getState().hydrate();
    expect(useCustomMeasurementStore.getState().customMeasurements).toHaveLength(1);
  });

  it("updates existing record when adding with identical name", async () => {
    await useCustomMeasurementStore.getState().addCustomMeasurement({
      displayName: "فشار چشم",
      unitCode: "mmHg",
    });

    await useCustomMeasurementStore.getState().addCustomMeasurement({
      displayName: "فشار چشم",
      unitCode: "%",
    });

    const storeState = useCustomMeasurementStore.getState().customMeasurements;
    expect(storeState).toHaveLength(1);
    expect(storeState[0].unitCode).toBe("%");
  });

  it("removes a custom measurement by id", async () => {
    const record = await useCustomMeasurementStore.getState().addCustomMeasurement({
      displayName: "شمارش گام روزانه",
      unitCode: "steps",
    });

    expect(useCustomMeasurementStore.getState().customMeasurements).toHaveLength(1);

    await useCustomMeasurementStore.getState().removeCustomMeasurement(record.id);
    expect(useCustomMeasurementStore.getState().customMeasurements).toHaveLength(0);
  });
});
