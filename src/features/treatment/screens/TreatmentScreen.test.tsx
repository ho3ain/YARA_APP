/**
 * Treatment hub — the redesigned screen contract.
 *
 * Locks what the redesign promises: no settings/hamburger in the header, one
 * centred title, four borderless disclosures, the dashed "add" invite when a
 * section is empty, the three-line medication card fed by real plan/inventory
 * reads, and a floating add action that opens the section chooser. Anything the
 * server has not returned is printed as unknown — never invented.
 */
import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react-native";

import { TreatmentHomeScreen } from "./TreatmentScreen";
import { useTreatmentPlanStore } from "../state/treatmentPlanStore";

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  // `src/navigation/navigationRef.ts` builds a container ref at import time, and
  // the summary card's «مشاهده وضعیت کامل درمان» goes through it.
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: jest.fn(),
    getCurrentRoute: () => undefined,
    reset: () => {},
    addListener: () => () => {},
  }),
}));

jest.mock("@/src/theme/useAppTheme", () => ({
  // Required lazily: a hoisted jest.mock factory cannot close over an import.
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

// The canonical Sheet is a modal with a Reanimated entrance; the contract under
// test is "the chooser is reachable and routes", not the animation.
jest.mock("@/src/components/ui/Sheet", () => {
  const { View } = jest.requireActual("react-native") as typeof import("react-native");
  return {
    Sheet: ({
      visible,
      children,
    }: {
      visible: boolean;
      children: React.ReactNode;
    }) => (visible ? <View testID="add-sheet">{children}</View> : null),
  };
});

jest.mock("@/src/app/state/accountStore", () => ({
  useAccountStore: (selector: (state: any) => unknown) =>
    selector({ activePerson: { id: "patient-1" } }),
}));

jest.mock("@/src/app/state/authStore", () => ({
  useAuthStore: (selector: (state: any) => unknown) =>
    selector({ user: { user_id: "user-1" } }),
}));

const mockHydrate = jest.fn(async () => undefined);
let mockLocalRecords: any[] = [];
jest.mock("@/src/features/reminder/local/localMedicationReminderStore", () => ({
  useLocalMedicationReminderStore: (selector: (state: any) => unknown) =>
    selector({ records: mockLocalRecords, hydrate: mockHydrate }),
  selectLocalMedicationReminders: (records: any[]) => records,
}));

jest.mock("@/src/features/reminder/local/localMedicationOccurrenceView", () => ({
  nextLocalOccurrence: () => null,
}));

jest.mock("@/src/features/reminder/local/localMedicationReminderLabels", () => ({
  localScheduleSummary: () => "روزی یک بار",
  localSyncStateLabel: () => "در انتظار همگام‌سازی",
}));

let mockMedications: any = {
  data: [],
  isLoading: false,
  isError: false,
  refetch: jest.fn(),
  hasPatientContext: true,
};
let mockPlans: any = { data: [] };
let mockInventories: any[] = [];
const mockUsePatientMedications = jest.fn((..._args: unknown[]) => mockMedications);
const mockUseMedicationPlans = jest.fn((..._args: unknown[]) => mockPlans);
const mockUseMedicationInventories = jest.fn(
  (..._args: unknown[]) => mockInventories,
);

// The summary card above the sections is its own contract, with its own file
// (`treatmentProgressSection.test.tsx`) and its own Progress-read-model mocks.
// Here it is pinned to a quiet state so these 20 assertions stay about the plan.
jest.mock("../hooks/useTreatmentProgressSummary", () => ({
  useTreatmentProgressSummary: () => ({
    state: "unavailable",
    unavailableReason: "no_profile",
    summary: null,
    subjectName: null,
    errorCopy: null,
    isRefreshing: false,
    refetch: jest.fn(),
  }),
}));

jest.mock("../hooks/useMedications", () => ({
  usePatientMedications: (...args: unknown[]) =>
    mockUsePatientMedications(...args),
  useMedicationPlans: (...args: unknown[]) => mockUseMedicationPlans(...args),
  useMedicationInventories: (...args: unknown[]) =>
    mockUseMedicationInventories(...args),
}));

const medication = {
  patient_medication_id: "pm-1",
  patient_id: "patient-1",
  medication_id: "m-1",
  custom_name: null,
  is_active: true,
  condition_state: "PREFER_NOT_TO_SAY",
  condition_id: null,
  condition_custom: null,
  medication: {
    medication_id: "m-1",
    name: "متوفورمین",
    generic_name: "METFORMIN",
    dosage_form: "TABLET, FILM COATED",
  },
  created_at: "2026-10-01T08:00:00.000Z",
};

const plan = {
  plan_id: "plan-1",
  patient_medication_id: "pm-1",
  start_date: "2026-10-01",
  plan_type: "ONCE_DAILY",
  time_of_day: ["08:00"],
};

beforeEach(() => {
  jest.clearAllMocks();
  mockLocalRecords = [];
  mockMedications = {
    data: [],
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
    hasPatientContext: true,
  };
  mockPlans = { data: [] };
  mockInventories = [];
});

describe("TreatmentHub — header", () => {
  it("renders one centred title and no settings or hamburger control", () => {
    render(<TreatmentHomeScreen />);

    expect(screen.getByText("برنامه درمان")).toBeTruthy();
    expect(screen.getByTestId("treatment-home-header")).toBeTruthy();
    expect(screen.queryByLabelText("تنظیمات درمان")).toBeNull();
    expect(screen.queryByLabelText("منو")).toBeNull();
  });
});

describe("TreatmentHub — four disclosures", () => {
  it("lists exactly the four treatment sections", () => {
    render(<TreatmentHomeScreen />);

    for (const title of [
      "داروها",
      "اندازه‌گیری‌ها",
      "فعالیت‌ها",
      "علائم و حال‌وروحی",
    ]) {
      expect(screen.getByText(title)).toBeTruthy();
    }
    expect(screen.queryByText("حال روحی و علائم")).toBeNull();
  });

  it("starts with the medication section open and the others closed", () => {
    render(<TreatmentHomeScreen />);

    expect(
      screen.getByTestId("treatment-section-medication").children.length,
    ).toBeGreaterThan(1);
    expect(screen.queryByTestId("treatment-empty-activities")).toBeNull();
  });

  it("an opened section is never left clipped to zero height", () => {
    render(<TreatmentHomeScreen />);

    fireEvent.press(screen.getByText("فعالیت‌ها"));

    // The regression this locks: the header toggled, the body stayed 0-high.
    const section = screen.getByTestId("treatment-section-activities");
    const body = within(section).getByTestId("collapse-body", {
      includeHiddenElements: true,
    });
    const flat = Object.assign(
      {},
      ...([body.props.style].flat(3).filter(Boolean) as Record<string, unknown>[]),
    );
    expect(flat.height).not.toBe(0);
    expect(within(section).getByTestId("treatment-empty-activities")).toBeTruthy();
  });

  it("opens and closes a section from its header", () => {
    render(<TreatmentHomeScreen />);

    fireEvent.press(screen.getByText("فعالیت‌ها"));
    expect(screen.getByTestId("treatment-empty-activities")).toBeTruthy();

    fireEvent.press(screen.getByText("فعالیت‌ها"));
    expect(screen.queryByTestId("treatment-empty-activities")).toBeNull();
  });
});

describe("TreatmentHub — empty state", () => {
  it("shows one dashed invite line with the requested copy and no second line", () => {
    render(<TreatmentHomeScreen />);

    const invite = screen.getByTestId("treatment-empty-medication");
    expect(invite).toBeTruthy();
    expect(screen.getByText("هنوز چیزی اضافه نکرده‌اید!")).toBeTruthy();
    expect(screen.getByLabelText("افزودن اولین دارو")).toBeTruthy();

    // The box carries the copy and the section's own glyph — nothing else.
    // An explainer line under it was removed by the design; it must not return.
    expect(screen.queryByText(/اولین دارو را با برنامهٔ مصرفش/)).toBeNull();
    expect(screen.queryByText(/برای شروع، یک علامت انتخاب کنید/)).toBeNull();
  });

  it("routes the empty invite of each section to that section's add flow", () => {
    render(<TreatmentHomeScreen />);

    fireEvent.press(screen.getByText("اندازه‌گیری‌ها"));
    fireEvent.press(screen.getByLabelText("افزودن مورد به اندازه‌گیری‌ها"));
    expect(mockNav.navigate).toHaveBeenCalledWith(
      "Treatment.SelectMeasurement",
    );

    fireEvent.press(screen.getByText("فعالیت‌ها"));
    fireEvent.press(screen.getByLabelText("افزودن مورد به فعالیت‌ها"));
    expect(mockNav.navigate).toHaveBeenLastCalledWith("Treatment.SelectActivity");

    fireEvent.press(screen.getByText("علائم و حال‌وروحی"));
    fireEvent.press(screen.getByLabelText("افزودن مورد به علائم و حال‌وروحی"));
    expect(mockNav.navigate).toHaveBeenLastCalledWith("Treatment.SymptomRecipient");
  });

  it("does not offer manual symptom entry in the treatment section", () => {
    render(<TreatmentHomeScreen />);
    fireEvent.press(screen.getByText("علائم و حال‌وروحی"));
    expect(screen.queryByLabelText("ثبت دستی حال و علائم")).toBeNull();
  });
});

describe("TreatmentHub — recorded medication card", () => {
  beforeEach(() => {
    mockMedications = {
      ...mockMedications,
      data: [medication],
    };
    mockPlans = { data: [plan] };
    mockInventories = [
      {
        data: { remaining_count: 29, refill_threshold: 5 },
        isError: false,
      },
    ];
  });

  it("shows name, schedule and remaining stock on three lines", () => {
    render(<TreatmentHomeScreen />);

    expect(screen.getByTestId("treatment-medication-pm-1")).toBeTruthy();
    expect(screen.getByText("متوفورمین")).toBeTruthy();
    expect(screen.getByText("روزانه، ۰۸:۰۰ صبح")).toBeTruthy();
    expect(screen.getByText("۲۹ قرص باقی‌مانده")).toBeTruthy();
    // The reminder shortcut lives on the stock line.
    expect(screen.getByLabelText("یادآور متوفورمین")).toBeTruthy();
  });

  it("asks for plans and stock only through the real read models", () => {
    render(<TreatmentHomeScreen />);

    expect(mockUseMedicationPlans).toHaveBeenCalledWith("patient-1", {
      enabled: true,
    });
    expect(mockUseMedicationInventories).toHaveBeenCalledWith(
      "patient-1",
      ["pm-1"],
      { enabled: true },
    );
  });

  it("says the stock is unknown instead of printing a fabricated zero", () => {
    mockInventories = [{ data: undefined, isError: true }];
    render(<TreatmentHomeScreen />);

    expect(screen.getByText("موجودی نامشخص")).toBeTruthy();
    expect(screen.queryByText("۰ قرص باقی‌مانده")).toBeNull();
  });

  it("says the medication has no schedule when the server returned no plan", () => {
    mockPlans = { data: [] };
    render(<TreatmentHomeScreen />);

    expect(screen.getByText("بدون برنامهٔ مصرف")).toBeTruthy();
  });

  it("opens the medication detail from the card and the reminder from the alarm icon", () => {
    render(<TreatmentHomeScreen />);

    fireEvent.press(screen.getByTestId("treatment-medication-pm-1"));
    expect(mockNav.navigate).toHaveBeenCalledWith("Treatment.ItemDetail", {
      sectionId: "medication",
      itemId: "pm-1",
    });

    mockNav.navigate.mockClear();
    fireEvent.press(screen.getByLabelText("یادآور متوفورمین"));
    // No local record for this medication yet, so the detail (where the
    // reminder lives) is the honest destination.
    expect(mockNav.navigate).toHaveBeenCalledWith("Treatment.ItemDetail", {
      sectionId: "medication",
      itemId: "pm-1",
    });
  });

  it("opens reminder settings directly when the medication has a local record", () => {
    mockMedications = { ...mockMedications, data: [] };
    mockLocalRecords = [
      {
        localId: "local-1",
        ownerUserId: "user-1",
        subjectPatientId: "patient-1",
        isSelfRecipient: false,
        medicationName: "ویتامین د",
        activeState: "active",
        server: { patientMedicationId: "pm-local" },
        draft: { frequencyMode: "onceDaily" },
        createdAt: "2026-10-02T08:00:00.000Z",
      },
    ];
    render(<TreatmentHomeScreen />);

    fireEvent.press(screen.getByLabelText("یادآور ویتامین د"));
    expect(mockNav.navigate).toHaveBeenCalledWith(
      "Treatment.MedicationReminderSettings",
      { localId: "local-1" },
    );
  });

  it("keeps the schedule line honest while the plans are still loading", () => {
    mockPlans = { data: undefined };
    mockInventories = [];
    render(<TreatmentHomeScreen />);

    expect(screen.getByText("بدون برنامهٔ مصرف")).toBeTruthy();
    expect(screen.getByText("موجودی نامشخص")).toBeTruthy();
  });

  it("renders custom appearance glyph on medication card", () => {
    mockMedications = {
      ...mockMedications,
      data: [
        {
          ...medication,
          custom_name: "متفورمین سفارشی",
          appearance_icon: "tablet_round",
          appearance_color: "rose",
        },
      ],
    };
    const { getByTestId } = render(<TreatmentHomeScreen />);
    expect(
      getByTestId("medication-glyph-tablet_round", {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();
  });

  it("shows local inventory count when available in local draft or management", () => {
    mockMedications = { ...mockMedications, data: [] };
    mockLocalRecords = [
      {
        localId: "local-2",
        ownerUserId: "user-1",
        subjectPatientId: "patient-1",
        isSelfRecipient: false,
        medicationName: "لووتیروکسین",
        activeState: "active",
        server: {},
        draft: {
          frequencyMode: "onceDaily",
          medication: { dosageForm: "TABLET" },
          inventory: { currentQuantity: 50, refillThreshold: 10 },
        },
        createdAt: "2026-10-02T08:00:00.000Z",
      },
    ];
    render(<TreatmentHomeScreen />);

    expect(screen.getByText("لووتیروکسین")).toBeTruthy();
    expect(screen.getByText("۵۰ قرص باقی‌مانده")).toBeTruthy();
  });
});

describe("TreatmentHub — loading and failure", () => {
  it("shows a spinner inside the section while medications load", () => {
    mockMedications = { ...mockMedications, isLoading: true, data: undefined };
    render(<TreatmentHomeScreen />);

    expect(screen.queryByTestId("treatment-empty-medication")).toBeNull();
    // The header and the other sections stay usable while the list loads.
    expect(screen.getByText("برنامه درمان")).toBeTruthy();
  });

  it("offers a real retry when the medication list fails", () => {
    const refetch = jest.fn();
    mockMedications = {
      ...mockMedications,
      isError: true,
      data: undefined,
      refetch,
    };
    render(<TreatmentHomeScreen />);

    fireEvent.press(screen.getByLabelText("تلاش مجدد"));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe("TreatmentHub — floating add action", () => {
  it("is always present and opens the section chooser", () => {
    render(<TreatmentHomeScreen />);

    expect(screen.queryByTestId("add-sheet")).toBeNull();
    fireEvent.press(screen.getByLabelText("افزودن مورد جدید به برنامهٔ درمان"));

    expect(screen.getByTestId("add-sheet")).toBeTruthy();
    expect(screen.getByLabelText("افزودن در داروها")).toBeTruthy();
    expect(screen.getByLabelText("افزودن در اندازه‌گیری‌ها")).toBeTruthy();
    expect(screen.getByLabelText("افزودن در فعالیت‌ها")).toBeTruthy();
    expect(screen.getByLabelText("افزودن در علائم و حال‌وروحی")).toBeTruthy();
  });

  it("is a four-row chooser with no question line and no cancel row", () => {
    render(<TreatmentHomeScreen />);

    fireEvent.press(screen.getByTestId("treatment-add-fab"));

    for (const title of ["داروها", "اندازه‌گیری‌ها", "فعالیت‌ها", "علائم و حال‌وروحی"]) {
      expect(screen.getAllByText(title).length).toBeGreaterThan(0);
    }
    // Both were removed by the product: the rows are the whole surface.
    expect(screen.queryByText("چه چیزی را اضافه می‌کنید؟")).toBeNull();
    expect(screen.queryByLabelText("انصراف")).toBeNull();
  });

  it("starts the chosen flow and closes the chooser", () => {
    render(<TreatmentHomeScreen />);

    fireEvent.press(screen.getByLabelText("افزودن مورد جدید به برنامهٔ درمان"));
    fireEvent.press(screen.getByLabelText("افزودن در داروها"));

    expect(mockNav.navigate).toHaveBeenCalledWith("Treatment.SelectMedication");
    expect(screen.queryByTestId("add-sheet")).toBeNull();
  });
});

describe("TreatmentHub — measurement, activity, and mood cards", () => {
  beforeEach(() => {
    useTreatmentPlanStore.setState({
      plans: [
        {
          id: "m-1",
          sectionId: "measurement",
          title: "قند خون ناشتا",
          unitCode: "mg/dL",
          scheduleLabel: "روزانه، ۰۸:۰۰",
          createdAt: "2026-11-01T08:00:00.000Z",
        },
        {
          id: "a-1",
          sectionId: "activities",
          title: "پیاده‌روی روزانه",
          scheduleLabel: "روزانه، ۱۸:۰۰",
          createdAt: "2026-11-01T08:00:00.000Z",
        },
        {
          id: "s-1",
          sectionId: "mood",
          title: "ثبت حال عمومی",
          scheduleLabel: "روزانه، ۲۱:۰۰",
          createdAt: "2026-11-01T08:00:00.000Z",
        },
      ],
      hydrated: true,
    });
  });

  it("renders measurement summary card and count when plans exist", () => {
    render(<TreatmentHomeScreen />);

    fireEvent.press(screen.getByText("اندازه‌گیری‌ها"));
    expect(screen.getByTestId("treatment-measurement-m-1")).toBeTruthy();
    expect(screen.getByText("قند خون ناشتا")).toBeTruthy();
    expect(screen.getByText("واحد: mg/dL")).toBeTruthy();
  });

  it("renders activity summary card when plans exist", () => {
    render(<TreatmentHomeScreen />);

    fireEvent.press(screen.getByText("فعالیت‌ها"));
    expect(screen.getByTestId("treatment-activity-a-1")).toBeTruthy();
    expect(screen.getByText("پیاده‌روی روزانه")).toBeTruthy();
  });

  it("renders mood summary card when plans exist", () => {
    render(<TreatmentHomeScreen />);

    fireEvent.press(screen.getByText("علائم و حال‌وروحی"));
    expect(screen.getByTestId("treatment-mood-s-1")).toBeTruthy();
    expect(screen.getByText("ثبت حال عمومی")).toBeTruthy();
  });
});

