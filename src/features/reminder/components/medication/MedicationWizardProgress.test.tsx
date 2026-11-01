import React from "react";
import { render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import type { ReactTestInstance } from "react-test-renderer";
import { lightTheme } from "@/src/theme/light";
import { MedicationWizardProgress } from "./MedicationWizardProgress";
const mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
it("grows from the physical left toward the right independently of RTL", () => {
  const { getByLabelText, rerender } = render(<MedicationWizardProgress step={2} />);
  const bar = getByLabelText("پیشرفت ثبت برنامه دارویی");
  expect(StyleSheet.flatten(bar.props.style).direction).toBe("ltr");
  const fill = StyleSheet.flatten((bar.children[0] as ReactTestInstance).props.style);
  expect(fill.left).toBe(0); expect(fill.width).toBe(`${2 / 7 * 100}%`);
  rerender(<MedicationWizardProgress step={7} />);
  expect(StyleSheet.flatten((getByLabelText("پیشرفت ثبت برنامه دارویی").children[0] as ReactTestInstance).props.style).width).toBe("100%");
});
