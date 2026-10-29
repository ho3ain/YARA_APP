import * as Font from "expo-font";

import {
  areCustomFontsAvailable,
  resolveFontFamily,
  setCustomFontsAvailable,
} from "@/src/constants/fonts";
import { loadFonts } from "./fonts";

/**
 * P0-3 regression guard — the real font contract:
 *  - bootstrap registers Vazirmatn + Inter per weight (400/500/600/700)
 *  - weight→family resolution goes through the single resolver
 *  - a load failure degrades to the system font and never throws
 */
jest.mock("expo-font", () => ({
  loadAsync: jest.fn(),
}));

const mockedLoad = Font.loadAsync as jest.Mock;

describe("font registry (constants/fonts)", () => {
  beforeEach(() => {
    setCustomFontsAvailable(true);
    mockedLoad.mockReset();
  });

  it("resolves per-weight families for the Persian slot", () => {
    expect(resolveFontFamily("persian", "400")).toBe("Vazirmatn");
    expect(resolveFontFamily("persian", "500")).toBe("Vazirmatn-Medium");
    expect(resolveFontFamily("persian", "600")).toBe("Vazirmatn-SemiBold");
    expect(resolveFontFamily("persian", "700")).toBe("Vazirmatn-Bold");
  });

  it("resolves per-weight families for the English slot", () => {
    expect(resolveFontFamily("english", "400")).toBe("Inter");
    expect(resolveFontFamily("english", "600")).toBe("Inter-SemiBold");
  });

  it("maps an unknown/absent weight to the Regular registration", () => {
    expect(resolveFontFamily("persian", "900")).toBe("Vazirmatn");
    expect(resolveFontFamily("english")).toBe("Inter");
  });

  it("returns undefined for the system slot", () => {
    expect(resolveFontFamily("system", "600")).toBeUndefined();
  });
});

describe("bootstrap loadFonts()", () => {
  beforeEach(() => {
    setCustomFontsAvailable(true);
    mockedLoad.mockReset();
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("registers all eight YARA families (Vazirmatn ×4 + Inter ×4)", async () => {
    mockedLoad.mockResolvedValue(undefined);

    await loadFonts();

    const families = Object.keys(mockedLoad.mock.calls[0][0]);
    expect(families).toEqual(
      expect.arrayContaining([
        "Vazirmatn",
        "Vazirmatn-Medium",
        "Vazirmatn-SemiBold",
        "Vazirmatn-Bold",
        "Inter",
        "Inter-Medium",
        "Inter-SemiBold",
        "Inter-Bold",
      ]),
    );
    expect(families).toHaveLength(8);
    expect(areCustomFontsAvailable()).toBe(true);
  });

  it("falls back to system fonts (and never throws) when loading fails", async () => {
    mockedLoad.mockRejectedValue(new Error("asset unavailable"));

    await expect(loadFonts()).resolves.toBe(false);

    // The resolver flips off → every AppText renders the system font.
    expect(areCustomFontsAvailable()).toBe(false);
    expect(resolveFontFamily("persian", "600")).toBeUndefined();

    // …and the flag is reversible (e.g. a retry path in tests/dev).
    setCustomFontsAvailable(true);
    expect(resolveFontFamily("persian", "600")).toBe("Vazirmatn-SemiBold");
  });
});
