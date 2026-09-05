/**
 * «حساب و داده‌های من» — the numbers and the delivery truth.
 *
 * The screen must quote the server (quota, manifest) and must never dress up a
 * send the transport refused. The second point is the one an export UI usually
 * gets wrong, so it is asserted here with a logging transport that accepts the
 * message locally without delivering anything.
 */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { settingsApi } from "@/src/lib/api/endpoints/settings";

import { DataExportScreen } from "./screens/DataExportScreen";

const api = settingsApi as unknown as Record<string, jest.Mock>;

jest.mock("@/src/lib/api/endpoints/settings", () => ({
  settingsApi: {
    exportStatus: jest.fn(),
    requestExport: jest.fn(),
    dataManifest: jest.fn(),
    eraseChallenge: jest.fn(),
    eraseVerify: jest.fn(),
    erase: jest.fn(),
  },
}));

jest.mock("@/src/lib/settings/installPrincipal", () => ({
  getInstallPrincipalHeaders: jest.fn(async () => null),
}));

jest.mock("@/src/app/state/authStore", () => ({
  useAuthStore: (selector: (state: { status: string }) => unknown) =>
    selector({ status: "authenticated" }),
}));

jest.mock("@react-navigation/native", () => ({
  createNavigationContainerRef: () => ({ navigate: jest.fn() }),
  useFocusEffect: (effect: () => void) => require("react").useEffect(effect, [effect]),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => require("@/src/theme/light").lightTheme,
}));

function renderScreen() {
  return render(<DataExportScreen />);
}

beforeEach(() => {
  jest.clearAllMocks();
  api.exportStatus.mockResolvedValue({
    identity: "account",
    used: 1,
    limit: 3,
    remaining: 2,
    allowed: true,
    reason: "ok",
    retry_after: null,
    requires_registration: false,
  });
  api.dataManifest.mockResolvedValue({
    tables: [
      { schema: "medication", table: "intake_logs", row_count: 41, deletable: true },
      { schema: "measurement", table: "records", row_count: 7, deletable: true },
    ],
    total_rows: 48,
  });
  api.requestExport.mockResolvedValue({
    export_id: "e1",
    status: "sent",
    delivered: false,
    transport: "logging",
    row_count: 48,
  });
});

describe("export state comes from the server", () => {
  it("quotes the remaining quota in Persian digits and lists the real manifest", async () => {
    renderScreen();
    await waitFor(() => expect(screen.getByText("۲ از ۳ خروجی")).toBeTruthy());
    await waitFor(() => expect(api.dataManifest).toHaveBeenCalled());
    // The table list is the manifest the server counted, not a fixed sentence.
    expect(screen.getAllByText(/intake_logs|records/).length).toBeGreaterThanOrEqual(1);
  });

  it("asks the user to sign in when the server says the install is a guest", async () => {
    api.exportStatus.mockResolvedValueOnce({
      identity: "device",
      used: 1,
      limit: 1,
      remaining: 0,
      allowed: false,
      reason: "requires_registration",
      retry_after: null,
      requires_registration: true,
    });
    renderScreen();
    await waitFor(() => expect(screen.getByText("برای خروجی بیشتر")).toBeTruthy());
  });

  it("refuses to send without an address, then says the transport refused", async () => {
    const { UNSAFE_getByType } = renderScreen();
    await waitFor(() => expect(screen.getByText("ارسال فایل CSV برایم")).toBeTruthy());

    // Without an address the send is inert, and it stays inert: no request is
    // fired for a form that cannot be delivered.
    fireEvent.press(screen.getByText("ارسال فایل CSV برایم"));
    expect(api.requestExport).not.toHaveBeenCalled();

    const { TextInput } = require("react-native");
    const field = UNSAFE_getByType(TextInput) as React.ReactElement;
    fireEvent.changeText(field, "person@example.test");
    fireEvent.press(screen.getByText("ارسال فایل CSV برایم"));

    await waitFor(() => expect(api.requestExport).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.getByText(/transport: logging/)).toBeTruthy(),
    );
    expect(screen.queryByText(/ارسال شد با موفقیت/)).toBeNull();
  });
});
