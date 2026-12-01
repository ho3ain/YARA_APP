import React from "react";
import { render, screen } from "@testing-library/react-native";
import { YaraLogo } from "./YaraLogo";

describe("YaraLogo component", () => {
  it("renders default primary-horizontal variant", () => {
    render(<YaraLogo />);
    const logo = screen.getByLabelText("لوگوی یارا");
    expect(logo).toBeTruthy();
  });

  it("renders standalone symbol variant", () => {
    render(<YaraLogo variant="symbol-primary" accessibilityLabel="نماد اصلی یارا" />);
    const symbol = screen.getByLabelText("نماد اصلی یارا");
    expect(symbol).toBeTruthy();
  });

  it("renders app-icon variant", () => {
    render(<YaraLogo variant="app-icon" accessibilityLabel="آیکون اپلیکیشن یارا" />);
    const icon = screen.getByLabelText("آیکون اپلیکیشن یارا");
    expect(icon).toBeTruthy();
  });

  it("renders monochrome and white variants without error", () => {
    render(<YaraLogo variant="symbol-white" accessibilityLabel="نماد سفید یارا" />);
    expect(screen.getByLabelText("نماد سفید یارا")).toBeTruthy();

    render(<YaraLogo variant="monochrome-black" accessibilityLabel="لوگوی مشکی یارا" />);
    expect(screen.getByLabelText("لوگوی مشکی یارا")).toBeTruthy();
  });
});
