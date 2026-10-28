import { accessTokenStore } from "@/src/lib/api/client";
import { settingsApi } from "@/src/lib/api/endpoints/settings";

import { usePinStore } from "./pinStore";

jest.mock("@/src/lib/api/endpoints/settings", () => ({
  settingsApi: {
    appLockState: jest.fn(),
  },
}));

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
  isAvailableAsync: jest.fn(async () => true),
}));

const appLockState = settingsApi.appLockState as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  accessTokenStore.clear();
  usePinStore.setState({
    isPinEnabled: false,
    isUnlocked: false,
    secretMissing: false,
    failures: 0,
    lockedUntil: null,
    serverState: null,
    lastError: null,
    checking: false,
    pendingRecoveryVerifier: null,
  });
});

afterAll(() => {
  accessTokenStore.clear();
});

describe("pinStore.checkPinStatus authentication gate", () => {
  it("does not call the protected app-lock endpoint before login", async () => {
    await usePinStore.getState().checkPinStatus();

    expect(appLockState).not.toHaveBeenCalled();
    expect(usePinStore.getState().serverState).toBeNull();
    expect(usePinStore.getState().checking).toBe(false);
  });

  it("reads the account app-lock state once a token exists", async () => {
    accessTokenStore.set("test-access-token");
    appLockState.mockResolvedValue({
      pin_enabled: true,
      pin_scheme: "pbkdf2-sha256",
      biometric_enabled: false,
      pin_set_at: "2026-10-28T00:00:00.000Z",
      consecutive_failures: 0,
      locked_until: null,
      recovery_available: true,
    });

    await usePinStore.getState().checkPinStatus();

    expect(appLockState).toHaveBeenCalledTimes(1);
    expect(usePinStore.getState().isPinEnabled).toBe(true);
    // Account expects a PIN but this test install has no envelope.
    expect(usePinStore.getState().secretMissing).toBe(true);
    expect(usePinStore.getState().isUnlocked).toBe(false);
  });
});
