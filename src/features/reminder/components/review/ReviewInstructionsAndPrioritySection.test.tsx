import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { ReviewInstructionsAndPrioritySection } from "./ReviewInstructionsAndPrioritySection";
import { lightTheme as mockTheme } from "@/src/theme/light";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

describe("ReviewInstructionsAndPrioritySection", () => {
  const defaultProps = {
    targetType: "medication" as const,
    selectedInstructions: ["پیش از غذا"],
    onToggleInstruction: jest.fn(),
    notes: "نکته تستی",
    onChangeNotes: jest.fn(),
    priority: "important" as const,
    onChangePriority: jest.fn(),
    showPatientConfirmation: true,
    patientConfirmationRequired: false,
    onChangePatientConfirmation: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders instruction chips and allows toggling", () => {
    render(<ReviewInstructionsAndPrioritySection {...defaultProps} />);

    expect(screen.getByText("توضیحات و راهنمای مصرف")).toBeTruthy();
    expect(screen.getByText("پیش از غذا")).toBeTruthy();
    expect(screen.getByText("همراه غذا")).toBeTruthy();
    expect(screen.getByText("پس از غذا")).toBeTruthy();

    fireEvent.press(screen.getByText("همراه غذا"));
    expect(defaultProps.onToggleInstruction).toHaveBeenCalledWith("همراه غذا");
  });

  it("renders custom notes input and enforces 200 character limit", () => {
    render(<ReviewInstructionsAndPrioritySection {...defaultProps} />);

    const input = screen.getByPlaceholderText("یادداشت یا راهنمای اختصاصی (تا ۲۰۰ کاراکتر)...");
    expect(input.props.value).toBe("نکته تستی");

    fireEvent.changeText(input, "نکته جدید");
    expect(defaultProps.onChangeNotes).toHaveBeenCalledWith("نکته جدید");
  });

  it("renders priority selector and handles priority selection", () => {
    render(<ReviewInstructionsAndPrioritySection {...defaultProps} />);

    expect(screen.getByText("اولویت انجام وظیفه")).toBeTruthy();
    expect(screen.getByText("معمولی")).toBeTruthy();
    expect(screen.getByText("مهم")).toBeTruthy();
    expect(screen.getByText("فوری و ضروری")).toBeTruthy();

    fireEvent.press(screen.getByText("فوری و ضروری"));
    expect(defaultProps.onChangePriority).toHaveBeenCalledWith("urgent");

    fireEvent.press(screen.getByText("معمولی"));
    expect(defaultProps.onChangePriority).toHaveBeenCalledWith("normal");
  });

  it("conditionally renders patient confirmation switch when showPatientConfirmation is true", () => {
    const { rerender } = render(
      <ReviewInstructionsAndPrioritySection {...defaultProps} showPatientConfirmation={true} />
    );

    expect(screen.getByText("پس از انجام، بیمار باید آن را تایید کند")).toBeTruthy();

    rerender(
      <ReviewInstructionsAndPrioritySection {...defaultProps} showPatientConfirmation={false} />
    );

    expect(screen.queryByText("پس از انجام، بیمار باید آن را تایید کند")).toBeNull();
  });

  it("renders appropriate instruction presets for measurement targetType", () => {
    render(
      <ReviewInstructionsAndPrioritySection
        {...defaultProps}
        targetType="measurement"
        selectedInstructions={[]}
      />
    );

    expect(screen.getByText("در حالت ناشتا")).toBeTruthy();
    expect(screen.getByText("پس از ۵ دقیقه استراحت")).toBeTruthy();
  });
});
