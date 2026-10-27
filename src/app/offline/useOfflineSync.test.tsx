/**
 * Offline replay of a queued medication-wizard creation: the stored exact
 * submission is submitted with the stored attempt key, success removes it,
 * and a 4xx is never silently dropped (a plan creation needs the user).
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { medicationApi } from "@/src/lib/api/endpoints/medication";

import {
  useOfflineQueue,
  type OfflineOperation,
} from "./offlineQueue";
import { useOfflineSync } from "./useOfflineSync";

jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({ isConnected: true, isInternetReachable: true }),
}));

jest.mock("@/src/lib/api/endpoints/medication", () => ({
  medicationApi: {
    createPatientMedication: jest.fn(),
    createMedicationPlan: jest.fn(),
    createMedicationInventory: jest.fn(),
  },
}));
jest.mock("@/src/lib/api/endpoints/reminder", () => ({ reminderApi: {} }));
jest.mock("@/src/lib/api/endpoints/measurement", () => ({
  measurementApi: {},
}));
jest.mock("@/src/lib/api/endpoints/activity", () => ({ activityApi: {} }));
jest.mock("@/src/lib/api/endpoints/symptom", () => ({ symptomApi: {} }));
jest.mock("@/src/features/today/hooks/useReminders", () => ({
  reminderKeys: { all: ["reminders"] },
}));
jest.mock("@/src/features/treatment/hooks/useMedications", () => ({
  medicationKeys: { all: ["medications"] },
}));

const removeOperation = jest.fn();
let queue: OfflineOperation[] = [];

jest.mock("./offlineQueue", () => ({
  useOfflineQueue: jest.fn(),
}));

const submission = {
  patientId: "patient-1",
  patientMedication: { medication_id: "med-1" },
  schedule: { plan_type: "cyclic", cycle_on_days: 21, cycle_off_days: 7 },
};

function wizardOp(): OfflineOperation {
  return {
    operationId: "op-1",
    action: "CREATE_MEDICATION_WIZARD_PLAN",
    payload: { submission },
    occurrenceId: "",
    idempotencyKey: "attempt-42",
    createdAt: Date.now(),
    retryCount: 0,
  };
}

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  queue = [wizardOp()];
  (useOfflineQueue as unknown as jest.Mock).mockImplementation(() => ({
    queue,
    removeOperation,
    incrementRetry: jest.fn(),
    setLastSyncTime: jest.fn(),
  }));
});

describe("useOfflineSync — medication wizard creation replay", () => {
  it("submits with the stored attempt key and removes the op on success", async () => {
    (medicationApi.createPatientMedication as jest.Mock).mockResolvedValue({
      patient_medication_id: "pm-1",
    });
    (medicationApi.createMedicationPlan as jest.Mock).mockResolvedValue({});

    renderHook(() => useOfflineSync(), { wrapper });
    await act(async () => {});

    expect(medicationApi.createPatientMedication).toHaveBeenCalledWith(
      "patient-1",
      submission.patientMedication,
      "attempt-42-patient-medication",
    );
    expect(medicationApi.createMedicationPlan).toHaveBeenCalledWith(
      "patient-1",
      expect.objectContaining({ patient_medication_id: "pm-1" }),
      "attempt-42-plan",
    );
    expect(removeOperation).toHaveBeenCalledWith("op-1");
  });

  it("keeps a wizard creation queued on 4xx instead of silently discarding it", async () => {
    (medicationApi.createPatientMedication as jest.Mock).mockRejectedValue({
      response: { status: 400 },
    });

    renderHook(() => useOfflineSync(), { wrapper });
    await act(async () => {});

    expect(removeOperation).not.toHaveBeenCalled();
  });
});
