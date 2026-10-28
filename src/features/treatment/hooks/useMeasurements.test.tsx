import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import React from "react";

import { useAuthStore } from "@/src/app/state/authStore";
import { measurementApi } from "@/src/lib/api/endpoints/measurement";
import { reminderApi } from "@/src/lib/api/endpoints/reminder";

import { useLogMeasurement } from "./useMeasurements";

let mockConnected = true;
const mockAddOperation = jest.fn();

jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({
    isConnected: mockConnected,
    isInternetReachable: mockConnected,
  }),
}));

jest.mock("uuid", () => ({ v4: jest.fn(() => "measurement-attempt") }));

jest.mock("@/src/lib/api/endpoints/measurement", () => ({
  measurementApi: {
    createRecord: jest.fn(),
  },
}));

jest.mock("@/src/lib/api/endpoints/reminder", () => ({
  reminderApi: {
    completeOccurrence: jest.fn(),
  },
}));

jest.mock("@/src/app/offline/offlineQueue", () => ({
  useOfflineQueue: () => ({ addOperation: mockAddOperation }),
}));

jest.mock("@/src/features/today/hooks/useReminders", () => ({
  reminderKeys: {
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

const record = { value: 120 } as never;

beforeEach(() => {
  jest.clearAllMocks();
  mockConnected = true;
  useAuthStore.getState().setSessionUser({
    user_id: "user-1",
    email: null,
    role: "patient",
    onboarding_completed: true,
  } as never);
  (measurementApi.createRecord as jest.Mock).mockResolvedValue({});
  (reminderApi.completeOccurrence as jest.Mock).mockResolvedValue({});
});

afterAll(() => {
  useAuthStore.getState().setUnauthenticated();
});

describe("useLogMeasurement", () => {
  it("creates the measurement once, then completes its occurrence", async () => {
    const { result } = renderHook(() => useLogMeasurement(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        occurrenceId: "occurrence-1",
        patientId: "patient-1",
        record,
      });
    });

    expect(measurementApi.createRecord).toHaveBeenCalledTimes(1);
    expect(measurementApi.createRecord).toHaveBeenCalledWith(
      "patient-1",
      record,
      "measurement-attempt",
    );
    expect(reminderApi.completeOccurrence).toHaveBeenCalledWith(
      "occurrence-1",
      undefined,
      "measurement-attempt-complete",
    );
    expect(mockAddOperation).not.toHaveBeenCalled();
  });

  it("queues an owner-scoped operation offline without touching the API", async () => {
    mockConnected = false;
    const { result } = renderHook(() => useLogMeasurement(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        occurrenceId: "occurrence-1",
        patientId: "patient-1",
        record,
      });
    });

    await waitFor(() => expect(mockAddOperation).toHaveBeenCalled());
    expect(mockAddOperation).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerUserId: "user-1",
        occurrenceId: "occurrence-1",
        action: "LOG_MEASUREMENT",
        idempotencyKey: "measurement-attempt",
      }),
    );
    expect(measurementApi.createRecord).not.toHaveBeenCalled();
    expect(reminderApi.completeOccurrence).not.toHaveBeenCalled();
  });
});
