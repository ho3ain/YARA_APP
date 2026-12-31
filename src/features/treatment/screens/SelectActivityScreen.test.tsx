import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation/routes";
import { SelectActivityScreen } from "./SelectActivityScreen";
const mockTheme = lightTheme; const mockNavigate = jest.fn(); const mockBack = jest.fn(); const mockCatalog = jest.fn();
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: mockBack }),
  useRoute: () => ({ params: {} }),
}));
jest.mock("../hooks/useActivities", () => ({ useActivityTemplates: (...args: unknown[]) => mockCatalog(...args) }));
beforeEach(() => { jest.clearAllMocks(); mockCatalog.mockReturnValue({ data: [ { id: "a", key: "walk", name: "پیاده‌روی", category: "فعالیت بدنی", metric_type: "duration", default_unit: "دقیقه" }, { id: "b", key: "water", name: "نوشیدن آب", category: "تغذیه و نوشیدنی", metric_type: "volume", default_unit: "لیوان" } ], isLoading: false, isError: false }); });
it("lists the full catalog, filters locally and selects its actual id", () => {
  render(<SelectActivityScreen />); expect(screen.getByText("پیاده‌روی")).toBeTruthy(); expect(screen.getByText("نوشیدن آب")).toBeTruthy();
  fireEvent.changeText(screen.getByPlaceholderText("نام فعالیت را جست‌وجو کنید"), "آب"); expect(screen.queryByText("پیاده‌روی")).toBeNull(); expect(screen.getByText("نوشیدن آب")).toBeTruthy();
  expect(mockCatalog.mock.calls.every(call => call.length === 0)).toBe(true);
  fireEvent.press(screen.getByLabelText("نوشیدن آب")); expect(mockNavigate).toHaveBeenCalledWith(Routes.Treatment.ActivityRecipient, { activityDetails: { templateId: "b", displayName: "نوشیدن آب", metricType: "volume", unitCode: "لیوان" } });
});
it("routes the actual custom name without inventing a template id", () => {
  render(<SelectActivityScreen />); fireEvent.changeText(screen.getByPlaceholderText("نام فعالیت را جست‌وجو کنید"), "فعالیت من"); fireEvent.press(screen.getByLabelText("ثبت با نام دلخواه"));
  expect(mockNavigate).toHaveBeenCalledWith(Routes.Treatment.ActivityRecipient, { activityDetails: { customName: "فعالیت من", displayName: "فعالیت من", metricType: "completion", unitCode: null } });
});
