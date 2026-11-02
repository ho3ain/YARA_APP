/**
 * Medication wizard store — state persistence semantics.
 *
 * The wizard's screens live and die as the user navigates, but the draft
 * must SURVIVE: back navigation, the caregiver round-trip (AddCaregiver
 * screen push/pop), and re-entry all find their fields intact.
 */
import { useMedicationWizardStore } from "./medicationWizardStore";

const MED = {
  medicationId: "med-1",
  medicationName: "متفورمین",
  isCustom: false,
  unitLabel: "قرص",
  doseQuantity: 1,
};

beforeEach(() => {
  useMedicationWizardStore.getState().resetWizard();
});

describe("medicationWizardStore", () => {
  it("startWizard seeds the medication and resets everything else", () => {
    const s = useMedicationWizardStore.getState();

    s.startWizard(MED);

    const draft = useMedicationWizardStore.getState().draft;
    expect(draft.medication).toMatchObject({
      medicationId: "med-1",
      medicationName: "متفورمین",
      isCustom: false,
    });
    expect(draft.frequencyMode).toBeNull();
    expect(draft.times).toEqual([]);
    expect(draft.inventory.enabled).toBe(false);
    expect(useMedicationWizardStore.getState().isRunning).toBe(true);
  });

  it("keeps all fields across simulated back navigation (screens unmount, store persists)", () => {
    const s = useMedicationWizardStore.getState();
    s.startWizard(MED);
    s.setRecipient({ patientId: undefined, name: "من", isSelf: true });
    s.setFrequencyMode("advanced");
    s.setAdvancedKind("cyclic");
    s.setCyclic({ onDays: 20, offDays: 10 });
    s.setStartDate("2026-09-01");
    s.setTimes(["09:00"]);

    // ...user goes back to the frequency screen, then forward again...
    // (navigation itself never touches the store)
    const afterBack = useMedicationWizardStore.getState().draft;
    expect(afterBack.frequencyMode).toBe("advanced");
    expect(afterBack.cyclic).toEqual({ onDays: 20, offDays: 10 });
    expect(afterBack.startDate).toBe("2026-09-01");
    expect(afterBack.times).toEqual(["09:00"]);

    // ...and the medication selection survived too
    expect(afterBack.medication?.medicationName).toBe("متفورمین");
  });

  it("keeps the draft when returning from the caregiver flow", () => {
    const s = useMedicationWizardStore.getState();
    s.startWizard(MED);
    s.setFrequencyMode("twiceDaily");
    s.setTimes(["09:00", "21:00"]);

    // leave to add a caregiver (screen pushed), come back with a recipient
    const s2 = useMedicationWizardStore.getState();
    s2.setRecipient({
      patientId: "patient-uuid",
      name: "مادر",
      isSelf: false,
    });

    const draft = useMedicationWizardStore.getState().draft;
    expect(draft.recipient).toEqual({
      patientId: "patient-uuid",
      name: "مادر",
      isSelf: false,
    });
    // earlier selections intact
    expect(draft.frequencyMode).toBe("twiceDaily");
    expect(draft.times).toEqual(["09:00", "21:00"]);
    expect(draft.medication?.medicationId).toBe("med-1");
  });

  it("choosing a non-advanced mode clears a stale advanced selection", () => {
    const s = useMedicationWizardStore.getState();
    s.startWizard(MED);
    s.setFrequencyMode("advanced");
    s.setAdvancedKind("interval");
    s.setInterval({ unit: "hour", value: 8 });

    s.setFrequencyMode("onceDaily");

    const draft = useMedicationWizardStore.getState().draft;
    expect(draft.frequencyMode).toBe("onceDaily");
    expect(draft.advancedKind).toBeNull();
  });

  it("setAdvancedKind implies the advanced frequency mode", () => {
    const s = useMedicationWizardStore.getState();
    s.startWizard(MED);
    s.setAdvancedKind("multipleTimes");
    expect(useMedicationWizardStore.getState().draft.frequencyMode).toBe(
      "advanced",
    );
  });

  it("pattern changes trim stale dose times to the new pattern's slots", () => {
    const s = useMedicationWizardStore.getState();
    s.startWizard(MED);
    s.setFrequencyMode("twiceDaily");
    s.setTimes(["09:00", "21:00"]);

    s.setFrequencyMode("onceDaily");
    expect(useMedicationWizardStore.getState().draft.times).toEqual(["09:00"]);

    s.setFrequencyMode("asNeeded");
    expect(useMedicationWizardStore.getState().draft.times).toEqual([]);

    // Reducing a multiple-times count trims immediately, in entered order.
    s.setMultipleTimes({ timesCount: 4 });
    s.setTimes(["06:00", "10:00", "14:00", "18:00"]);
    s.setMultipleTimes({ timesCount: 3 });
    expect(useMedicationWizardStore.getState().draft.times).toEqual([
      "06:00",
      "10:00",
      "14:00",
    ]);
  });

  it("writing an advanced config selects that card (no filled-but-inactive state)", () => {
    const s = useMedicationWizardStore.getState();
    s.startWizard(MED);
    s.setCyclic({ onDays: 21, offDays: 7 });
    const draft = useMedicationWizardStore.getState().draft;
    expect(draft.frequencyMode).toBe("advanced");
    expect(draft.advancedKind).toBe("cyclic");
  });

  it("setTimes densifies sparse slots into explicit missing values", () => {
    const s = useMedicationWizardStore.getState();
    s.startWizard(MED);
    const sparse: string[] = [];
    sparse[1] = "21:00";
    s.setTimes(sparse);
    expect(useMedicationWizardStore.getState().draft.times).toEqual([
      "",
      "21:00",
    ]);
  });

  it("goToStep tracks the wizard step", () => {
    const s = useMedicationWizardStore.getState();
    s.startWizard(MED);
    s.goToStep(5);
    expect(useMedicationWizardStore.getState().draft.step).toBe(5);
  });

  it("resetWizard clears the whole draft and stops the run", () => {
    const s = useMedicationWizardStore.getState();
    s.startWizard(MED);
    s.setFrequencyMode("asNeeded");
    s.resetWizard();

    const state = useMedicationWizardStore.getState();
    expect(state.isRunning).toBe(false);
    expect(state.draft.medication).toBeNull();
    expect(state.draft.frequencyMode).toBeNull();
    expect(state.draft.step).toBe(1);
  });
});

describe("inventory defaults", () => {
  it("initializes new drafts with 30 and 7, without replacing existing inventory when editing", () => {
    const store = useMedicationWizardStore.getState();
    store.startWizard({ medicationName: "دارو", isCustom: true });
    expect(useMedicationWizardStore.getState().draft.inventory).toEqual({ enabled: false, currentQuantity: 30, lowStockThreshold: 7, lowStockThresholdIsDefault: true });
    const draft = { ...useMedicationWizardStore.getState().draft, inventory: { enabled: true, currentQuantity: 4, lowStockThreshold: 2 } };
    useMedicationWizardStore.getState().loadDraftForLocalReminder("saved", draft);
    expect(useMedicationWizardStore.getState().draft.inventory).toEqual({ ...draft.inventory, lowStockThresholdWasEdited: false, lowStockThresholdBaseline: draft.inventory.lowStockThreshold });
  });
});
