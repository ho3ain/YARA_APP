/**
 * Offline replay of a queued medication-wizard creation: the stored exact
 * submission is submitted with the stored attempt key, success removes it,
 * and a 4xx is never silently dropped (a plan creation needs the user).
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { useAuthStore } from "@/src/app/state/authStore";
import { accessTokenStore } from "@/src/lib/api/client";
import { NetworkError, SalamatError } from "@/src/lib/api/errors";
import { medicationApi } from "@/src/lib/api/endpoints/medication";
import { reminderApi } from "@/src/lib/api/endpoints/reminder";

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
jest.mock("@/src/lib/api/endpoints/reminder", () => ({
  reminderApi: {
    completeOccurrence: jest.fn(),
    skipOccurrence: jest.fn(),
    updateOccurrence: jest.fn(),
  },
}));
jest.mock("@/src/lib/api/endpoints/measurement", () => ({
  measurementApi: {},
}));
jest.mock("@/src/lib/api/endpoints/activity", () => ({ activityApi: {} }));
jest.mock("@/src/lib/api/endpoints/symptom", () => ({ symptomApi: {} }));
jest.mock(
  "@/src/features/reminder/local/localMedicationReminderSync",
  () => ({
    processLocalMedicationReminders: jest.fn(async () => []),
  }),
);
jest.mock("@/src/features/today/hooks/useReminders", () => ({
  reminderKeys: { all: ["reminders"] },
}));
jest.mock("@/src/features/treatment/hooks/useMedications", () => ({
  medicationKeys: { all: ["medications"] },
}));

const removeOperation = jest.fn();
const incrementRetry = jest.fn();
const blockOperation = jest.fn();
const setLastSyncTime = jest.fn();
let queue: OfflineOperation[] = [];

jest.mock("./offlineQueue", () => ({
  useOfflineQueue: jest.fn(),
  selectOfflineOperationsForOwner: (
    operations: OfflineOperation[],
    ownerUserId: string | null | undefined,
  ) =>
    ownerUserId
      ? operations.filter((operation) => operation.ownerUserId === ownerUserId)
      : [],
}));

const submission = {
  patientId: "patient-1",
  patientMedication: { medication_id: "med-1" },
  schedule: { plan_type: "cyclic", cycle_on_days: 21, cycle_off_days: 7 },
};

function wizardOp(): OfflineOperation {
  return {
    operationId: "op-1",
    ownerUserId: "user-1",
    action: "CREATE_MEDICATION_WIZARD_PLAN",
    payload: { submission },
    occurrenceId: "",
    idempotencyKey: "attempt-42",
    createdAt: Date.now(),
    retryCount: 0,
  };
}

function occurrenceOp(ownerUserId = "user-1"): OfflineOperation {
  return {
    operationId: "op-occurrence",
    ownerUserId,
    action: "COMPLETE",
    payload: { reason: undefined },
    occurrenceId: "occurrence-1",
    idempotencyKey: "occurrence-attempt-1",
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
  accessTokenStore.set("test-access-token");
  useAuthStore.getState().setSessionUser({
    user_id: "user-1",
    email: null,
    role: "patient",
    onboarding_completed: true,
  } as never);
  (useOfflineQueue as unknown as jest.Mock).mockImplementation(() => ({
    queue,
    removeOperation,
    incrementRetry,
    blockOperation,
    setLastSyncTime,
  }));
  (useOfflineQueue as unknown as { getState: () => unknown }).getState =
    () => ({
      queue,
      removeOperation,
      incrementRetry,
      blockOperation,
      setLastSyncTime,
    });
});

afterAll(() => {
  accessTokenStore.clear();
  useAuthStore.getState().setUnauthenticated();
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
    expect(blockOperation).toHaveBeenCalledWith("op-1", 400);
  });
});

describe("useOfflineSync — owner/auth and normalized replay failures", () => {
  it("does not replay without an authenticated owner and token", async () => {
    queue = [occurrenceOp()];
    accessTokenStore.clear();
    useAuthStore.getState().setUnauthenticated();

    renderHook(() => useOfflineSync(), { wrapper });
    await act(async () => {});

    expect(reminderApi.completeOccurrence).not.toHaveBeenCalled();
    expect(removeOperation).not.toHaveBeenCalled();
    expect(incrementRetry).not.toHaveBeenCalled();
  });

  it("does not replay another account's operation", async () => {
    queue = [occurrenceOp("user-2")];

    renderHook(() => useOfflineSync(), { wrapper });
    await act(async () => {});

    expect(reminderApi.completeOccurrence).not.toHaveBeenCalled();
    expect(removeOperation).not.toHaveBeenCalled();
    expect(incrementRetry).not.toHaveBeenCalled();
  });

  it("retains and blocks a deterministic SalamatError 404 for review", async () => {
    queue = [occurrenceOp()];
    (reminderApi.completeOccurrence as jest.Mock).mockRejectedValue(
      new SalamatError("NOT_FOUND", "missing", 404),
    );

    renderHook(() => useOfflineSync(), { wrapper });
    await act(async () => {});

    expect(removeOperation).not.toHaveBeenCalled();
    expect(blockOperation).toHaveBeenCalledWith("op-occurrence", 404);
    expect(incrementRetry).not.toHaveBeenCalled();
  });

  it("does not automatically replay a blocked operation and allows an explicit retry", async () => {
    queue = [{ ...occurrenceOp(), blockedStatus: 404, retryCount: 1 }];
    (reminderApi.completeOccurrence as jest.Mock).mockResolvedValue({});
    const { result } = renderHook(() => useOfflineSync(), { wrapper });
    await act(async () => {});
    expect(reminderApi.completeOccurrence).not.toHaveBeenCalled();
    await act(async () => { await result.current.processQueue({ retryBlocked: true }); });
    expect(reminderApi.completeOccurrence).toHaveBeenCalledTimes(1);
    expect(removeOperation).toHaveBeenCalledWith("op-occurrence");
  });

  it("keeps a transport failure queued for a later owner replay", async () => {
    queue = [occurrenceOp()];
    (reminderApi.completeOccurrence as jest.Mock).mockRejectedValue(
      new NetworkError("offline"),
    );

    renderHook(() => useOfflineSync(), { wrapper });
    await act(async () => {});

    expect(removeOperation).not.toHaveBeenCalled();
    expect(incrementRetry).toHaveBeenCalledWith("op-occurrence");
  });
});
