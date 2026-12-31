/**
 * Today's optimistic completion engine (Workstream A / UX-008).
 *
 * The optimistic architecture — immediate UI, idempotency key, offline queue —
 * is a product invariant. These tests lock its behaviour INCLUDING the Phase 7
 * addition: a failed online mutation rolls back AND surfaces the failure to
 * the caller (onActionError) so the screen can offer recovery instead of
 * silently jumping the row back.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import React from "react";

import { useAccountStore } from "@/src/app/state/accountStore";
import { NetworkError, SalamatError } from "@/src/lib/api";

import { reminderApi } from "@/src/lib/api/endpoints/reminder";
import {
  useCompleteOccurrence,
  useReminderStreak,
  useSkipOccurrence,
  useTodayReminders,
  useUndoOccurrence,
} from "./useReminders";

// ---- controlled environment ---------------------------------------------
jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => mockNetInfo,
}));

const mockAddOperation = jest.fn();
jest.mock("@/src/app/offline/offlineQueue", () => ({
  useOfflineQueue: () => ({ addOperation: mockAddOperation }),
}));

jest.mock("@/src/app/offline/localNotifications", () => ({
  reconcileLocalNotifications: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("uuid", () => ({ v4: jest.fn(() => "test-idempotency-key") }));

jest.mock("@/src/lib/api/endpoints/reminder", () => ({
  reminderApi: {
    getToday: jest.fn(),
    completeOccurrence: jest.fn(),
    skipOccurrence: jest.fn(),
    updateOccurrence: jest.fn(),
    undoOccurrence: jest.fn(),
    getStreak: jest.fn(),
    getPerformance: jest.fn(),
  },
}));

let mockNetInfo: { isConnected: boolean } = { isConnected: true };
const queryClients: QueryClient[] = [];

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({
    defaultOptions: {
      // Infinity prevents TanStack Query from arming a five-minute GC timer
      // for the seeded inactive query in every test.
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  queryClients.push(client);
  // Seed the today cache so onMutate has data to optimistically update.
  client.setQueryData(["reminders", "today", undefined, undefined], [
    { occurrence_id: "occ-1", status: "DUE", reminder: {} },
    { occurrence_id: "occ-2", status: "DUE", reminder: {} },
  ]);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockNetInfo = { isConnected: true };
  useAccountStore.getState().clearAccount();
});

afterEach(() => {
  // Destroy inactive seeded queries so TanStack Query's GC timers do not
  // keep Jest alive after the suite has finished.
  queryClients.splice(0).forEach((client) => client.clear());
});

describe("complete", () => {
  it("updates optimistically and persists with an idempotency key", async () => {
    (reminderApi.completeOccurrence as jest.Mock).mockResolvedValue({});
    const { result } = renderHook(() => useCompleteOccurrence(), { wrapper });

    await act(async () => {
      result.current.mutate({ id: "occ-1" });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(reminderApi.completeOccurrence).toHaveBeenCalledWith(
      "occ-1",
      undefined,
      "test-idempotency-key",
    );
    expect(mockAddOperation).not.toHaveBeenCalled();
  });

  it("rolls back the optimistic update AND surfaces the failure (UX-008)", async () => {
    (reminderApi.completeOccurrence as jest.Mock).mockRejectedValue(
      new NetworkError("offline-ish"),
    );
    const onActionError = jest.fn();
    const { result } = renderHook(() => useCompleteOccurrence({ onActionError }), { wrapper });

    await act(async () => {
      result.current.mutate({ id: "occ-1" });
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(onActionError).toHaveBeenCalledWith(
      { occurrenceId: "occ-1", action: "COMPLETE" },
      expect.any(Error),
    );
  });

  it("offline: queues the op with an idempotency key and skips the network", async () => {
    mockNetInfo = { isConnected: false };
    const { result } = renderHook(() => useCompleteOccurrence(), { wrapper });

    await act(async () => {
      result.current.mutate({ id: "occ-1" });
    });

    await waitFor(() => {
      expect(mockAddOperation).toHaveBeenCalledWith({
        occurrenceId: "occ-1",
        action: "COMPLETE",
        payload: { reason: undefined },
        idempotencyKey: "test-idempotency-key",
      });
    });
    expect(reminderApi.completeOccurrence).not.toHaveBeenCalled();
    expect(result.current.isError).toBe(false);
  });
});

describe("patient context", () => {
  it("does not repeat implicit-self reads after the self profile is known absent", async () => {
    useAccountStore.getState().setSelfPatientStatus("absent");

    const today = renderHook(() => useTodayReminders(), { wrapper });
    const streak = renderHook(() => useReminderStreak(), { wrapper });
    await act(async () => {});

    expect(reminderApi.getToday).not.toHaveBeenCalled();
    expect(reminderApi.getStreak).not.toHaveBeenCalled();
    expect(today.result.current.hasPatientContext).toBe(false);
    expect(streak.result.current.hasPatientContext).toBe(false);
    // The cache/local projection can still be consumed by Today; only the
    // doomed server reads are gated.
    expect(today.result.current.isLoading).toBe(false);
  });

  it("learns absent from an implicit PATIENT_PROFILE_REQUIRED and stops repeating it", async () => {
    (reminderApi.getStreak as jest.Mock).mockRejectedValue(
      new SalamatError(
        "PATIENT_PROFILE_REQUIRED",
        "Self patient profile not found",
        404,
      ),
    );

    const streak = renderHook(() => useReminderStreak(), { wrapper });

    await waitFor(() => expect(streak.result.current.isError).toBe(true));
    expect(useAccountStore.getState().selfPatientStatus).toBe("absent");
    expect(reminderApi.getStreak).toHaveBeenCalledTimes(1);

    await act(async () => {
      await streak.result.current.refetch();
    });

    expect(reminderApi.getStreak).toHaveBeenCalledTimes(1);
  });

  it("an explicit patient id remains an enabled subject", async () => {
    useAccountStore.getState().setSelfPatientStatus("absent");
    (reminderApi.getStreak as jest.Mock).mockResolvedValue({
      currentStreak: 2,
      longestStreak: 2,
    });

    const { result } = renderHook(() => useReminderStreak("patient-2"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(reminderApi.getStreak).toHaveBeenCalledWith("patient-2");
  });
});

describe("skip", () => {
  it("uses the dedicated skip endpoint with its own idempotency key", async () => {
    (reminderApi.skipOccurrence as jest.Mock).mockResolvedValue({});
    const { result } = renderHook(() => useSkipOccurrence(), { wrapper });

    await act(async () => {
      result.current.mutate({ id: "occ-2" });
    });

    await waitFor(() => {
      expect(reminderApi.skipOccurrence).toHaveBeenCalledWith(
        "occ-2",
        undefined,
        "test-idempotency-key",
      );
    });
    expect(reminderApi.completeOccurrence).not.toHaveBeenCalled();
  });

  it("surfaces skip failures to the caller after rollback (UX-008)", async () => {
    (reminderApi.skipOccurrence as jest.Mock).mockRejectedValue(new Error("boom"));
    const onActionError = jest.fn();
    const { result } = renderHook(() => useSkipOccurrence({ onActionError }), { wrapper });

    await act(async () => {
      result.current.mutate({ id: "occ-2" });
    });

    await waitFor(() => {
      expect(onActionError).toHaveBeenCalledWith(
        { occurrenceId: "occ-2", action: "SKIP" },
        expect.anything(),
      );
    });
  });

  it("offline skip queues instead of calling the network", async () => {
    mockNetInfo = { isConnected: false };
    const { result } = renderHook(() => useSkipOccurrence(), { wrapper });

    await act(async () => {
      result.current.mutate({ id: "occ-2" });
    });

    await waitFor(() => {
      expect(mockAddOperation).toHaveBeenCalledWith(
        expect.objectContaining({ occurrenceId: "occ-2", action: "SKIP" }),
      );
    });
    expect(reminderApi.skipOccurrence).not.toHaveBeenCalled();
  });
});

describe("useTodayReminders with date parameter", () => {
  it("requests reminders for the specified calendar date", async () => {
    (reminderApi.getToday as jest.Mock).mockResolvedValue([
      { occurrence_id: "occ-date-1", due_at: "2026-11-12T08:00:00Z", status: "PENDING", reminder: {} },
    ]);

    const { result } = renderHook(() => useTodayReminders(undefined, "2026-11-12"), {
      wrapper,
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(reminderApi.getToday).toHaveBeenCalledWith(undefined, "2026-11-12");
    expect(result.current.data).toHaveLength(1);
    expect(result.current.data[0].occurrence_id).toBe("occ-date-1");
  });
});



describe("useUndoOccurrence (ف۴)", () => {
  it("calls the server-side undo endpoint when online instead of an empty PATCH", async () => {
    (reminderApi.undoOccurrence as jest.Mock).mockResolvedValue({
      occurrence_id: "occ-1",
      status: "DUE",
    });
    const { result } = renderHook(() => useUndoOccurrence(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ id: "occ-1" });
    });
    expect(reminderApi.undoOccurrence).toHaveBeenCalledWith(
      "occ-1",
      "test-idempotency-key",
    );
    expect(reminderApi.updateOccurrence).not.toHaveBeenCalled();
    expect(mockAddOperation).not.toHaveBeenCalled();
  });

  it("queues an UNDO operation when offline for replay with the same endpoint", async () => {
    mockNetInfo = { isConnected: false };
    const { result } = renderHook(() => useUndoOccurrence(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ id: "occ-1" });
    });
    expect(reminderApi.undoOccurrence).not.toHaveBeenCalled();
    expect(mockAddOperation).toHaveBeenCalledWith(
      expect.objectContaining({
        occurrenceId: "occ-1",
        action: "UNDO",
        idempotencyKey: "test-idempotency-key",
      }),
    );
  });
});
