import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { applyDisplayPresets } from "@/src/theme/displayPresets";
import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";
import { AnimatedSwitch } from "./AnimatedSwitch";

let mockTheme = lightTheme;
const mockToggle = jest.fn();
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@/src/lib/haptics", () => ({ haptics: { toggle: () => mockToggle() } }));

beforeEach(() => mockToggle.mockClear());

it("exposes checked state and toggles exactly once in both themes and reduced motion", () => {
  const reduced = applyDisplayPresets(lightTheme, { yaraTheme: "classic", reduceMotion: true, highContrast: false, largeTouchTargets: false });
  for (const theme of [lightTheme, darkTheme, reduced]) {
    mockTheme = theme;
    const onChange = jest.fn();
    const view = render(<AnimatedSwitch label="گزینه" value={false} onValueChange={onChange} />);
    expect(screen.getByRole("switch").props.accessibilityState.checked).toBe(false);
    fireEvent.press(screen.getByLabelText("گزینه"));
    expect(onChange).toHaveBeenCalledWith(true);
    view.rerender(<AnimatedSwitch label="گزینه" value onValueChange={onChange} />);
    expect(screen.getByRole("switch").props.accessibilityState.checked).toBe(true);
    fireEvent.press(screen.getByLabelText("گزینه"));
    expect(onChange).toHaveBeenLastCalledWith(false);
    view.unmount();
  }
  expect(mockToggle).toHaveBeenCalledTimes(6);
});

it("keeps the optional identity and reason accessible, and a disabled switch cannot change or vibrate", () => {
  mockTheme = lightTheme;
  const change = jest.fn();
  render(<AnimatedSwitch label="قفل" value disabled testID="lock-switch" accessibilityHint="در دسترس نیست" onValueChange={change} />);
  const control = screen.getByTestId("lock-switch");
  expect(control.props.accessibilityRole).toBe("switch");
  expect(control.props.accessibilityState).toMatchObject({ checked: true, disabled: true });
  expect(control.props.accessibilityHint).toBe("در دسترس نیست");
  const pressable = screen.UNSAFE_getByType(AnimatedSwitch).children[0];
  if (typeof pressable === "string") throw new Error("Expected switch pressable");
  expect(pressable.props.disabled).toBe(true);
  pressable.props.onPress();
  expect(change).not.toHaveBeenCalled();
  expect(mockToggle).not.toHaveBeenCalled();
});
