import React from "react";
import { Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

import { Card } from "./Card";

/**
 * P1-6 §5 — Card classification: interactive cards are buttons to the
 * platform; static cards never pretend. selected/disabled honest in a11y.
 */
let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

beforeEach(() => {
  mockTheme = lightTheme;
});

describe("Card state system (P1-6)", () => {
  it("exposes interactive cards as buttons with selected/disabled states", () => {
    const onPress = jest.fn();
    const { getByRole } = render(
      <Card interactive onPress={onPress} selected>
        <Text>انتخاب من</Text>
      </Card>,
    );

    const card = getByRole("button");
    expect(card.props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true, disabled: false }),
    );

    fireEvent.press(card);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("keeps static cards free of any button role", () => {
    const { queryByRole, getByText } = render(
      <Card>
        <Text>فقط محتوا</Text>
      </Card>,
    );

    expect(queryByRole("button")).toBeNull();
    expect(getByText("فقط محتوا")).toBeTruthy();
  });

  it("marks interactive disabled cards as disabled and blocks presses", () => {
    const onPress = jest.fn();
    const { getByRole } = render(
      <Card interactive onPress={onPress} disabled>
        <Text>قفل</Text>
      </Card>,
    );

    const card = getByRole("button");
    expect(card.props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true }),
    );
    fireEvent.press(card);
    expect(onPress).not.toHaveBeenCalled();
  });
});
