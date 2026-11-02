/**
 * Medication management screens — the four-card detail hub and the focused
 * editors operating on a real durable local record while offline.
 */
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import React from "react";
import { StyleSheet } from "react-native";

import type { PatientMedicationResponse } from "@/src/lib/api/endpoints/medication";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAuthStore } from "@/src/app/state/authStore";
import { getLocalMedicationManagement } from "@/src/features/reminder/local/localMedicationManagement";
import {
  buildLocalMedicationReminderRecord,
  setLocalMedicationReminderStorageForTests,
  useLocalMedicationReminderStore,
  type LocalReminderStorage,
} from "@/src/features/reminder/local/localMedicationReminderStore";
import { MedicationWizardInventoryScreen } from "@/src/features/reminder/screens/medication/MedicationWizardInventoryScreen";
import { useMedicationWizardStore } from "@/src/features/reminder/state/medicationWizardStore";
import {
  createInitialWizardDraft,
  type MedicationWizardDraft,
} from "@/src/features/reminder/types/medicationWizard.types";
import { Routes } from "@/src/navigation/routes";

import { MedicationDetailScreen } from "../MedicationDetailScreen";
import { MedicationIntakeAdviceScreen } from "./MedicationIntakeAdviceScreen";
import { MedicationInventoryManagementScreen } from "./MedicationInventoryManagementScreen";
import { MedicationReminderSettingsScreen } from "./MedicationReminderSettingsScreen";

const LOCAL_ID = "11111111-1111-4111-8111-111111111111";
const mockNav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
  getParent: () => ({ setOptions: jest.fn() }),
  canGoBack: () => true,
};
let mockRouteParams: Record<string, unknown> = { localId: LOCAL_ID };
let mockPatientMedications: PatientMedicationResponse[] = [];

jest.mock("@react-navigation/native", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ReactLib = require("react");
  return {
    useNavigation: () => mockNav,
    useRoute: () => ({ params: mockRouteParams }),
    useFocusEffect: (cb: () => void | (() => void)) => {
      ReactLib.useEffect(() => cb(), []);
    },
    createNavigationContainerRef: () => ({
      isReady: () => true,
      navigate: () => undefined,
      reset: () => undefined,
      getCurrentRoute: () => undefined,
    }),
  };
});

jest.mock("@/src/theme/useAppTheme", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { lightTheme } = require("@/src/theme/light");
  return { useAppTheme: () => lightTheme };
});

jest.mock("@/src/app/state/settingsStore", () => {
  const state = {
    themeMode: "light",
    server: { timezone: "Asia/Tehran" },
  };
  const useSettingsStore = Object.assign(
    (selector?: (s: typeof state) => unknown) =>
      selector ? selector(state) : state,
    { getState: () => state },
  );
  return { useSettingsStore };
});

jest.mock("@react-native-community/netinfo", () => ({
  __esModule: true,
  default: {
    fetch: async () => ({ isConnected: false, isInternetReachable: false }),
  },
  useNetInfo: () => ({ isConnected: false, isInternetReachable: false }),
}));

jest.mock(
  "@/src/features/reminder/local/localMedicationReminderSync",
  () => ({
    syncLocalMedicationReminder: jest.fn(async () => ({
      localId: LOCAL_ID,
      state: "synced",
    })),
    medicationScheduleSignature: () => "sig",
    classifyLocalSyncFailure: () => ({ state: "retryable_failure" }),
  }),
);

jest.mock("@/src/features/reminder/local/localMedicationNotifications", () => ({
  reconcileLocalMedicationNotifications: jest.fn(async () => undefined),
}));

jest.mock("../../hooks/useMedications", () => ({
  usePatientMedications: () => ({
    data: mockPatientMedications,
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  }),
}));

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
    recipient: { patientId: "patient-1", name: "من", isSelf: true },
    frequencyMode: "onceDaily",
    startDate: "2026-09-01",
    times: ["09:00"],
    inventory: { enabled: true, currentQuantity: 30, lowStockThreshold: 5 },
    condition: { state: "PREFER_NOT_TO_SAY" },
  };
}

async function seed() {
  const record = buildLocalMedicationReminderRecord({
    draft: draft(),
    ownerUserId: "user-1",
    subjectPatientId: "patient-1",
    timezone: "Asia/Tehran",
    ids: {
      localId: LOCAL_ID,
      patientMedicationClientId: "22222222-2222-4222-8222-222222222222",
      planClientId: "33333333-3333-4333-8333-333333333333",
    },
  });
  await useLocalMedicationReminderStore.getState().createRecord(record);
  return record;
}

const current = () =>
  useLocalMedicationReminderStore.getState().records[0];

beforeEach(async () => {
  jest.clearAllMocks();
  mockPatientMedications = [];
  setLocalMedicationReminderStorageForTests(memoryStorage());
  useLocalMedicationReminderStore.getState().resetInMemoryForTests();
  useMedicationWizardStore.getState().resetWizard();
  useAuthStore.setState({ user: { user_id: "user-1" } } as never);
  useAccountStore.setState({
    selfPatient: { patient_id: "patient-1" },
    activePerson: { id: "patient-1" },
  } as never);
  mockRouteParams = { localId: LOCAL_ID };
  await seed();
});

afterAll(() => setLocalMedicationReminderStorageForTests(null));

function expectDetailGrid(id: string) {
  const grid = StyleSheet.flatten(screen.getByTestId(`${id}-grid`).props.style);
  const icon = StyleSheet.flatten(screen.getByTestId(`${id}-icon-column`).props.style);
  const text = StyleSheet.flatten(screen.getByTestId(`${id}-text-column`).props.style);
  expect(grid).toMatchObject({ direction: "ltr", flexDirection: "row-reverse", width: "100%" });
  expect(grid.gap ?? 0).toBe(0);
  expect(icon.width).toBe("25%");
  expect(text).toMatchObject({ width: "75%", minWidth: 0, alignItems: "stretch" });
}

describe("MedicationDetailScreen — four management cards", () => {
  it("renders exactly the four cards in order and navigates to focused editors", async () => {
    mockRouteParams = {
      sectionId: "medication",
      itemId: `local:${LOCAL_ID}`,
    };
    render(<MedicationDetailScreen />);

    const information = await screen.findByTestId(
      "medication-card-information",
    );
    expect(screen.getByTestId("medication-card-inventory")).toBeTruthy();
    expect(screen.getByTestId("medication-card-schedule")).toBeTruthy();
    expect(
      screen.getByTestId("medication-card-reminder-settings"),
    ).toBeTruthy();

    fireEvent.press(screen.getByLabelText("بازگشت"));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);

    fireEvent.press(information);
    expect(mockNav.navigate).toHaveBeenCalledWith(
      Routes.Treatment.MedicationInformation,
      { localId: LOCAL_ID },
    );

    fireEvent.press(screen.getByTestId("medication-card-inventory"));
    expect(mockNav.navigate).toHaveBeenCalledWith(
      Routes.Treatment.MedicationInventoryManagement,
      { localId: LOCAL_ID },
    );

    fireEvent.press(screen.getByTestId("medication-card-reminder-settings"));
    expect(mockNav.navigate).toHaveBeenCalledWith(
      Routes.Treatment.MedicationReminderSettings,
      { localId: LOCAL_ID },
    );

    fireEvent.press(screen.getByTestId("medication-card-schedule"));
    expect(mockNav.navigate).toHaveBeenCalledWith(Routes.Reminder.Frequency);
    expect(useMedicationWizardStore.getState().editingLocalReminderId).toBe(LOCAL_ID);
    expect(useMedicationWizardStore.getState().draft.times).toEqual(["09:00"]);
  });

  it("uses the 3/9 grid for all four local cards", async () => {
    mockRouteParams = { sectionId: "medication", itemId: `local:${LOCAL_ID}` };
    render(<MedicationDetailScreen />);
    await screen.findByTestId("medication-card-information");
    for (const id of [
      "medication-card-information",
      "medication-card-inventory",
      "medication-card-schedule",
      "medication-card-reminder-settings",
    ]) {
      expectDetailGrid(id);
    }
    expect(screen.getByTestId("medication-card-name").props.children).toBe("متفورمین");
  });

  it.each(["conflict", "cancelled"] as const)(
    "keeps schedule editing disabled when local state is %s",
    async (state) => {
      useLocalMedicationReminderStore.setState({
        records: [{
          ...current(),
          ...(state === "conflict" ? { syncState: "conflict" as const } : { activeState: "cancelled" as const }),
        }],
      });
      mockRouteParams = { sectionId: "medication", itemId: `local:${LOCAL_ID}` };
      render(<MedicationDetailScreen />);
      const schedule = await screen.findByTestId("medication-card-schedule");
      expect(schedule.props.accessibilityState.disabled).toBe(true);
      expect(StyleSheet.flatten(schedule.props.style).opacity).toBe(1);
      fireEvent.press(schedule);
      expect(mockNav.navigate).not.toHaveBeenCalledWith(Routes.Reminder.Frequency);
      expect(useMedicationWizardStore.getState().editingLocalReminderId).toBeNull();
      expectDetailGrid("medication-card-schedule");
    },
  );
});

describe("MedicationDetailScreen — server medication boxes", () => {
  const advice = "این دارو را طبق دستور پزشک و بعد از وعدهٔ غذایی مصرف کنید. ".repeat(5);
  const serverMedication: PatientMedicationResponse = {
    patient_medication_id: "server-medication-1",
    patient_id: "patient-1",
    medication_id: "catalog-1",
    custom_name: null,
    is_active: true,
    condition_state: "OTHER",
    condition_id: null,
    condition_custom: "دیابت نوع دو",
    intake_advice: advice,
    critical_reminder_enabled: true,
    medication: {
      medication_id: "catalog-1",
      name: "نام بسیار طولانی یک دارو برای بررسی شکست متن و چیدمان",
      generic_name: "متفورمین",
    },
    created_at: "2026-10-02T12:00:00Z",
    updated_at: "2026-10-02T12:00:00Z",
  };

  it.each([true, false])("uses the same grid for every server card when active=%s", async (isActive) => {
    mockPatientMedications = [{ ...serverMedication, is_active: isActive }];
    mockRouteParams = { sectionId: "medication", itemId: "server-medication-1" };
    render(<MedicationDetailScreen />);
    await screen.findByTestId("medication-card-name");
    for (const id of [
      "medication-card-name",
      "medication-card-status",
      "medication-card-condition",
      "medication-card-registered",
      "medication-card-intake-advice",
      "medication-card-device-management",
    ]) {
      expectDetailGrid(id);
    }
    expect(screen.getByText(isActive ? "فعال" : "غیرفعال")).toBeTruthy();
    expect(screen.getAllByText(advice)).toHaveLength(2);
    for (const line of screen.getAllByText(advice)) {
      expect(line.props.numberOfLines).toBeUndefined();
      expect(StyleSheet.flatten(line.props.style).textAlign).toBe("right");
    }
  });

  it("keeps the grid intact when optional server fields are absent", async () => {
    mockPatientMedications = [{
      ...serverMedication,
      condition_state: "CATALOG",
      condition_custom: null,
      intake_advice: null,
      critical_reminder_enabled: false,
      created_at: "",
    }];
    mockRouteParams = { sectionId: "medication", itemId: "server-medication-1" };
    render(<MedicationDetailScreen />);
    await screen.findByTestId("medication-card-name");
    for (const id of ["medication-card-name", "medication-card-status", "medication-card-device-management"]) {
      expectDetailGrid(id);
    }
    expect(screen.queryByTestId("medication-card-condition")).toBeNull();
    expect(screen.queryByTestId("medication-card-registered")).toBeNull();
    expect(screen.queryByTestId("medication-card-intake-advice")).toBeNull();
  });
});

describe("MedicationIntakeAdviceScreen", () => {
  it("persists patient-entered advice locally while offline", async () => {
    render(<MedicationIntakeAdviceScreen />);
    const input = await screen.findByTestId("intake-advice-input");
    fireEvent.press(screen.getByLabelText("بازگشت"));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    fireEvent.changeText(input, "همراه صبحانه");
    fireEvent.press(screen.getByText("ذخیرهٔ توصیه"));
    await waitFor(() => {
      expect(getLocalMedicationManagement(current()).intakeAdvice).toBe(
        "همراه صبحانه",
      );
    });
    expect(
      await screen.findByText(/روی این دستگاه ذخیره شد/),
    ).toBeTruthy();
  });
});

describe("MedicationInventoryManagementScreen", () => {
  it("adds a package as a traceable pending event and updates stock immediately", async () => {
    render(<MedicationInventoryManagementScreen />);
    fireEvent.changeText(
      await screen.findByTestId("inventory-package-quantity"),
      "20",
    );
    fireEvent.press(screen.getByText("افزودن به موجودی"));
    await waitFor(() => {
      const inventory = getLocalMedicationManagement(current()).inventory;
      expect(inventory?.remainingCount).toBe(50);
      expect(inventory?.events.at(-1)).toMatchObject({
        type: "package_added",
        deltaCount: 20,
        syncStatus: "pending",
      });
    });
  });

  it("rejects a no-change manual correction without touching stock", async () => {
    render(<MedicationInventoryManagementScreen />);
    fireEvent.changeText(
      await screen.findByTestId("inventory-correction-target"),
      "30",
    );
    fireEvent.press(screen.getByText("ثبت اصلاح موجودی"));
    expect(
      await screen.findByText(
        "موجودی شمرده‌شده با موجودی فعلی برابر است؛ تغییری برای ثبت وجود ندارد.",
      ),
    ).toBeTruthy();
    expect(
      getLocalMedicationManagement(current()).inventory?.remainingCount,
    ).toBe(30);
    expect(
      getLocalMedicationManagement(current()).inventory?.events,
    ).toHaveLength(0);
  });

  it("parses Persian digits in quantities", async () => {
    render(<MedicationInventoryManagementScreen />);
    fireEvent.changeText(
      await screen.findByTestId("inventory-package-quantity"),
      "۱۰",
    );
    fireEvent.press(screen.getByText("افزودن به موجودی"));
    await waitFor(() => {
      expect(
        getLocalMedicationManagement(current()).inventory?.remainingCount,
      ).toBe(40);
    });
  });
});

describe("MedicationReminderSettingsScreen", () => {
  it("toggles the critical opt-in persistently with honest OS copy", async () => {
    render(<MedicationReminderSettingsScreen />);
    const toggle = await screen.findByTestId("critical-reminder-switch");
    expect(
      screen.getByText(/دور نمی‌زند و تحویل اعلان را تضمین نمی‌کند/),
    ).toBeTruthy();
    fireEvent(toggle, "valueChange", true);
    await waitFor(() => {
      const management = getLocalMedicationManagement(current());
      expect(management.criticalReminderEnabled).toBe(true);
      expect(management.previousCriticalReminderEnabled).toBe(false);
      expect(management.notificationEffectiveFrom).toBeTruthy();
    });
  });
});

describe("MedicationWizardInventoryScreen — managed-inventory guard", () => {
  it("locks toggle and current quantity for an already-managed medication, keeping only the threshold editable", async () => {
    act(() => {
      useMedicationWizardStore
        .getState()
        .loadDraftForLocalReminder(LOCAL_ID, draft());
    });
    render(<MedicationWizardInventoryScreen />);

    expect(
      await screen.findByText(/موجودی این دارو از بخش «موجودی»/),
    ).toBeTruthy();
    expect(screen.getByRole("switch").props.accessibilityState.disabled).toBe(true);
    expect(screen.getByLabelText("موجودی فعلی: ۳۰ قرص").props.accessibilityState.disabled).toBe(true);
    fireEvent.press(screen.getByLabelText("موجودی فعلی: ۳۰ قرص"));
    expect(screen.queryByLabelText("مقدار موجودی فعلی")).toBeNull();
    fireEvent.press(screen.getByLabelText("هشدار زمانی که ماند: ۵ قرص"));
    fireEvent.changeText(screen.getByLabelText("مقدار هشدار زمانی که ماند"), "6");
    fireEvent.press(screen.getByLabelText("تأیید هشدار زمانی که ماند"));
    expect(useMedicationWizardStore.getState().draft.inventory.lowStockThreshold).toBe(6);
    expect(getLocalMedicationManagement(current()).inventory?.remainingCount).toBe(30);
  });
});
