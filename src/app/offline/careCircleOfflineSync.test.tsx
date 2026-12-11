/**
 * Care Circle & Care Tasks offline sync test suite.
 * Verifies that care tasks (create, complete, confirm, cancel, assign),
 * handovers (create, acknowledge, decline), and connection mutes queue
 * cleanly offline and replay with their idempotency keys upon reconnection.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { useAuthStore } from "@/src/app/state/authStore";
import { accessTokenStore } from "@/src/lib/api/client";
import { careTasksApi } from "@/src/lib/api/endpoints/careTasks";
import { careHandoversApi } from "@/src/lib/api/endpoints/careHandovers";
import { connectionApi } from "@/src/lib/api/endpoints/connection";

import { useOfflineQueue } from "./offlineQueue";
import { useOfflineSync } from "./useOfflineSync";

jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({ isConnected: true, isInternetReachable: true }),
}));

jest.mock("@/src/lib/api/endpoints/careTasks", () => ({
  careTasksApi: {
    create: jest.fn().mockResolvedValue({ id: "task-1" }),
    complete: jest.fn().mockResolvedValue({ id: "task-1", status: "completed" }),
    confirm: jest.fn().mockResolvedValue({ id: "task-1", patient_confirmation_status: "confirmed" }),
    cancel: jest.fn().mockResolvedValue({ id: "task-1", status: "cancelled" }),
    assign: jest.fn().mockResolvedValue({ id: "task-1", assigned_to_user_id: "companion-2" }),
  },
}));

jest.mock("@/src/lib/api/endpoints/careHandovers", () => ({
  careHandoversApi: {
    create: jest.fn().mockResolvedValue({ id: "handover-1" }),
    acknowledge: jest.fn().mockResolvedValue({ id: "handover-1", status: "acknowledged" }),
    decline: jest.fn().mockResolvedValue({ id: "handover-1", status: "declined" }),
  },
}));

jest.mock("@/src/lib/api/endpoints/connection", () => ({
  connectionApi: {
    setNotificationMute: jest.fn().mockResolvedValue({}),
  },
}));

jest.mock("@/src/lib/api/endpoints/medication", () => ({
  medicationApi: {},
}));
jest.mock("@/src/lib/api/endpoints/reminder", () => ({
  reminderApi: {},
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

const OWNER_ID = "patient-user-1";

function makeWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

describe("Care Circle & Care Tasks offline sync", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    jest.clearAllMocks();
    useOfflineQueue.setState({
      queue: [],
      syncInProgress: false,
      lastSyncTime: null,
      errorCount: 0,
    });
    useAuthStore.setState({
      status: "authenticated",
      user: {
        user_id: OWNER_ID,
        phone: "09120000000",
        roles: ["patient"],
      } as any,
    });
    accessTokenStore.set("valid-token");
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  it("replays CREATE_CARE_TASK and removes from queue", async () => {
    useOfflineQueue.getState().addOperation({
      ownerUserId: OWNER_ID,
      action: "CREATE_CARE_TASK",
      payload: {
        body: {
          patient_id: "patient-1",
          title: "تعویض پانسمان",
          priority: "urgent",
        },
      },
      idempotencyKey: "idem-create-task-1",
    });

    const { result } = renderHook(() => useOfflineSync(), {
      wrapper: makeWrapper(queryClient),
    });

    await act(async () => {
      await result.current.processQueue();
    });

    expect(careTasksApi.create).toHaveBeenCalledWith(
      {
        patient_id: "patient-1",
        title: "تعویض پانسمان",
        priority: "urgent",
      },
      "idem-create-task-1",
    );
    expect(useOfflineQueue.getState().queue).toHaveLength(0);
  });

  it("replays COMPLETE_CARE_TASK with idempotency key", async () => {
    useOfflineQueue.getState().addOperation({
      ownerUserId: OWNER_ID,
      action: "COMPLETE_CARE_TASK",
      payload: { taskId: "task-123" },
      idempotencyKey: "idem-complete-task-123",
    });

    const { result } = renderHook(() => useOfflineSync(), {
      wrapper: makeWrapper(queryClient),
    });

    await act(async () => {
      await result.current.processQueue();
    });

    expect(careTasksApi.complete).toHaveBeenCalledWith(
      "task-123",
      "idem-complete-task-123",
    );
    expect(useOfflineQueue.getState().queue).toHaveLength(0);
  });

  it("replays CONFIRM_CARE_TASK", async () => {
    useOfflineQueue.getState().addOperation({
      ownerUserId: OWNER_ID,
      action: "CONFIRM_CARE_TASK",
      payload: { taskId: "task-456" },
      idempotencyKey: "idem-confirm-task-456",
    });

    const { result } = renderHook(() => useOfflineSync(), {
      wrapper: makeWrapper(queryClient),
    });

    await act(async () => {
      await result.current.processQueue();
    });

    expect(careTasksApi.confirm).toHaveBeenCalledWith("task-456");
    expect(useOfflineQueue.getState().queue).toHaveLength(0);
  });

  it("replays CANCEL_CARE_TASK", async () => {
    useOfflineQueue.getState().addOperation({
      ownerUserId: OWNER_ID,
      action: "CANCEL_CARE_TASK",
      payload: { taskId: "task-789" },
      idempotencyKey: "idem-cancel-task-789",
    });

    const { result } = renderHook(() => useOfflineSync(), {
      wrapper: makeWrapper(queryClient),
    });

    await act(async () => {
      await result.current.processQueue();
    });

    expect(careTasksApi.cancel).toHaveBeenCalledWith("task-789");
    expect(useOfflineQueue.getState().queue).toHaveLength(0);
  });

  it("replays ASSIGN_CARE_TASK", async () => {
    useOfflineQueue.getState().addOperation({
      ownerUserId: OWNER_ID,
      action: "ASSIGN_CARE_TASK",
      payload: { taskId: "task-100", assignedToUserId: "companion-5" },
      idempotencyKey: "idem-assign-task-100",
    });

    const { result } = renderHook(() => useOfflineSync(), {
      wrapper: makeWrapper(queryClient),
    });

    await act(async () => {
      await result.current.processQueue();
    });

    expect(careTasksApi.assign).toHaveBeenCalledWith("task-100", "companion-5");
    expect(useOfflineQueue.getState().queue).toHaveLength(0);
  });

  it("replays CREATE_CARE_HANDOVER", async () => {
    useOfflineQueue.getState().addOperation({
      ownerUserId: OWNER_ID,
      action: "CREATE_CARE_HANDOVER",
      payload: {
        body: {
          patient_id: "patient-1",
          to_user_id: "companion-3",
          summary: "داروهای صبح مصرف شد",
          open_items: "بررسی فشار خون بعدازظهر",
        },
      },
      idempotencyKey: "idem-handover-1",
    });

    const { result } = renderHook(() => useOfflineSync(), {
      wrapper: makeWrapper(queryClient),
    });

    await act(async () => {
      await result.current.processQueue();
    });

    expect(careHandoversApi.create).toHaveBeenCalledWith({
      patient_id: "patient-1",
      to_user_id: "companion-3",
      summary: "داروهای صبح مصرف شد",
      open_items: "بررسی فشار خون بعدازظهر",
    });
    expect(useOfflineQueue.getState().queue).toHaveLength(0);
  });

  it("replays RESPOND_CARE_HANDOVER (accept & decline)", async () => {
    useOfflineQueue.getState().addOperation({
      ownerUserId: OWNER_ID,
      action: "RESPOND_CARE_HANDOVER",
      payload: { handoverId: "handover-accept", accept: true },
      idempotencyKey: "idem-resp-1",
    });
    useOfflineQueue.getState().addOperation({
      ownerUserId: OWNER_ID,
      action: "RESPOND_CARE_HANDOVER",
      payload: { handoverId: "handover-decline", accept: false },
      idempotencyKey: "idem-resp-2",
    });

    const { result } = renderHook(() => useOfflineSync(), {
      wrapper: makeWrapper(queryClient),
    });

    await act(async () => {
      await result.current.processQueue();
    });

    expect(careHandoversApi.acknowledge).toHaveBeenCalledWith("handover-accept");
    expect(careHandoversApi.decline).toHaveBeenCalledWith("handover-decline");
    expect(useOfflineQueue.getState().queue).toHaveLength(0);
  });

  it("replays MUTE_CARE_CONNECTION", async () => {
    useOfflineQueue.getState().addOperation({
      ownerUserId: OWNER_ID,
      action: "MUTE_CARE_CONNECTION",
      payload: { connectionId: "conn-99", muted: true },
      idempotencyKey: "idem-mute-99",
    });

    const { result } = renderHook(() => useOfflineSync(), {
      wrapper: makeWrapper(queryClient),
    });

    await act(async () => {
      await result.current.processQueue();
    });

    expect(connectionApi.setNotificationMute).toHaveBeenCalledWith("conn-99", true);
    expect(useOfflineQueue.getState().queue).toHaveLength(0);
  });
});
