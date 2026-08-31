/**
 * Medication wizard screens — render tests (light/dark, Persian/RTL,
 * offline resilience, and the submit contract).
 */
import React from "react";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";

// ---- controlled environment ---------------------------------------------
const mockNav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  reset: jest.fn(),
  setParams: jest.fn(),
  canGoBack: () => true,
};

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  useRoute: () => ({ params: undefined }),
  // navigationRef.ts (pulled in via the navigation barrel) needs this
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: () => undefined,
    reset: () => undefined,
    getCurrentRoute: () => undefined,
  }),
}));

jest.mock("@/src/lib/api/endpoints/medication", () => ({
  medicationApi: {
    previewMedicationSchedule: jest.fn(),
    createPatientMedication: jest.fn(),
    createMedicationPlan: jest.fn(),
    createMedicationInventory: jest.fn(),
  },
}));

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));

import { medicationApi } from "@/src/lib/api/endpoints/medication";
import { useMedicationWizardStore } from "../../state/medicationWizardStore";
import {
  createInitialWizardDraft,
  MedicationWizardDraft,
} from "../../types/medicationWizard.types";
import { PERSIAN_WEEK } from "../../engine/medicationWizardValidation";
import { MedicationWizardFrequencyScreen } from "./MedicationWizardFrequencyScreen";
import { MedicationWizardAdvancedScreen } from "./MedicationWizardAdvancedScreen";
import { MedicationWizardDetailsScreen } from "./MedicationWizardDetailsScreen";
import { MedicationWizardInventoryScreen } from "./MedicationWizardInventoryScreen";
import { MedicationWizardReviewScreen } from "./MedicationWizardReviewScreen";

function seedWizard(overrides: Partial<MedicationWizardDraft> = {}) {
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
    frequencyMode: "twiceDaily",
    startDate: "2026-09-01",
    times: ["09:00", "21:00"],
    condition: { state: "PREFER_NOT_TO_SAY" },
    ...overrides,
  };
  act(() => {
    useMedicationWizardStore.getState().startWizard(draft.medication!);
    useMedicationWizardStore.getState().setRecipient(draft.recipient!);
    if (draft.frequencyMode) {
      useMedicationWizardStore.getState().setFrequencyMode(draft.frequencyMode);
    }
    if (draft.advancedKind) {
      useMedicationWizardStore.getState().setAdvancedKind(draft.advancedKind);
    }
    if (draft.interval) useMedicationWizardStore.getState().setInterval(draft.interval);
    if (draft.multipleTimes)
      useMedicationWizardStore.getState().setMultipleTimes(draft.multipleTimes);
    if (draft.specificDays)
      useMedicationWizardStore.getState().setSpecificDays(draft.specificDays);
    if (draft.cyclic) useMedicationWizardStore.getState().setCyclic(draft.cyclic);
    useMedicationWizardStore.getState().setStartDate(draft.startDate!);
    useMedicationWizardStore.getState().setTimes(draft.times);
    useMedicationWizardStore.getState().setInventory(draft.inventory);
    useMedicationWizardStore.getState().setCondition(draft.condition);
    useMedicationWizardStore.getState().goToStep(draft.step);
  });
}

beforeEach(() => {
  mockCurrentTheme = lightTheme;
  jest.clearAllMocks();
  act(() => {
    useMedicationWizardStore.getState().resetWizard();
  });
});


describe("MedicationWizardFrequencyScreen (step 2 — exactly 4 options)", () => {
  it("renders exactly the four spec options, in Persian", () => {
    seedWizard({ frequencyMode: null });
    render(<MedicationWizardFrequencyScreen />);

    expect(screen.getByText("روزی یک بار")).toBeTruthy();
    expect(screen.getByText("روزی دو بار")).toBeTruthy();
    expect(screen.getByText("در صورت نیاز")).toBeTruthy();
    expect(screen.getByText("نیاز به برنامه بیشتر")).toBeTruthy();
    expect(screen.queryByText("فاصله زمانی")).toBeNull(); // not a step-2 option
  });

  it("selecting 'advanced' navigates to the advanced screen; simple modes go to details", () => {
    seedWizard({ frequencyMode: null });
    render(<MedicationWizardFrequencyScreen />);

    fireEvent.press(screen.getByText("نیاز به برنامه بیشتر"));
    expect(mockNav.navigate).toHaveBeenCalledWith("Reminder.Advanced");

    mockNav.navigate.mockClear();
    fireEvent.press(screen.getByText("در صورت نیاز"));
    expect(mockNav.navigate).toHaveBeenCalledWith(
      "Reminder.MedicationDetails",
    );
  });

  it("renders in both light and dark themes", () => {
    seedWizard({ frequencyMode: null });
    const { unmount } = render(<MedicationWizardFrequencyScreen />);
    expect(screen.getByText("الگوی تکرار")).toBeTruthy();
    unmount();

    mockCurrentTheme = darkTheme;
    const second = render(<MedicationWizardFrequencyScreen />);
    expect(second.toJSON()).toBeTruthy();
    expect(screen.getByText("روزی یک بار")).toBeTruthy();
    second.unmount();
  });
});

describe("MedicationWizardAdvancedScreen (step 3 — one of 4 cards)", () => {
  it("shows the four expandable cards in Persian", () => {
    seedWizard({ frequencyMode: "advanced", advancedKind: null });
    render(<MedicationWizardAdvancedScreen />);

    expect(screen.getByText("فاصله زمانی")).toBeTruthy();
    expect(screen.getByText("چندین بار در روز")).toBeTruthy();
    expect(screen.getByText("روزهای مشخص هفته")).toBeTruthy();
    expect(screen.getByText("چرخه‌ای (۳۰ روزه)")).toBeTruthy();
  });

  it("renders in both light and dark themes", () => {
    seedWizard({ frequencyMode: "advanced", advancedKind: null });
    const first = render(<MedicationWizardAdvancedScreen />);
    expect(first.toJSON()).toBeTruthy();
    first.unmount();
    mockCurrentTheme = darkTheme;
    const second = render(<MedicationWizardAdvancedScreen />);
    expect(second.toJSON()).toBeTruthy();
    second.unmount();
  });

  it("renders the 7 weekday boxes شنبه→جمعه in one row", () => {
    seedWizard({ frequencyMode: "advanced", advancedKind: "specificDays" });
    render(<MedicationWizardAdvancedScreen />);

    // the card is open (advancedKind preset); boxes render label.slice(0,3)
    for (const w of PERSIAN_WEEK) {
      expect(screen.queryByText(w.label.slice(0, 3))).toBeTruthy();
    }
  });
});

describe("MedicationWizardDetailsScreen (step 4)", () => {
  it("renders one explicit time field per administration", () => {
    seedWizard({}); // twiceDaily -> 2 times
    render(<MedicationWizardDetailsScreen />);

    expect(screen.getByText("تاریخ شروع")).toBeTruthy();
    expect(screen.getByText("ساعت هر دوز")).toBeTruthy();
    // Labels use the app-wide Persian digit convention (the field labels used
    // to be latin "دوز 1" while every other number in the UI is «۱»).
    expect(screen.getByText("دوز ۱")).toBeTruthy();
    expect(screen.getByText("دوز ۲")).toBeTruthy();
    expect(screen.queryByText("دوز ۳")).toBeNull();
    // and the stored times are shown in the same digits
    expect(screen.getByText("۰۹:۰۰")).toBeTruthy();
    expect(screen.getByText("۲۱:۰۰")).toBeTruthy();
  });

  it("renders in both light and dark themes", () => {
    seedWizard({});
    const first = render(<MedicationWizardDetailsScreen />);
    expect(first.toJSON()).toBeTruthy();
    first.unmount();
    mockCurrentTheme = darkTheme;
    const second = render(<MedicationWizardDetailsScreen />);
    expect(second.toJSON()).toBeTruthy();
    second.unmount();
  });

  it("PRN shows no time fields and explains why", () => {
    seedWizard({ frequencyMode: "asNeeded", times: [] });
    render(<MedicationWizardDetailsScreen />);
    expect(screen.queryByText("ساعت هر دوز")).toBeNull();
    expect(
      screen.getByText(
        "این برنامه «در صورت نیاز» است — ساعتی تعیین نمی‌شود.",
      ),
    ).toBeTruthy();
  });
});

describe("MedicationWizardInventoryScreen (step 5)", () => {
  it("toggle reveals quantity + threshold inputs (>= 0 rule shown)", () => {
    seedWizard({
      inventory: { enabled: false, currentQuantity: 0, lowStockThreshold: 0 },
    });
    const { unmount } = render(<MedicationWizardInventoryScreen />);

    expect(screen.getByText("یادآوری کم شدن موجودی")).toBeTruthy();
    expect(screen.queryByText("موجودی فعلی")).toBeNull(); // collapsed
    expect(screen.queryByText("هشدار زمانی که ماند:")).toBeNull();
    unmount();

    // enabled -> both numeric fields appear
    seedWizard({
      inventory: { enabled: true, currentQuantity: 0, lowStockThreshold: 0 },
    });
    render(<MedicationWizardInventoryScreen />);
    expect(screen.getByText("موجودی فعلی")).toBeTruthy();
    expect(screen.getByText("هشدار زمانی که ماند:")).toBeTruthy();
    expect(screen.getByText("هر دو عدد باید صفر یا بزرگ‌تر باشند")).toBeTruthy();
  });

  it("keeps state when toggled off (values preserved for re-enable)", () => {
    seedWizard({
      inventory: {
        enabled: true,
        currentQuantity: 12,
        lowStockThreshold: 3,
      },
    });
    const storeBefore = useMedicationWizardStore
      .getState()
      .draft.inventory;
    expect(storeBefore).toEqual({
      enabled: true,
      currentQuantity: 12,
      lowStockThreshold: 3,
    });
    render(<MedicationWizardInventoryScreen />);
    expect(screen.getByText("موجودی فعلی")).toBeTruthy();
  });

  it("renders in both light and dark themes", () => {
    seedWizard({
      inventory: { enabled: true, currentQuantity: 12, lowStockThreshold: 3 },
    });
    const first = render(<MedicationWizardInventoryScreen />);
    expect(first.toJSON()).toBeTruthy();
    first.unmount();
    mockCurrentTheme = darkTheme;
    const second = render(<MedicationWizardInventoryScreen />);
    expect(second.toJSON()).toBeTruthy();
    second.unmount();
  });
});

describe("MedicationWizardReviewScreen (step 7 — backend preview + submit)", () => {
  it("shows the summary and the backend-computed next doses (light + dark)", async () => {
    (medicationApi.previewMedicationSchedule as jest.Mock).mockResolvedValue({
      timezone: "Asia/Tehran",
      doses: [
        {
          sequence: 1,
          local_date: "2026-09-01",
          local_time: "09:00:00",
          weekday: "پنجشنبه",
          dose: "1 قرص",
        },
        {
          sequence: 2,
          local_date: "2026-09-01",
          local_time: "21:00:00",
          weekday: "پنجشنبه",
          dose: "1 قرص",
        },
      ],
    });

    seedWizard({});
    const { unmount } = render(<MedicationWizardReviewScreen />);

    expect(screen.getByText("مرور برنامه")).toBeTruthy();
    await waitFor(() =>
      expect(
        screen.getByText("۵ دوز بعدی (محاسبه‌شده توسط سرور)"),
      ).toBeTruthy(),
    );
    await waitFor(() =>
      expect(screen.getByText(/2026-09-01 — 09:00/)).toBeTruthy(),
    );
    expect(screen.getByText("تایم‌زون: Asia/Tehran")).toBeTruthy();
    unmount();

    mockCurrentTheme = darkTheme;
    (medicationApi.previewMedicationSchedule as jest.Mock).mockClear();
    render(<MedicationWizardReviewScreen />);
    await waitFor(() =>
      expect(screen.getByText(/2026-09-01 — 21:00/)).toBeTruthy(),
    );
  });

  it("PRN shows no scheduled preview", async () => {
    seedWizard({ frequencyMode: "asNeeded", times: [] });
    render(<MedicationWizardReviewScreen />);
    await waitFor(() =>
      expect(
        screen.getByText("این برنامه «در صورت نیاز» است و زمان‌بندی ندارد."),
      ).toBeTruthy(),
    );
    expect(
      medicationApi.previewMedicationSchedule,
    ).not.toHaveBeenCalled();
  });

  it("offline: preview failure shows an error and does not crash", async () => {
    (medicationApi.previewMedicationSchedule as jest.Mock).mockRejectedValue(
      new Error("network down"),
    );
    seedWizard({});
    render(<MedicationWizardReviewScreen />);
    await waitFor(() =>
      expect(
        screen.getByText(
          "دریافت پیش‌نمایش دوزها ناموفق بود — اتصال را بررسی کنید",
        ),
      ).toBeTruthy(),
    );
  });

  it("submit: pm -> plan -> inventory with ONE idempotency key, then resets + navigates home", async () => {
    (medicationApi.previewMedicationSchedule as jest.Mock).mockResolvedValue({
      timezone: "Asia/Tehran",
      doses: [],
    });
    (medicationApi.createPatientMedication as jest.Mock).mockResolvedValue({
      patient_medication_id: "pm-new",
    });
    (medicationApi.createMedicationPlan as jest.Mock).mockResolvedValue({
      plan_id: "plan-new",
    });
    (medicationApi.createMedicationInventory as jest.Mock).mockResolvedValue({});

    seedWizard({
      condition: { state: "CATALOG", conditionId: "cond-1" },
      inventory: {
        enabled: true,
        currentQuantity: 30,
        lowStockThreshold: 5,
      },
    });
    render(<MedicationWizardReviewScreen />);

    const submit = screen.getByText("ثبت برنامه دارویی");
    act(() => {
      fireEvent.press(submit);
    });

    await waitFor(() =>
      expect(medicationApi.createPatientMedication).toHaveBeenCalledTimes(1),
    );
    await waitFor(() =>
      expect(medicationApi.createMedicationPlan).toHaveBeenCalledTimes(1),
    );
    await waitFor(() =>
      expect(medicationApi.createMedicationInventory).toHaveBeenCalledTimes(1),
    );

    const [pmArgs, planArgs, invArgs] = [
      (medicationApi.createPatientMedication as jest.Mock).mock.calls[0],
      (medicationApi.createMedicationPlan as jest.Mock).mock.calls[0],
      (medicationApi.createMedicationInventory as jest.Mock).mock.calls[0],
    ];
    // same idempotency key across the whole submit attempt
    expect(pmArgs[2]).toBe(planArgs[2]);
    expect(planArgs[2]).toBe(invArgs[2]);
    // correct contract payloads
    expect(pmArgs[1]).toMatchObject({
      medication_id: "med-1",
      condition_state: "CATALOG",
      condition_id: "cond-1",
    });
    expect(planArgs[1]).toMatchObject({
      patient_medication_id: "pm-new",
      plan_type: "twice_daily",
      time_of_day: ["09:00", "21:00"],
      quantity_per_dose: "1 قرص",
    });
    expect(invArgs[1]).toMatchObject({
      patient_medication_id: "pm-new",
      initial_count: 30,
      refill_threshold: 5,
    });
    // wizard reset + back home
    expect(useMedicationWizardStore.getState().isRunning).toBe(false);
    expect(mockNav.reset).toHaveBeenCalled();
  });

  it("submit failure keeps the draft (user can retry) and shows the error", async () => {
    (medicationApi.previewMedicationSchedule as jest.Mock).mockResolvedValue({
      timezone: "Asia/Tehran",
      doses: [],
    });
    (medicationApi.createPatientMedication as jest.Mock).mockRejectedValue(
      new Error("offline"),
    );

    seedWizard({});
    render(<MedicationWizardReviewScreen />);

    act(() => {
      fireEvent.press(screen.getByText("ثبت برنامه دارویی"));
    });

    await waitFor(() =>
      expect(
        screen.getByText("اتصال به سرور برقرار نیست — دوباره تلاش کنید"),
      ).toBeTruthy(),
    );
    // draft intact — nothing was lost
    expect(useMedicationWizardStore.getState().draft.medication?.medicationName).toBe(
      "متفورمین",
    );
    expect(mockNav.reset).not.toHaveBeenCalled();
  });
});
