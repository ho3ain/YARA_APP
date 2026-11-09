/**
 * The Support tab home is now the thin wrapper around the Care & Services Hub.
 * Contract-current upgrade of the old premium-hub tests: the full help center
 * still lives at `Routes.Support.Center` (covered by supportCenterScreen.test.tsx),
 * and the legacy consultation gateway card is gone from the tab home.
 */
import React from "react";
import { render, screen } from "@testing-library/react-native";
import { SupportScreen } from "./SupportScreen";

jest.mock("@/src/features/service-hub/screens/ServiceHubScreen", () => ({
  ServiceHubScreen: () => {
    const { View } = jest.requireActual("react-native") as typeof import("react-native");
    return <View testID="service-hub-screen" />;
  },
}));


describe("SupportScreen — Service Hub entry", () => {
  it("mounts the Care & Services Hub at Routes.Support.Home", () => {
    render(<SupportScreen />);
    expect(screen.getByTestId("service-hub-screen")).toBeTruthy();
  });

  it("no longer renders the legacy consultation gateway on the tab home", () => {
    render(<SupportScreen />);
    expect(screen.queryByTestId("consultation-gateway-card")).toBeNull();
    expect(screen.queryByText("مشاوره و خدمات")).toBeNull();
  });
});
