import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";
import { ProfileCompletionCallout, COMPLETION_HEADING } from "./ProfileCompletionCallout";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));

describe("compact profile completion action", () => {
  it.each([lightTheme, darkTheme])("uses one text and a compact touchable action", (theme) => {
    mockTheme = theme;
    const onPress = jest.fn();
    const { getByTestId, getByText, queryByText } = render(<ProfileCompletionCallout completion={{ status: "incomplete", missing: ["نام"] }} onPress={onPress} />);
    expect(getByText(COMPLETION_HEADING)).toBeTruthy();
    expect(queryByText(/باقی‌مانده:/)).toBeNull();
    const action = getByTestId("profile-completion-callout");
    const style = StyleSheet.flatten(action.props.style);
    expect(style.minHeight).toBeGreaterThanOrEqual(44);
    expect(style.alignSelf).toBe("center");
    expect(style.minHeight).toBeGreaterThanOrEqual(theme.accessibility.touchTarget);
    fireEvent.press(action);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it.each([{ status: "unknown" as const }, { status: "complete" as const }])("hides when status is $status", (completion) => {
    const { queryByTestId } = render(<ProfileCompletionCallout completion={completion} onPress={() => {}} />);
    expect(queryByTestId("profile-completion-callout")).toBeNull();
  });
});
