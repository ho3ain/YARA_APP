import { act, renderHook } from "@testing-library/react-native";
import { useCompanionCustomizationStore } from "./useCompanionCustomizationStore";

describe("useCompanionCustomizationStore", () => {
  beforeEach(() => {
    act(() => {
      useCompanionCustomizationStore.getState().clearCustomizations();
    });
  });

  it("sets and retrieves custom alias and theme color", () => {
    const { result } = renderHook(() => useCompanionCustomizationStore());

    expect(result.current.getAlias("conn-1", "پیش‌فرض")).toBe("پیش‌فرض");
    expect(result.current.getColorId("conn-1")).toBeNull();

    act(() => {
      result.current.setCustomization("conn-1", {
        alias: "مادر",
        colorId: "rose",
      });
    });

    expect(result.current.getAlias("conn-1", "پیش‌فرض")).toBe("مادر");
    expect(result.current.getColorId("conn-1")).toBe("rose");
  });

  it("sets and retrieves SMS and AI Voice Call channel preferences", () => {
    const { result } = renderHook(() => useCompanionCustomizationStore());

    expect(result.current.getSmsEnabled("conn-1")).toBe(true);
    expect(result.current.getCallEnabled("conn-1")).toBe(true);

    act(() => {
      result.current.setCustomization("conn-1", {
        sms_enabled: false,
        call_enabled: false,
      });
    });

    expect(result.current.getSmsEnabled("conn-1")).toBe(false);
    expect(result.current.getCallEnabled("conn-1")).toBe(false);
  });
});
