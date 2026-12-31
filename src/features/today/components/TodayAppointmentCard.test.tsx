import React from "react";
import { render, screen } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { TodayAppointmentCard } from "./TodayAppointmentCard";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@/src/lib/haptics", () => ({
  haptics: { selection: jest.fn() },
}));

const baseBooking = {
  booking_id: "b-1",
  status: "CONFIRMED",
  pricing_snapshot: {
    doctor_name: "دکتر علی کریمی",
    doctor_specialty: "متخصص داخلی",
    starts_at: new Date().toISOString(),
  },
} as any;

describe("TodayAppointmentCard (ف۹)", () => {
  it("does not show a fake verified badge when no verification field exists", () => {
    render(<TodayAppointmentCard booking={baseBooking} onPress={jest.fn()} />);
    expect(screen.getByText("پزشک")).toBeTruthy();
    expect(screen.queryByTestId("appointment-verified-badge")).toBeNull();
  });

  it("shows the verified badge only when the booking carries a real flag", () => {
    const booking = {
      ...baseBooking,
      pricing_snapshot: {
        ...baseBooking.pricing_snapshot,
        doctor_verified: true,
      },
    };
    render(<TodayAppointmentCard booking={booking} onPress={jest.fn()} />);
    expect(screen.getByTestId("appointment-verified-badge")).toBeTruthy();
  });
});
