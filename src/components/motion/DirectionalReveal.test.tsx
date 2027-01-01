import React, { useState } from "react";
import { Pressable, Text } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { withTiming } from "react-native-reanimated";

import { DirectionalReveal } from "./DirectionalReveal";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

// The global reanimated test setup freezes its exports, so spy through a
// local mock that wraps the real implementation with a recording
// withTiming (settles instantly to the target value, like the real mock).
jest.mock("react-native-reanimated", () => {
  const actual = jest.requireActual("react-native-reanimated");
  return {
    ...actual,
    default: actual.default ?? actual,
    View: actual.View ?? actual.default?.View,
    useSharedValue: actual.useSharedValue,
    useAnimatedStyle: actual.useAnimatedStyle,
    withTiming: jest.fn((toValue: number) => toValue),
  };
});

const mockWithTiming = withTiming as unknown as jest.Mock;

function KeyedHarness() {
  const [key, setKey] = useState(0);
  return (
    <Pressable testID="swap-key" onPress={() => setKey(1)}>
      <DirectionalReveal key={key} direction="next">
        <Text>محتوای روز</Text>
      </DirectionalReveal>
    </Pressable>
  );
}

describe("DirectionalReveal mount animation", () => {
  beforeEach(() => mockWithTiming.mockClear());

  it("animates in on mount (hosts remount it per day/month)", () => {
    render(
      <DirectionalReveal direction="next">
        <Text>محتوای روز</Text>
      </DirectionalReveal>,
    );
    expect(screen.getByText("محتوای روز")).toBeTruthy();
    expect(mockWithTiming).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ duration: expect.any(Number) }),
    );
  });

  it("replays the entrance when the host remounts it with a new key", () => {
    render(<KeyedHarness />);
    mockWithTiming.mockClear();
    fireEvent.press(screen.getByTestId("swap-key"));
    expect(mockWithTiming).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ duration: expect.any(Number) }),
    );
  });
});
