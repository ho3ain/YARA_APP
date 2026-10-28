import { nativeStackScreenOptions } from "./screenOptions";

describe("nativeStackScreenOptions", () => {
  it("keeps one hidden-native-header contract for screen-owned headers", () => {
    expect(nativeStackScreenOptions.headerShown).toBe(false);
  });

  it("uses the same native horizontal push and edge back gesture everywhere", () => {
    expect(nativeStackScreenOptions).toMatchObject({
      animation: "slide_from_right",
      animationMatchesGesture: true,
      animationTypeForReplace: "push",
      gestureEnabled: true,
    });
  });
});
