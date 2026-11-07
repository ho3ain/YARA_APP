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
import { consultationCasesApi, consultationCommerceApi } from "@/src/lib/api/endpoints";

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
jest.mock("@/src/lib/api/endpoints", () => ({
  consultationCasesApi: {
    create: jest.fn(),
    submit: jest.fn(),
    sendMessage: jest.fn(),
    replyToFollowUp: jest.fn(),
  },
  consultationCommerceApi: { createOrder: jest.fn() },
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


describe("useOfflineSync — consultation replay (owner spec §17)", () => {
  const consultationOp = (): OfflineOperation => ({
    operationId: "op-consult",
    ownerUserId: "user-1",
    action: "CREATE_CONSULTATION_CASE",
    payload: {
      body: { question: "سوال من" },
      method: "free_trial",
      serviceTypeKey: "pharmacist",
    },
    idempotencyKey: "consult-attempt-1",
    createdAt: Date.now(),
    retryCount: 0,
  });

  beforeEach(() => {
    queue = [consultationOp()];
    (useOfflineQueue as unknown as { getState: () => unknown }).getState = () => ({
      queue,
      removeOperation,
      incrementRetry,
      blockOperation,
      setLastSyncTime,
    });
    (consultationCasesApi.create as jest.Mock).mockResolvedValue({ case_id: "case-1" });
    (consultationCasesApi.submit as jest.Mock).mockResolvedValue({});
    (consultationCommerceApi.createOrder as jest.Mock).mockResolvedValue({});
  });

  it("replays draft → submit → order with derived idempotency keys, then removes the op", async () => {
    const { result } = renderHook(() => useOfflineSync(), { wrapper });
    await act(async () => {
      await result.current.processQueue();
    });
    expect(consultationCasesApi.create).toHaveBeenCalledWith(
      { question: "سوال من" },
      "consult-attempt-1",
    );
    expect(consultationCasesApi.submit).toHaveBeenCalledWith(
      "case-1",
      "consult-attempt-1-submit",
    );
    expect(consultationCommerceApi.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        caseId: "case-1",
        method: "free_trial",
        serviceTypeKey: "pharmacist",
        idempotencyKey: "consult-attempt-1-order",
      }),
    );
    expect(removeOperation).toHaveBeenCalledWith("op-consult");
  });

  it("does NOT consume the entitlement when submit fails; keeps the item queued", async () => {
    (consultationCasesApi.submit as jest.Mock).mockRejectedValue(
      new SalamatError("CONFLICT", "SUBMIT_FAILED", 409),
    );
    const { result } = renderHook(() => useOfflineSync(), { wrapper });
    await act(async () => {
      await result.current.processQueue();
    });
    expect(consultationCommerceApi.createOrder).not.toHaveBeenCalled();
    expect(removeOperation).not.toHaveBeenCalledWith("op-consult");
    expect(blockOperation).toHaveBeenCalledWith("op-consult", 409);
  });

  it("replays a queued consultation message with its own key", async () => {
    queue = [
      {
        ...consultationOp(),
        operationId: "op-msg",
        action: "SEND_CONSULTATION_MESSAGE",
        payload: { caseId: "case-1", content: "پیام", kind: "followup" },
        idempotencyKey: "msg-attempt-1",
      },
    ];
    (consultationCasesApi.replyToFollowUp as jest.Mock).mockResolvedValue({});
    (useOfflineQueue as unknown as { getState: () => unknown }).getState = () => ({
      queue,
      removeOperation,
      incrementRetry,
      blockOperation,
      setLastSyncTime,
    });
    const { result } = renderHook(() => useOfflineSync(), { wrapper });
    await act(async () => {
      await result.current.processQueue();
    });
    expect(consultationCasesApi.replyToFollowUp).toHaveBeenCalledWith(
      "case-1",
      "پیام",
      "msg-attempt-1",
    );
    expect(removeOperation).toHaveBeenCalledWith("op-msg");
  });
});
