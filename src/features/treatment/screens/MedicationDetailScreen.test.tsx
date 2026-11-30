import React from "react";
import { Alert } from "react-native";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { MedicationDetailScreen } from "./MedicationDetailScreen";

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();
const mockInvalidateQueries = jest.fn();
const mockCancelRecord = jest.fn(async () => undefined);
const mockReconcileLocalMedicationNotifications = jest.fn(async () => undefined);
const mockSyncLocalMedicationReminder = jest.fn(async () => undefined);
const mockDeleteMedicationPlan = jest.fn(async () => ({ deleted: true }));
const mockListMedicationPlans = jest.fn(async () => [
  { plan_id: "plan-1", patient_medication_id: "pm-server-1" },
]);

let mockRouteParams: any = { sectionId: "medication", itemId: "local:loc-1" };

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({
    goBack: mockGoBack,
    navigate: mockNavigate,
    getParent: () => ({ setOptions: jest.fn() }),
  }),
  useRoute: () => ({ params: mockRouteParams }),
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: jest.fn(),
    getCurrentRoute: () => undefined,
    reset: () => {},
    addListener: () => () => {},
  }),
}));

jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    invalidateQueries: mockInvalidateQueries,
  }),
  useQuery: jest.fn(() => ({
    data: [
      {
        patient_medication_id: "pm-server-1",
        patient_id: "patient-1",
        custom_name: "سرور دارو",
        is_active: true,
        appearance_icon: "tablet_round",
        appearance_color: "rose",
        created_at: "2026-01-01T00:00:00Z",
      },
    ],
    isLoading: false,
    isError: false,
    refetch: jest.fn(async () => undefined),
  })),
}));

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

jest.mock("@/src/app/state/accountStore", () => ({
  useAccountStore: (selector: any) =>
    selector({ activePerson: { id: "patient-1", displayName: "مریم", type: "self" } }),
  useHasServerPatientContext: () => true,
  withSelfPatientProfileLearning: (_patientId: any, fn: any) => fn(),
}));

jest.mock("@/src/app/state/authStore", () => ({
  useAuthStore: (selector: any) =>
    selector({ user: { user_id: "user-1" } }),
}));

jest.mock("@/src/features/reminder/local/localMedicationReminderStore", () => {
  const store = (selector: any) =>
    selector({
      records: [
        {
          schemaVersion: 1,
          localId: "loc-1",
          ownerUserId: "user-1",
          medicationName: "آسپرین محلی",
          activeState: "active",
          syncState: "pending",
          revision: 1,
          syncedRevision: 0,
          attemptKey: "att-1",
          isSelfRecipient: true,
          recipientName: "من",
          timezone: "Asia/Tehran",
          occurrenceActions: {},
          draft: {
            step: 7,
            medication: {
              medicationName: "آسپرین محلی",
              dosageForm: "TABLET",
              isCustom: true,
            },
            times: ["08:00"],
            inventory: { enabled: false },
            condition: { state: "PREFER_NOT_TO_SAY" },
          },
          submission: {
            patientId: "patient-1",
            patientMedication: {
              custom_name: "آسپرین محلی",
              appearance_icon: "tablet_capsule",
              appearance_color: "teal",
            },
            schedule: {
              plan_type: "ONCE_DAILY",
              time_of_day: ["08:00"],
            },
          },
          server: {},
        },
      ],
      hydrated: true,
      hydrate: jest.fn(async () => undefined),
      cancelRecord: mockCancelRecord,
    });
  store.getState = () => ({
    records: [
      {
        schemaVersion: 1,
        localId: "loc-1",
        ownerUserId: "user-1",
        medicationName: "آسپرین محلی",
        activeState: "active",
        syncState: "pending",
        revision: 1,
        syncedRevision: 0,
        attemptKey: "att-1",
        isSelfRecipient: true,
        recipientName: "من",
        timezone: "Asia/Tehran",
        occurrenceActions: {},
        draft: {
          step: 7,
          medication: {
            medicationName: "آسپرین محلی",
            dosageForm: "TABLET",
            isCustom: true,
          },
          times: ["08:00"],
          inventory: { enabled: false },
          condition: { state: "PREFER_NOT_TO_SAY" },
        },
        submission: {
          patientId: "patient-1",
          patientMedication: {
            custom_name: "آسپرین محلی",
            appearance_icon: "tablet_capsule",
            appearance_color: "teal",
          },
          schedule: {
            plan_type: "ONCE_DAILY",
            time_of_day: ["08:00"],
          },
        },
        server: {},
      },
    ],
    cancelRecord: mockCancelRecord,
  });
  return {
    useLocalMedicationReminderStore: store,
    selectLocalMedicationReminders: (records: any[]) => records,
  };
});

jest.mock("@/src/features/reminder/local/localMedicationNotifications", () => ({
  reconcileLocalMedicationNotifications: (...args: any) =>
    (mockReconcileLocalMedicationNotifications as any)(...args),
}));

jest.mock("@/src/features/reminder/local/localMedicationReminderSync", () => ({
  syncLocalMedicationReminder: (...args: any) =>
    (mockSyncLocalMedicationReminder as any)(...args),
}));

jest.mock("@/src/lib/api/endpoints/medication", () => ({
  medicationApi: {
    listMedicationPlans: (...args: any) => (mockListMedicationPlans as any)(...args),
    deleteMedicationPlan: (...args: any) => (mockDeleteMedicationPlan as any)(...args),
  },
}));

jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({ isConnected: true }),
}));

describe("MedicationDetailScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouteParams = { sectionId: "medication", itemId: "local:loc-1" };
    jest.spyOn(Alert, "alert").mockImplementation((_title, _message, buttons) => {
      // Simulate clicking destructive button (confirm delete)
      const destructiveBtn = buttons?.find((b: any) => b.style === "destructive");
      if (destructiveBtn?.onPress) {
        destructiveBtn.onPress();
      }
    });
  });

  it("deletes a local medication, reconciles notifications, invalidates queries, and navigates back", async () => {
    render(<MedicationDetailScreen />);

    expect(screen.getByText("آسپرین محلی")).toBeTruthy();
    const deleteButton = screen.getByText("حذف دارو");
    expect(deleteButton).toBeTruthy();

    fireEvent.press(deleteButton);

    expect(Alert.alert).toHaveBeenCalledWith(
      "حذف دارو",
      expect.stringContaining("حذف خواهند شد"),
      expect.any(Array),
    );

    await waitFor(() => {
      expect(mockCancelRecord).toHaveBeenCalledWith("loc-1");
      expect(mockReconcileLocalMedicationNotifications).toHaveBeenCalled();
      expect(mockInvalidateQueries).toHaveBeenCalled();
      expect(mockGoBack).toHaveBeenCalled();
    });
  });

  it("deletes a server medication, deletes remote plans, invalidates queries, and navigates back", async () => {
    mockRouteParams = { sectionId: "medication", itemId: "pm-server-1" };
    render(<MedicationDetailScreen />);

    expect(screen.getByText("سرور دارو")).toBeTruthy();
    const deleteButton = screen.getByText("حذف دارو");
    expect(deleteButton).toBeTruthy();

    fireEvent.press(deleteButton);

    expect(Alert.alert).toHaveBeenCalledWith(
      "حذف دارو",
      expect.stringContaining("حذف خواهند شد"),
      expect.any(Array),
    );

    await waitFor(() => {
      expect(mockDeleteMedicationPlan).toHaveBeenCalledWith("patient-1", "plan-1");
      expect(mockInvalidateQueries).toHaveBeenCalled();
      expect(mockGoBack).toHaveBeenCalled();
    });
  });
});
