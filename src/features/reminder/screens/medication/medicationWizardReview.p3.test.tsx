/**
 * P3-17/22 — the medication wizard review: the submit CTA is the canonical
 * P1 Button (busy+disabled, no width jump, duplicate-submit impossible) and
 * a REAL backend success fires the confirmation haptic exactly once — an
 * API failure never does (the haptic never lies).
 *
 * Uses the REAL wizard store seeded exactly like medicationWizardScreens.test.
 */
import { lightTheme } from "@/src/theme/light";

let mockCurrentTheme = lightTheme;

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ reset: jest.fn(), goBack: jest.fn(), navigate: jest.fn() }),
}));

jest.mock("@/src/lib/api/endpoints/medication", () => ({
  medicationApi: {
    previewMedicationSchedule: jest.fn().mockResolvedValue({ items: [] }),
    createPatientMedication: jest.fn(),
    createMedicationPlan: jest.fn(),
    createMedicationInventory: jest.fn(),
  },
}));

jest.mock("@/src/lib/haptics", () => ({
  haptics: {
    selection: jest.fn(),
    toggle: jest.fn(),
    sheetSnap: jest.fn(),
    success: jest.fn(),
    error: jest.fn(),
  },
}));

const mockToastShow = jest.fn();
jest.mock("react-native-toast-message", () => ({
  __esModule: true,
  default: { show: (...args: unknown[]) => mockToastShow(...args) },
  show: (...args: unknown[]) => mockToastShow(...args),
}));

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));

import { act, fireEvent, render, waitFor } from "@testing-library/react-native";

import { medicationApi } from "@/src/lib/api/endpoints/medication";
import { haptics } from "@/src/lib/haptics";
import { useMedicationWizardStore } from "../../state/medicationWizardStore";
import {
  createInitialWizardDraft,
  MedicationWizardDraft,
} from "../../types/medicationWizard.types";
import { MedicationWizardReviewScreen } from "./MedicationWizardReviewScreen";

function seedReviewWizard() {
  const draft: MedicationWizardDraft = {
    ...createInitialWizardDraft(),
    medication: {
      medicationId: "med-1",
      medicationName: "متفورمین",
      isCustom: false,
      doseQuantity: 1,
      unitLabel: "قرص",
    },
    recipient: { patientId: undefined, name: "من", isSelf: true },
    frequencyMode: "onceDaily" as never,
    startDate: "2026-09-01",
    times: ["09:00"],
    condition: { state: "PREFER_NOT_TO_SAY" },
    step: "review",
  };
  act(() => {
    const store = useMedicationWizardStore.getState();
    store.startWizard(draft.medication!);
    store.setRecipient(draft.recipient!);
    if (draft.frequencyMode) store.setFrequencyMode(draft.frequencyMode);
    store.setStartDate(draft.startDate!);
    store.setTimes(draft.times);
    store.setCondition(draft.condition);
    store.goToStep(7); // step 7 = review
  });
}

describe("MedicationWizardReview (P3 — submit contract & success haptic)", () => {
  beforeEach(() => {
    mockCurrentTheme = lightTheme;
    jest.clearAllMocks();
    act(() => {
      useMedicationWizardStore.getState().resetWizard();
    });
  });

  it("a real backend success fires the confirmation haptic exactly once", async () => {
    seedReviewWizard();
    (medicationApi.createPatientMedication as jest.Mock).mockResolvedValue({
      patient_medication_id: 9,
    });
    (medicationApi.createMedicationPlan as jest.Mock).mockResolvedValue({});

    const { getByText } = render(<MedicationWizardReviewScreen />);
    fireEvent.press(getByText("ثبت برنامه دارویی"));
    await waitFor(() => {
      expect(medicationApi.createPatientMedication).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(haptics.success).toHaveBeenCalledTimes(1);
    });
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({ type: "success" }),
    );
  });

  it("an API failure fires NO success haptic (it never lies)", async () => {
    seedReviewWizard();
    (medicationApi.createPatientMedication as jest.Mock).mockRejectedValue(
      new Error("network down"),
    );

    const { getByText } = render(<MedicationWizardReviewScreen />);
    fireEvent.press(getByText("ثبت برنامه دارویی"));
    await waitFor(() => {
      expect(medicationApi.createPatientMedication).toHaveBeenCalledTimes(1);
    });
    await new Promise((r) => setTimeout(r, 0));
    expect(haptics.success).not.toHaveBeenCalled();
  });
});
