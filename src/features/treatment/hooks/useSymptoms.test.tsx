/**
 * useLogSymptom — the Mood & Symptoms save contract.
 *
 * A manual entry has no reminder occurrence to complete; a reminder-linked
 * entry does. Offline (or a lost response) must queue the exact record with
 * its original timestamp and idempotency key, never report success as a
 * server confirmation, and never duplicate a queued attempt. A deterministic
 * 4xx verdict stays visible for the user to correct.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import React from "react";

import { useAuthStore } from "@/src/app/state/authStore";
import { SalamatError } from "@/src/lib/api/errors";
import { symptomApi } from "@/src/lib/api/endpoints/symptom";
import { reminderApi } from "@/src/lib/api/endpoints/reminder";

import {
  useLogSymptom,
  useSymptomCatalog,
  useSymptomCategories,
} from "./useSymptoms";

let mockConnected = true;
const mockAddOperation = jest.fn();
const mockQueue: { action: string; idempotencyKey: string }[] = [];

jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({
    isConnected: mockConnected,
    isInternetReachable: mockConnected,
  }),
}));

jest.mock("@/src/lib/api/endpoints/symptom", () => ({
  symptomApi: {
    logSymptom: jest.fn(),
    catalog: jest.fn(),
    searchCatalog: jest.fn(),
    categories: jest.fn(),
    createPlan: jest.fn(),
  },
}));

jest.mock("@/src/lib/api/endpoints/reminder", () => ({
  reminderApi: {
    completeOccurrence: jest.fn(),
  },
}));

jest.mock("@/src/app/offline/offlineQueue", () => {
  const useOfflineQueue = () => ({ addOperation: mockAddOperation });
  useOfflineQueue.getState = () => ({ queue: mockQueue });
  return { useOfflineQueue };
});

jest.mock("@/src/app/offline/useOfflineSync", () => ({
  isDeterministicOfflineReplayFailure: (error: unknown) => {
    const status =
      typeof (error as { status?: unknown })?.status === "number"
        ? (error as { status: number }).status
        : undefined;
    return status !== undefined && status >= 400 && status < 500 && status !== 429;
  },
}));

jest.mock("@/src/features/today/hooks/useReminders", () => ({
  reminderKeys: {
    all: ["reminders"],
    todays: () => ["reminders", "today"],
  },
}));

function wrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

const record = {
  patient_id: "patient-1",
  logged_at: "2026-10-29T21:30:00.000Z",
  mood_score: 8,
  note: "سردرد خفیف",
  items: [
    { symptom_id: "s1", severity: 3 as const },
    { symptom_id: "s2" },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  mockConnected = true;
  mockQueue.length = 0;
  useAuthStore.getState().setSessionUser({
    user_id: "user-1",
    email: null,
    role: "patient",
    onboarding_completed: true,
  } as never);
  (symptomApi.logSymptom as jest.Mock).mockResolvedValue({ log_id: "log-1" });
  (reminderApi.completeOccurrence as jest.Mock).mockResolvedValue({});
});

afterAll(() => {
  useAuthStore.getState().setUnauthenticated();
});

describe("useLogSymptom", () => {
  it("creates a manual entry without completing any occurrence", async () => {
    const { result } = renderHook(() => useLogSymptom(), { wrapper });

    let outcome: { queued: boolean } | undefined;
    await act(async () => {
      outcome = await result.current.mutateAsync({
        record: record as never,
        idempotencyKey: "attempt-1",
      });
    });

    expect(outcome).toEqual({ queued: false });
    expect(symptomApi.logSymptom).toHaveBeenCalledWith(record, "attempt-1");
    expect(reminderApi.completeOccurrence).not.toHaveBeenCalled();
    expect(mockAddOperation).not.toHaveBeenCalled();
  });

  it("logs first and then completes the occurrence with a derived stable key", async () => {
    const { result } = renderHook(() => useLogSymptom(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        occurrenceId: "occurrence-1",
        record: record as never,
        idempotencyKey: "attempt-1",
      });
    });

    expect(symptomApi.logSymptom).toHaveBeenCalledWith(record, "attempt-1");
    expect(reminderApi.completeOccurrence).toHaveBeenCalledWith(
      "occurrence-1",
      undefined,
      "attempt-1-complete",
    );
  });

  it("queues the exact record offline, preserving timestamp, severity and key", async () => {
    mockConnected = false;
    const { result } = renderHook(() => useLogSymptom(), { wrapper });

    let outcome: { queued: boolean } | undefined;
    await act(async () => {
      outcome = await result.current.mutateAsync({
        record: record as never,
        idempotencyKey: "attempt-1",
      });
    });

    expect(outcome).toEqual({ queued: true });
    expect(mockAddOperation).toHaveBeenCalledTimes(1);
    expect(mockAddOperation).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerUserId: "user-1",
        action: "LOG_SYMPTOM",
        idempotencyKey: "attempt-1",
        payload: { record },
      }),
    );
    // A manual entry has no occurrence; nothing is sent to the API offline.
    expect(mockAddOperation.mock.calls[0][0]).not.toHaveProperty(
      "occurrenceId",
    );
    expect(symptomApi.logSymptom).not.toHaveBeenCalled();
  });

  it("does not enqueue the same attempt twice", async () => {
    mockConnected = false;
    mockQueue.push({ action: "LOG_SYMPTOM", idempotencyKey: "attempt-1" });
    const { result } = renderHook(() => useLogSymptom(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        record: record as never,
        idempotencyKey: "attempt-1",
      });
    });

    expect(mockAddOperation).not.toHaveBeenCalled();
  });

  it("queues a retryable transport failure instead of losing the entry", async () => {
    const { result } = renderHook(() => useLogSymptom(), { wrapper });
    (symptomApi.logSymptom as jest.Mock).mockRejectedValueOnce(
      new Error("ECONNRESET"),
    );

    let outcome: { queued: boolean } | undefined;
    await act(async () => {
      outcome = await result.current.mutateAsync({
        record: record as never,
        idempotencyKey: "attempt-1",
      });
    });

    expect(outcome).toEqual({ queued: true });
    expect(mockAddOperation).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "LOG_SYMPTOM",
        idempotencyKey: "attempt-1",
      }),
    );
  });

  it("keeps a deterministic server verdict visible instead of queueing it", async () => {
    const { result } = renderHook(() => useLogSymptom(), { wrapper });
    const violation = new SalamatError(
      "VALIDATION_ERROR",
      "items.0.severity must be an integer",
      400,
    );
    (symptomApi.logSymptom as jest.Mock).mockRejectedValueOnce(violation);

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          record: record as never,
          idempotencyKey: "attempt-1",
        }),
      ).rejects.toBe(violation);
    });

    expect(mockAddOperation).not.toHaveBeenCalled();
  });
});

describe("useSymptomCatalog / useSymptomCategories", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (symptomApi.catalog as jest.Mock).mockResolvedValue([
      { id: "s1", name: "سردرد", is_custom: false },
    ]);
    (symptomApi.categories as jest.Mock).mockResolvedValue([
      { id: "c1", name: "عمومی", symptom_count: 40 },
    ]);
  });

  it("asks the backend for the requested page and category, not the whole catalog", async () => {
    const { result } = renderHook(
      () => useSymptomCatalog({ q: "درد", categoryId: "c1", limit: 50 }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(symptomApi.catalog).toHaveBeenCalledTimes(1);
    expect(symptomApi.catalog).toHaveBeenCalledWith({
      q: "درد",
      categoryId: "c1",
      limit: 50,
    });
    expect(symptomApi.searchCatalog).not.toHaveBeenCalled();
  });

  it("re-queries when the category or page window changes", async () => {
    const { result, rerender } = renderHook(
      ({ categoryId, limit }: { categoryId: string | null; limit: number }) =>
        useSymptomCatalog({ categoryId, limit }),
      { wrapper, initialProps: { categoryId: null as string | null, limit: 50 } },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(symptomApi.catalog).toHaveBeenCalledTimes(1);

    rerender({ categoryId: "c1", limit: 50 });
    await waitFor(() => expect(symptomApi.catalog).toHaveBeenCalledTimes(2));
    expect(symptomApi.catalog).toHaveBeenLastCalledWith({
      categoryId: "c1",
      limit: 50,
    });

    rerender({ categoryId: "c1", limit: 100 });
    await waitFor(() => expect(symptomApi.catalog).toHaveBeenCalledTimes(3));
    expect(symptomApi.catalog).toHaveBeenLastCalledWith({
      categoryId: "c1",
      limit: 100,
    });
  });

  it("loads the seeded categories once for the editing session", async () => {
    const { result, rerender } = renderHook(() => useSymptomCategories(), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([
      { id: "c1", name: "عمومی", symptom_count: 40 },
    ]);

    rerender(undefined);
    expect(symptomApi.categories).toHaveBeenCalledTimes(1);
  });
});
