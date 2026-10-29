type MockQueueOperation = {
  ownerUserId?: string;
  occurrenceId: string;
  action: string;
  payload: Record<string, unknown>;
  idempotencyKey: string;
};

const mockAuthState: {
  status: string;
  user: { user_id: string } | null;
  setSessionUser: jest.Mock;
  setUnauthenticated: jest.Mock;
} = {
  status: "authenticated",
  user: { user_id: "user-1" },
  setSessionUser: jest.fn(),
  setUnauthenticated: jest.fn(),
};

const mockQueueState: {
  queue: MockQueueOperation[];
  addOperation: jest.Mock<void, [MockQueueOperation]>;
} = {
  queue: [],
  addOperation: jest.fn((operation: MockQueueOperation) => {
    mockQueueState.queue.push(operation);
  }),
};

jest.mock("@expo/vector-icons", () => ({
  Ionicons: { font: {} },
}));

jest.mock("expo-font", () => ({
  loadAsync: jest.fn(async () => undefined),
}));

jest.mock("../state/authStore", () => {
  const useAuthStore = (selector: (state: typeof mockAuthState) => unknown) =>
    selector(mockAuthState);
  useAuthStore.getState = () => mockAuthState;
  return { useAuthStore };
});

jest.mock("../state/settingsStore", () => ({
  useSettingsStore: {
    getState: () => ({
      hydrate: jest.fn(),
      pull: jest.fn(),
      refreshDeviceState: jest.fn(),
    }),
  },
}));

jest.mock("@/src/lib/settings/installPrincipal", () => ({
  linkInstallPrincipalToAccount: jest.fn(async () => undefined),
}));

jest.mock("@/src/features/onboarding/state/introStore", () => ({
  useIntroStore: {
    getState: () => ({
      hydrate: jest.fn(async () => undefined),
      markSeen: jest.fn(async () => undefined),
    }),
  },
}));

jest.mock("./authBootstrap", () => ({
  bootstrapAuth: jest.fn(async () => null),
  installAuthEventBridge: jest.fn(() => () => undefined),
}));

jest.mock("./hydrateAccount", () => ({
  hydrateAccountFromUser: jest.fn(async () => undefined),
}));

jest.mock("./fonts", () => ({
  loadFonts: jest.fn(async () => true),
}));

jest.mock("@/src/app/offline/localNotifications", () => ({
  installNotificationTapRouting: jest.fn(() => () => undefined),
}));

jest.mock("@/src/app/offline/offlineQueue", () => {
  const useOfflineQueue = (
    selector: (state: typeof mockQueueState) => unknown,
  ) => selector(mockQueueState);
  useOfflineQueue.getState = () => mockQueueState;
  return { useOfflineQueue };
});

import { enqueueSymptomNotificationDismiss } from "./useAppBootstrap";

beforeEach(() => {
  mockAuthState.status = "authenticated";
  mockAuthState.user = { user_id: "user-1" };
  mockQueueState.queue = [];
  mockQueueState.addOperation.mockClear();
});

describe("enqueueSymptomNotificationDismiss", () => {
  it("queues one owner-scoped SKIP with a deterministic key for one occurrence", async () => {
    await enqueueSymptomNotificationDismiss({
      occurrenceId: "occurrence-1",
    });
    await enqueueSymptomNotificationDismiss({
      occurrenceId: "occurrence-1",
    });

    expect(mockQueueState.addOperation).toHaveBeenCalledTimes(1);
    expect(mockQueueState.queue).toEqual([
      {
        ownerUserId: "user-1",
        occurrenceId: "occurrence-1",
        action: "SKIP",
        payload: {},
        idempotencyKey: "symptom-notification-dismiss-occurrence-1",
      },
    ]);
  });

  it("does not create an unowned SKIP when the session is unauthenticated", async () => {
    mockAuthState.status = "unauthenticated";
    mockAuthState.user = null;

    await enqueueSymptomNotificationDismiss({
      occurrenceId: "occurrence-1",
    });

    expect(mockQueueState.addOperation).not.toHaveBeenCalled();
  });

  it("waits for a cold-start session restore before queueing the SKIP", async () => {
    mockAuthState.status = "bootstrapping";
    mockAuthState.user = null;
    setTimeout(() => {
      mockAuthState.status = "authenticated";
      mockAuthState.user = { user_id: "user-2" };
    }, 10);

    await enqueueSymptomNotificationDismiss({
      occurrenceId: "occurrence-cold",
    });

    expect(mockQueueState.queue).toEqual([
      {
        ownerUserId: "user-2",
        occurrenceId: "occurrence-cold",
        action: "SKIP",
        payload: {},
        idempotencyKey: "symptom-notification-dismiss-occurrence-cold",
      },
    ]);
  });
});
