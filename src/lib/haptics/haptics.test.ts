let mockSettings: { local: { hapticsEnabled: boolean } } | undefined;

jest.mock("@/src/app/state/settingsStore", () => ({
  // The layer reads the user preference synchronously via getState()
  // (lib/haptics). Optional-chained: an undefined store must default to ON.
  useSettingsStore: {
    getState: () => mockSettings,
  },
}));

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn().mockResolvedValue(undefined),
  notificationAsync: jest.fn().mockResolvedValue(undefined),
  NotificationFeedbackType: { Success: "SUCCESS", Warning: "WARNING", Error: "ERROR" },
}));

import * as ExpoHaptics from "expo-haptics";
import { haptic, haptics } from "./index";

/**
 * P2-16 — semantic haptics: verify the EVENT→PLATFORM mapping, the user
 * setting gate, and failure safety. Platform vibration internals are out of
 * scope by contract (P2 §52).
 */
describe("semantic haptics layer", () => {
  beforeEach(() => {
    mockSettings = { local: { hapticsEnabled: true } };
    (ExpoHaptics.selectionAsync as jest.Mock).mockClear();
    (ExpoHaptics.notificationAsync as jest.Mock).mockClear();
  });

  it("maps selection to the subtle selectionAsync", () => {
    haptics.selection();
    expect(ExpoHaptics.selectionAsync).toHaveBeenCalledTimes(1);
    expect(ExpoHaptics.notificationAsync).not.toHaveBeenCalled();
  });

  it("maps toggle and sheetSnap to the same subtle class", () => {
    haptics.toggle();
    haptics.sheetSnap();
    expect(ExpoHaptics.selectionAsync).toHaveBeenCalledTimes(2);
  });

  it("maps success to notificationAsync(Success)", () => {
    haptics.success();
    expect(ExpoHaptics.notificationAsync).toHaveBeenCalledWith("SUCCESS");
  });

  it("maps error to notificationAsync(Error)", () => {
    haptics.error();
    expect(ExpoHaptics.notificationAsync).toHaveBeenCalledWith("ERROR");
  });

  it("fires NOTHING when the user disabled haptics (P2 §40)", () => {
    mockSettings = { local: { hapticsEnabled: false } };
    haptics.selection();
    haptics.error();
    expect(ExpoHaptics.selectionAsync).not.toHaveBeenCalled();
    expect(ExpoHaptics.notificationAsync).not.toHaveBeenCalled();
  });

  it("defaults to ON when the store is a test-double without state (§57)", () => {
    mockSettings = undefined as never;
    expect(() => haptics.selection()).not.toThrow();
    expect(ExpoHaptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  it("never surfaces a platform failure (§57)", async () => {
    (ExpoHaptics.selectionAsync as jest.Mock).mockRejectedValueOnce(
      new Error("native bridge missing"),
    );
    expect(() => haptic("selection")).not.toThrow();
    // Let the swallowed rejection settle — the fire-and-forget catch holds.
    await new Promise((r) => setTimeout(r, 0));
    expect(ExpoHaptics.selectionAsync).toHaveBeenCalledTimes(1);
  });
});
