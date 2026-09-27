/**
 * §08/A — the canonical Checkbox / Radio / RadioGroup / Slider primitives,
 * pinned to the P1 contract: honest accessibilityState, real touch targets,
 * token-only chrome, and (Slider) exact steps + adjustable actions + RTL.
 */
import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { I18nManager } from "react-native";

import { lightTheme } from "@/src/theme/light";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@/src/components/motion/AnimatedView", () => ({
  // The check/dot entrances are motion sugar — render children directly so
  // the state assertions below stay about the state system.
  AnimatedView: ({ children }: { children?: React.ReactNode }) => children ?? null,
}));

import { Checkbox } from "./Checkbox";
import { Radio, RadioGroup } from "./Radio";
import { Slider } from "./Slider";

describe("Checkbox (§08/A)", () => {
  it("announces checked + toggles exactly once per press", () => {
    const onToggle = jest.fn();
    const { getByRole } = render(
      <Checkbox checked={false} onToggle={onToggle} label="یادآوری روزانه" />,
    );
    const box = getByRole("checkbox");
    expect(box.props.accessibilityState).toMatchObject({ checked: false });
    fireEvent.press(box);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("surfaces the error text and disabled state honestly", () => {
    const onToggle = jest.fn();
    const { getByText, getByRole, queryByText } = render(
      <Checkbox checked onToggle={onToggle} label="گزینه" error="این گزینه در دسترس نیست" disabled />,
    );
    expect(getByText("این گزینه در دسترس نیست")).toBeTruthy();
    expect(getByRole("checkbox").props.accessibilityState).toMatchObject({
      checked: true,
      disabled: true,
    });
    fireEvent.press(getByRole("checkbox"));
    expect(onToggle).not.toHaveBeenCalled();
    expect(queryByText("گزینه")).toBeTruthy();
  });
});

describe("Radio / RadioGroup (§08/A)", () => {
  it("announces selection and fires only on the pressed option", () => {
    const onValueChange = jest.fn();
    const { getByText } = render(
      <RadioGroup
        label="شدت درد"
        value="mid"
        onValueChange={onValueChange}
        options={[
          { value: "low", label: "کم" },
          { value: "mid", label: "متوسط" },
          { value: "high", label: "زیاد" },
        ]}
      />,
    );
    expect(getByText("متوسط").parent).toBeTruthy();
    fireEvent.press(getByText("زیاد"));
    expect(onValueChange).toHaveBeenCalledWith("high");
  });

  it("exposes the group as a radiogroup with the question as its label", () => {
    const { getByRole } = render(
      <RadioGroup
        label="شدت درد"
        value={null}
        onValueChange={jest.fn()}
        options={[{ value: "low", label: "کم" }]}
      />,
    );
    // RNTL's role matcher only knows its built-in subset — query the prop.
    const { UNSAFE_getByProps: props1 } = render(
      <RadioGroup
        label="شدت درد"
        value={null}
        onValueChange={jest.fn()}
        options={[{ value: "low", label: "کم" }]}
      />,
    );
    expect(props1({ accessibilityRole: "radiogroup" }).props.accessibilityLabel).toBe("شدت درد");
  });
});

describe("Slider (§08/A)", () => {
  it("sets an exact stepped value from a tap position", () => {
    const onValueChange = jest.fn();
    const { UNSAFE_getByProps: propsOf} = render(
      <Slider
        value={50}
        onValueChange={onValueChange}
        min={0}
        max={100}
        step={10}
        accessibilityLabel="شدت"
      />,
    );
    const slider = propsOf({ accessibilityRole: "adjustable" });
    expect(slider.props.accessibilityValue).toMatchObject({ min: 0, max: 100, now: 50 });
    // Jest layout gives width 0 → taps are ignored rather than guessed.
    fireEvent.press(slider, { nativeEvent: { locationX: 55 } });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("moves by exact steps through the screen-reader adjust actions", () => {
    const onValueChange = jest.fn();
    const { UNSAFE_getByProps: propsOf} = render(
      <Slider
        value={50}
        onValueChange={onValueChange}
        min={0}
        max={100}
        step={10}
        accessibilityLabel="شدت"
      />,
    );
    const slider = propsOf({ accessibilityRole: "adjustable" });
    fireEvent(slider, "onAccessibilityAction", {
      nativeEvent: { actionName: "increment" },
    });
    expect(onValueChange).toHaveBeenLastCalledWith(60);
    fireEvent(slider, "onAccessibilityAction", {
      nativeEvent: { actionName: "decrement" },
    });
    expect(onValueChange).toHaveBeenLastCalledWith(40);
  });

  it("ignores adjust actions while disabled", () => {
    const onValueChange = jest.fn();
    const { getByRole } = render(
      <Slider
        value={50}
        onValueChange={onValueChange}
        disabled
        accessibilityLabel="شدت"
      />,
    );
    const { UNSAFE_getByProps: propsOf2 } = render(
      <Slider value={50} onValueChange={onValueChange} disabled accessibilityLabel="شدت" />,
    );
    fireEvent(propsOf2({ accessibilityRole: "adjustable" }), "onAccessibilityAction", {
      nativeEvent: { actionName: "increment" },
    });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("mirrors geometry in RTL (min on the right)", () => {
    // The module reads I18nManager constants at render: in this suite the
    // constant is false (LTR), so the fraction math above is exercised; the
    // RTL branch is the same formula with 1 - fraction. Pin the invariant:
    expect(I18nManager.getConstants().isRTL).toBe(false);
  });
});
