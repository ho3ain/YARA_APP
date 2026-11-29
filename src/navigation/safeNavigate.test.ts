import { safeNavigate, resetNavigationLock } from "./safeNavigate";
import { navigationRef } from "./navigationRef";

jest.mock("./navigationRef", () => ({
  navigationRef: {
    isReady: jest.fn(() => true),
    navigate: jest.fn(),
  },
}));

describe("safeNavigate", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetNavigationLock();
  });

  it("navigates successfully on first call", () => {
    const success = safeNavigate("Root.CareNetwork" as any, { screen: "CareNetwork.Home" } as any);
    expect(success).toBe(true);
    expect(navigationRef.navigate).toHaveBeenCalledWith("Root.CareNetwork", {
      screen: "CareNetwork.Home",
    });
  });

  it("suppresses rapid duplicate taps to the same destination", () => {
    const first = safeNavigate("Root.CareNetwork" as any, { screen: "CareNetwork.Home" } as any);
    const duplicate = safeNavigate("Root.CareNetwork" as any, { screen: "CareNetwork.Home" } as any);

    expect(first).toBe(true);
    expect(duplicate).toBe(false);
    expect(navigationRef.navigate).toHaveBeenCalledTimes(1);
  });

  it("allows navigating to different destinations immediately", () => {
    const first = safeNavigate("Root.CareNetwork" as any, { screen: "CareNetwork.Home" } as any);
    const second = safeNavigate("Root.Progress" as any, { screen: "Progress.Home" } as any);

    expect(first).toBe(true);
    expect(second).toBe(true);
    expect(navigationRef.navigate).toHaveBeenCalledTimes(2);
  });

  it("returns false if navigationRef is not ready", () => {
    (navigationRef.isReady as jest.Mock).mockReturnValueOnce(false);
    const res = safeNavigate("Root.CareNetwork" as any);
    expect(res).toBe(false);
    expect(navigationRef.navigate).not.toHaveBeenCalled();
  });
});
