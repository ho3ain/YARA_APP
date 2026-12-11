import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { lightTheme as mockTheme } from "@/src/theme/light";
import { CompanionCustomizationSheet } from "./CompanionCustomizationSheet";
import { useCompanionCustomizationStore } from "../state/useCompanionCustomizationStore";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

const mockUpdateCustomization = jest.fn();
jest.mock("@/src/lib/api/endpoints", () => ({
  connectionApi: {
    updateCustomization: (...args: any[]) => mockUpdateCustomization(...args),
  },
}));

function renderSheet(props: React.ComponentProps<typeof CompanionCustomizationSheet>) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <CompanionCustomizationSheet {...props} />
    </QueryClientProvider>,
  );
}

describe("CompanionCustomizationSheet", () => {
  beforeEach(() => {
    useCompanionCustomizationStore.getState().clearCustomizations();
    jest.clearAllMocks();
  });

  it("renders with title, alias input and color palette header", () => {
    renderSheet({
      visible: true,
      connectionId: "conn-1",
      originalName: "سارا رضایی",
      onClose: jest.fn(),
    });

    expect(screen.getByText("شخصی‌سازی همراه")).toBeTruthy();
    expect(screen.getByText("نام مستعار")).toBeTruthy();
    expect(screen.getByText("رنگ تم")).toBeTruthy();
    expect(screen.getByText("ذخیره")).toBeTruthy();
    expect(screen.getByText("انصراف")).toBeTruthy();
  });

  it("allows typing alias and saving to store and server", async () => {
    const onClose = jest.fn();
    mockUpdateCustomization.mockResolvedValue({ id: "conn-1" });

    renderSheet({
      visible: true,
      connectionId: "conn-1",
      originalName: "سارا رضایی",
      onClose,
    });

    // Tap on the alias row to open editing
    fireEvent.press(screen.getByLabelText("ویرایش نام مستعار"));

    const input = screen.getByPlaceholderText("مثال: مادر، همسر، پرستار شیفت");
    fireEvent.changeText(input, "مادر");

    const saveButton = screen.getByText("ذخیره");
    fireEvent.press(saveButton);

    await waitFor(() => {
      expect(useCompanionCustomizationStore.getState().getAlias("conn-1")).toBe("مادر");
      expect(onClose).toHaveBeenCalled();
    });
  });
});
