/**
 * useIsOffline — the false-offline guard.
 *
 * NetInfo crying "disconnected" on LAN/Expo Go must not paint the offline
 * banner while the API answers. Offline is declared only when the real
 * backend probe also fails.
 */

import { renderHook, act } from "@testing-library/react-native";
import { useIsOffline, probeApiReachable } from "./useIsOffline";

let mockIsConnected: boolean | null = true;
jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({ isConnected: mockIsConnected }),
}));

const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

beforeEach(() => {
  jest.clearAllMocks();
  mockIsConnected = true;
});

describe("useIsOffline", () => {
  it("is online when NetInfo says connected", () => {
    const { result } = renderHook(() => useIsOffline());
    expect(result.current).toBe(false);
  });

  it("treats unknown (null) as online — no cold-start flash", () => {
    mockIsConnected = null;
    const { result } = renderHook(() => useIsOffline());
    expect(result.current).toBe(false);
  });

  it("does NOT declare offline while the API probe answers", async () => {
    mockIsConnected = false;
    mockFetch.mockResolvedValue({ status: 404 });
    const { result } = renderHook(() => useIsOffline());
    await act(async () => {});
    expect(result.current).toBe(false);
  });

  it("declares offline only when the probe also fails at network level", async () => {
    mockIsConnected = false;
    mockFetch.mockRejectedValue(new TypeError("Network request failed"));
    const { result } = renderHook(() => useIsOffline());
    await act(async () => {});
    expect(result.current).toBe(true);
  });
});

describe("probeApiReachable", () => {
  it("any HTTP response counts as reachable", async () => {
    mockFetch.mockResolvedValue({ status: 401 });
    await expect(probeApiReachable()).resolves.toBe(true);
  });

  it("a network error counts as unreachable", async () => {
    mockFetch.mockRejectedValue(new TypeError("Network request failed"));
    await expect(probeApiReachable()).resolves.toBe(false);
  });
});
