import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { TextInput } from "react-native";
import { lightTheme } from "@/src/theme/light";
import { CodeInput } from "./CodeInput";

/**
 * CodeInput — canonical 6-box code field.
 *
 * Phase 6 additions under test: Persian-digit normalization (a Persian-digit
 * keystroke fills the box instead of being dropped), paste handling, per-box
 * accessibility labels/state, and the error/disabled surfaces.
 */


let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));


function boxes() {
  // Every box is a TextInput; they appear in DOM order (rightmost visual box
  // first under RTL row-reverse is irrelevant to the test — we query by a11y
  // label index).
  return screen.UNSAFE_queryAllByType(TextInput);
}

describe("CodeInput", () => {
  it("accepts Latin digits and reports completion through onChange", () => {
    const onChange = jest.fn();
    render(<CodeInput value="" onChange={onChange} />);
    fireEvent.changeText(boxes()[0], "4");
    expect(onChange).toHaveBeenCalledWith("4");
  });

  it("normalizes Persian digits to Latin at the input boundary", () => {
    const onChange = jest.fn();
    render(<CodeInput value="" onChange={onChange} />);
    fireEvent.changeText(boxes()[0], "۴");
    expect(onChange).toHaveBeenCalledWith("4");
  });

  it("normalizes a Persian-digit paste", () => {
    const onChange = jest.fn();
    render(<CodeInput value="" onChange={onChange} />);
    fireEvent(boxes()[0], "onChange", {
      nativeEvent: { text: "۱۲۳۴۵۶" },
    });
    expect(onChange).toHaveBeenCalledWith("123456");
  });

  it("labels every box for assistive technology", () => {
    render(<CodeInput value="۱۲" onChange={() => {}} accessibilityLabel="کد تأیید" />);
    expect(screen.getByLabelText("کد تأیید، رقم ۱ از ۶")).toBeTruthy();
    expect(screen.getByLabelText("کد تأیید، رقم ۶ از ۶")).toBeTruthy();
    expect(
      screen.getByLabelText("کد تأیید، ۲ رقم از ۶ وارد شده"),
    ).toBeTruthy();
  });

  it("shows the error text below the boxes", () => {
    render(<CodeInput value="" onChange={() => {}} error="کد نامعتبر است" />);
    expect(screen.getByText("کد نامعتبر است")).toBeTruthy();
  });

  it("disables every box when disabled", () => {
    render(<CodeInput value="" onChange={() => {}} disabled />);
    for (const box of boxes()) {
      expect(box.props.editable).toBe(false);
    }
  });

  it("wires SMS autofill hints only when otpAutofill is set", () => {
    const { rerender } = render(<CodeInput value="" onChange={() => {}} otpAutofill />);
    expect(boxes()[0].props.autoComplete).toBe("sms-otp");
    expect(boxes()[0].props.textContentType).toBe("oneTimeCode");
    rerender(<CodeInput value="" onChange={() => {}} />);
    expect(boxes()[0].props.autoComplete).toBe("off");
    expect(boxes()[0].props.textContentType).toBeUndefined();
  });
});
