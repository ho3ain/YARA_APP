/**
 * The +7d scheduling window (Prompt 14).
 *
 * The original defect: device-local notifications were reconciled against
 * TODAY only, so a reminder created for tomorrow never got a notification
 * until tomorrow's Today screen loaded. What is pinned here: the window hook
 * pulls a now→+7d range from the contract-backed endpoint and feeds the SAME
 * reconcile, and the foreground edge (the moment a permission flip, a timezone
 * move, or a cross-device edit becomes visible) re-runs it.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, waitFor } from "@testing-library/react-native";

import { useAccountStore } from "@/src/app/state/accountStore";

import { useNotificationWindowSync, NOTIFICATION_WINDOW_DAYS } from "./useReminders";

jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({ isConnected: true, isInternetReachable: true }),
}));

jest.mock("@/src/app/offline/offlineQueue", () => ({
  useOfflineQueue: () => ({ enqueue: jest.fn(), flush: jest.fn() }),
}));

jest.mock("uuid", () => ({ v4: jest.fn(() => "test-idempotency-key") }));

const mockGetOccurrenceRange = jest.fn();
const mockReconcile = jest.fn(async () => undefined);
const mockAppStateHandlers: (() => void)[] = [];

jest.mock("@/src/lib/api/endpoints/reminder", () => ({
  reminderApi: {
    getOccurrenceRange: (fromIso: string, toIso: string, patientId?: string) =>
      mockGetOccurrenceRange(fromIso, toIso, patientId),
  },
}));

jest.mock("@/src/app/offline/localNotifications", () => ({
  reconcileLocalNotifications: (...args: unknown[]) => mockReconcile(...(args as [])),
  onAppActive: (handler: () => void) => {
    mockAppStateHandlers.push(handler);
    return () => undefined;
  },
}));

function Probe() {
  useNotificationWindowSync(undefined);
  return null;
}

function renderProbe() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 } },
  });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <Probe />
    </QueryClientProvider>,
  );
  return { queryClient, ...utils };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockAppStateHandlers.length = 0;
  mockGetOccurrenceRange.mockResolvedValue([]);
  useAccountStore.getState().clearAccount();
});

describe("useNotificationWindowSync", () => {
  it("requests a now→+7d window and reconciles the result", async () => {
    const before = Date.now();
    renderProbe();

    await waitFor(() => expect(mockReconcile).toHaveBeenCalled());
    const [fromIso, toIso] = mockGetOccurrenceRange.mock.calls[0]!;
    const from = new Date(String(fromIso)).getTime();
    const to = new Date(String(toIso)).getTime();
    expect(from).toBeGreaterThanOrEqual(before - 60_000);
    expect(to - from).toBeCloseTo(NOTIFICATION_WINDOW_DAYS * 24 * 60 * 60 * 1000, -4);
  });

  it("does not request the server window when no patient subject exists yet", async () => {
    useAccountStore.getState().setSelfPatientStatus("absent");
    renderProbe();

    // Give React Query the same tick in which an enabled query would start.
    await Promise.resolve();
    expect(mockGetOccurrenceRange).not.toHaveBeenCalled();
  });

  it("a failed window feeds nothing into the reconcile — scheduling is best-effort over domain state", async () => {
    mockGetOccurrenceRange.mockRejectedValue(new Error("offline"));
    renderProbe();

    await waitFor(() => expect(mockGetOccurrenceRange).toHaveBeenCalled());
    expect(mockReconcile).not.toHaveBeenCalled();
  });

  it("the foreground edge re-runs the window — permission/timezone/cross-device edits land", async () => {
    renderProbe();
    await waitFor(() => expect(mockReconcile).toHaveBeenCalledTimes(1));

    expect(mockAppStateHandlers).toHaveLength(1);
    mockGetOccurrenceRange.mockClear();
    mockGetOccurrenceRange.mockResolvedValue([]);

    // The OS moved the app back to the foreground.
    mockAppStateHandlers[0]!();

    await waitFor(() => expect(mockGetOccurrenceRange).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mockReconcile).toHaveBeenCalledTimes(2));
  });
});
