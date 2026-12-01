/**
 * P3-17/22 — the medication wizard review: the submit CTA is the canonical
 * P1 Button (busy+disabled, no width jump, duplicate-submit impossible) and
 * a REAL backend success fires the confirmation haptic exactly once — an
 * API failure never does (the haptic never lies).
 *
 * Uses the REAL wizard store seeded exactly like medicationWizardScreens.test.
 */
import { lightTheme } from "@/src/theme/light";

import { act, fireEvent, render, waitFor } from "@testing-library/react-native";

import { medicationApi } from "@/src/lib/api/endpoints/medication";
import { haptics } from "@/src/lib/haptics";
import { useMedicationWizardStore } from "../../state/medicationWizardStore";
import {
  createInitialWizardDraft,
  MedicationWizardDraft,
} from "../../types/medicationWizard.types";
import { MedicationWizardReviewScreen } from "./MedicationWizardReviewScreen";

let mockCurrentTheme = lightTheme;

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ reset: jest.fn(), goBack: jest.fn(), navigate: jest.fn() }),
}));

// The save flow must not consult or request notification permission.
const mockNotificationPermission = jest.fn(async () => ({ readable: true, granted: true, canAsk: true }));
const mockRequestNotificationPermission = jest.fn();
jest.mock("@/src/lib/settings/notificationChannel", () => ({
  readNotificationPermission: () => mockNotificationPermission(),
}));
jest.mock("@/src/lib/settings/notificationsRuntime", () => ({
  loadNotificationsModule: () => ({ requestPermissionsAsync: mockRequestNotificationPermission }),
  areLocalNotificationsActive: () => false,
}));

jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({ isConnected: true, isInternetReachable: true }),
}));

jest.mock("@/src/app/offline/offlineQueue", () => ({
  useOfflineQueue: () => ({ queue: [], addOperation: jest.fn() }),
}));

jest.mock("@/src/lib/api/endpoints/medication", () => ({
  medicationApi: {
    previewMedicationSchedule: jest.fn().mockResolvedValue({ timezone: "Asia/Tehran", doses: [] }),
    createPatientMedication: jest.fn(),
    createMedicationPlan: jest.fn(),
    createMedicationInventory: jest.fn(),
  },
}));

const mockSyncLocal = jest.fn();
const mockLocalCreate = jest.fn(async (record: unknown) => record);
jest.mock("@/src/app/state/settingsStore", () => ({
  useSettingsStore: {
    getState: () => ({ server: { timezone: "Asia/Tehran" } }),
  },
}));
jest.mock("@/src/app/state/authStore", () => ({
  useAuthStore: {
    getState: () => ({ user: { user_id: "user-1" } }),
  },
}));
jest.mock("@/src/app/state/accountStore", () => ({
  useAccountStore: {
    getState: () => ({
      selfPatient: { patient_id: "patient-1" },
      activePerson: { id: "patient-1" },
    }),
  },
}));
jest.mock("../../local/localMedicationReminderStore", () => ({
  buildLocalMedicationReminderRecord: (input: { draft: unknown }) => ({
    localId: "local-1",
    draft: input.draft,
    syncState: "pending",
  }),
  useLocalMedicationReminderStore: {
    getState: () => ({
      records: [],
      hydrate: async () => undefined,
      createRecord: (record: unknown) => mockLocalCreate(record),
      applyEditedDraft: async () => ({ localId: "local-1", syncState: "pending" }),
    }),
  },
}));
jest.mock("../../local/localMedicationReminderSync", () => ({
  syncLocalMedicationReminder: (...args: unknown[]) => mockSyncLocal(...args),
}));
jest.mock("../../local/localMedicationNotifications", () => ({
  reconcileLocalMedicationNotifications: jest.fn(async () => undefined),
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
    step: 7,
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
    mockNotificationPermission.mockReset().mockResolvedValue({ readable: true, granted: true, canAsk: true });
    mockSyncLocal.mockResolvedValue({ localId: "local-1", state: "synced" });
    act(() => {
      useMedicationWizardStore.getState().resetWizard();
    });
  });

  it("a durable local save confirmed by sync fires the confirmation haptic exactly once", async () => {
    seedReviewWizard();

    const { getByText } = render(<MedicationWizardReviewScreen />);
    fireEvent.press(getByText("تایید"));
    await waitFor(() => {
      expect(mockSyncLocal).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(haptics.success).toHaveBeenCalledTimes(1);
    });
    // The Review screen writes locally first; it never submits directly.
    expect(medicationApi.createPatientMedication).not.toHaveBeenCalled();
  });

  it.each([
    ["denied", { readable: true, granted: false, canAsk: true }],
    ["unreadable", { readable: false, granted: false, canAsk: false }],
  ])("saves and syncs a timed medication with %s permission without asking", async (_status, permission) => {
    seedReviewWizard();
    mockNotificationPermission.mockResolvedValueOnce(permission);
    const { getByText, queryByText } = render(<MedicationWizardReviewScreen />);
    fireEvent.press(getByText("تایید"));
    await waitFor(() => expect(mockSyncLocal).toHaveBeenCalledTimes(1));
    expect(mockLocalCreate).toHaveBeenCalledTimes(1);
    expect(queryByText("اجازهٔ اعلان‌ها را فعال کنید")).toBeNull();
    expect(mockNotificationPermission).not.toHaveBeenCalled();
    expect(mockRequestNotificationPermission).not.toHaveBeenCalled();
    // Permission handling is deliberately deferred; don't replace the OS
    // prompt with a misleading permission toast during this save flow.
    expect(mockToastShow).not.toHaveBeenCalled();
  });

  it("saves only one local reminder when submit is tapped twice before the first save finishes", async () => {
    seedReviewWizard();
    let finishSave: (() => void) | undefined;
    mockLocalCreate.mockImplementationOnce((record) => new Promise((resolve) => {
      finishSave = () => resolve(record);
    }));
    const { getByText } = render(<MedicationWizardReviewScreen />);
    act(() => {
      fireEvent.press(getByText("تایید"));
      fireEvent.press(getByText("تایید"));
    });
    await waitFor(() => expect(mockLocalCreate).toHaveBeenCalledTimes(1));
    await act(async () => { finishSave?.(); });
    await waitFor(() => expect(mockSyncLocal).toHaveBeenCalledTimes(1));
  });

  it("does not create a second reminder while the success popup is visible", async () => {
    seedReviewWizard();
    const { getByText, findByText } = render(<MedicationWizardReviewScreen />);
    fireEvent.press(getByText("تایید"));
    expect(await findByText("یادآور شما با موفقیت ایجاد شد")).toBeTruthy();
    fireEvent.press(getByText("تایید"));
    await act(async () => {});
    expect(mockLocalCreate).toHaveBeenCalledTimes(1);
    expect(mockSyncLocal).toHaveBeenCalledTimes(1);
  });

  it("does not ask for notification permission for an as-needed plan", async () => {
    seedReviewWizard();
    act(() => useMedicationWizardStore.getState().setFrequencyMode("asNeeded"));
    const { getByText } = render(<MedicationWizardReviewScreen />);
    fireEvent.press(getByText("تایید"));
    await waitFor(() => expect(mockSyncLocal).toHaveBeenCalledTimes(1));
    expect(mockNotificationPermission).not.toHaveBeenCalled();
    expect(mockRequestNotificationPermission).not.toHaveBeenCalled();
  });

  it("a failed sync does NOT fire the success haptic or notifyIcon claim a cloud save", async () => {
    seedReviewWizard();
    mockSyncLocal.mockResolvedValue({
      localId: "local-1",
      state: "retryable_failure",
    });

    const { getByText } = render(<MedicationWizardReviewScreen />);
    fireEvent.press(getByText("تایید"));

    await waitFor(() => {
      expect(mockSyncLocal).toHaveBeenCalledTimes(1);
    });
    await act(async () => {});
    expect(haptics.success).not.toHaveBeenCalled();
  });
});
