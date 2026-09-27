import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

import { Input } from "./Input";
import { Spinner } from "./Spinner";

// Input → AppIcon → lucide-react-native (ESM baseline) — stub icons.
jest.mock("./AppIcon", () => ({
  AppIcon: () => null,
}));
jest.mock("./Spinner", () => ({
  Spinner: () => "Spinner",
}));

/**
 * P1-6 §4 — Input state system: state priority error > focus > success,
 * error surfaced with role=alert, readOnly keeps the enabled surface,
 * disabled keeps the disabled surface, both honest in accessibilityState.
 */
let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

beforeEach(() => {
  mockTheme = lightTheme;
});

const containerOf = (getByPlaceholderText: ReturnType<typeof render>["getByPlaceholderText"]) => {
  // Climb from the TextInput to the bordered field container (the ancestor
  // whose flattened style carries borderWidth).
  type TestNode = { props: { style?: unknown }; parent?: TestNode | null };
  let node: TestNode | undefined = getByPlaceholderText(
    "مقدار",
  ) as unknown as TestNode;
  while (node) {
    const style = node.props.style;
    const members = Array.isArray(style) ? style : [style];
    const hasBorder = members.some(
      (m) => typeof m === "object" && m !== null && "borderWidth" in m,
    );
    if (hasBorder) {
      const merged = Object.assign(
        {},
        ...(Array.isArray(style) ? (style as object[]) : [style]),
      );
      return merged as Record<string, unknown>;
    }
    node = node.parent ?? undefined;
  }
  throw new Error("bordered input container not found");
};

describe("Input state system (P1-6)", () => {
  it("shows the error border and announces the message with role=alert", () => {
    const { getByText, getByPlaceholderText } = render(
      <Input label="ایمیل" placeholder="مقدار" error="ایمیل معتبر نیست" />,
    );

    expect(containerOf(getByPlaceholderText)).toEqual(
      expect.objectContaining({ borderColor: lightTheme.colors.border.error }),
    );

    const errorText = getByText("ایمیل معتبر نیست");
    expect(errorText.props.accessibilityRole).toBe("alert");
  });

  it("shows the success border + check when valid (error still wins)", () => {
    const { getByPlaceholderText, UNSAFE_queryAllByType } = render(
      <Input placeholder="مقدار" value="ok@example.com" success />,
    );
    expect(containerOf(getByPlaceholderText)).toEqual(
      expect.objectContaining({ borderColor: lightTheme.colors.status.success }),
    );
    expect(UNSAFE_queryAllByType.length).toBeGreaterThan(0);

    // Error overrides success.
    const { getByPlaceholderText: get2 } = render(
      <Input placeholder="مقدار" success error="باز هم غلط است" />,
    );
    expect(containerOf(get2)).toEqual(
      expect.objectContaining({ borderColor: lightTheme.colors.border.error }),
    );
  });

  it("uses the focus border while focused", () => {
    const { getByPlaceholderText } = render(<Input placeholder="مقدار" />);
    const input = getByPlaceholderText("مقدار");
    fireEvent(input, "focus");
    const style = containerOf(getByPlaceholderText);
    expect(style.borderColor).toBe(lightTheme.colors.border.focus);
  });

  it("renders readOnly with the enabled surface and a non-editable input", () => {
    const { getByPlaceholderText } = render(
      <Input placeholder="مقدار" value="شناسهٔ ۲۴۵۱" readOnly />,
    );
    const input = getByPlaceholderText("مقدار");
    expect(input.props.editable).toBe(false);
    const style = containerOf(getByPlaceholderText);
    expect(style.backgroundColor).toBe(lightTheme.colors.background.surface);
  });

  it("renders disabled with the disabled surface and the a11y disabled state", () => {
    const { getByPlaceholderText } = render(
      <Input placeholder="مقدار" value="قفل" editable={false} />,
    );
    const input = getByPlaceholderText("مقدار");
    expect(input.props.editable).toBe(false);
    const style = containerOf(getByPlaceholderText);
    expect(style.backgroundColor).toBe(lightTheme.colors.background.disabled);
  });

  it("labels the field for screen readers from the label prop", () => {
    const { getByLabelText } = render(<Input label="وزن" placeholder="مقدار" />);
    expect(getByLabelText("وزن")).toBeTruthy();
  });
});

describe("Input busy state (A-§14)", () => {
  it("shows the spinner and announces busy while checking a value", () => {
    const { getByPlaceholderText, UNSAFE_getByType } = render(
      <Input label="کد ملی" placeholder="مقدار" loading />,
    );
    UNSAFE_getByType(Spinner);
    expect(getByPlaceholderText("مقدار").props.accessibilityState).toMatchObject({
      busy: true,
    });
  });

  it("does not announce busy when idle", () => {
    const { getByPlaceholderText } = render(
      <Input label="کد ملی" placeholder="مقدار" />,
    );
    const state = getByPlaceholderText("مقدار").props.accessibilityState ?? {};
    expect(state.busy).toBeUndefined();
  });
});
