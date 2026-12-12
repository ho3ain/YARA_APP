/**
 * The replaceable visual slot of the connection flow.
 *
 * What matters here is the CONTRACT, not the pixels: every supported backend
 * connection type has a visual (no type falls back silently), an override can
 * replace the placeholder without touching any screen, and the state captions
 * are the single source of the Persian state words.
 */

import React from "react";
import { Text } from "react-native";
import { render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

import {
  ConnectionVisual,
  TYPE_VISUALS,
  connectionStateLabel,
  type ConnectionVisualState,
} from "./ConnectionVisual";
import { CONNECTION_TYPE_LABELS, type ConnectionType } from "../constants/connectionTypes";

let mockTheme = lightTheme;

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

describe("ConnectionVisual", () => {
  it("has a visual for every connection type the backend contract defines", () => {
    (Object.keys(CONNECTION_TYPE_LABELS) as ConnectionType[]).forEach((type) => {
      expect(TYPE_VISUALS[type]).toBeTruthy();
      expect(TYPE_VISUALS[type].icon).toBeTruthy();
    });
  });

  it("renders each type without crashing", () => {
    (Object.keys(CONNECTION_TYPE_LABELS) as ConnectionType[]).forEach((type) => {
      const { unmount } = render(<ConnectionVisual type={type} state="pending" />);
      unmount();
    });
  });

  it("an override replaces the placeholder entirely — the asset seam", () => {
    render(
      <ConnectionVisual type="caregiver" override={<Text>FINAL-ASSET</Text>} />,
    );
    expect(screen.getByText("FINAL-ASSET")).toBeTruthy();
  });
});

describe("connectionStateLabel", () => {
  it("names every connection-flow state in Persian — the one source of these words", () => {
    const cases: [ConnectionVisualState, string | null][] = [
      ["pending", "در انتظار تأیید"],
      ["accepted", "دسترسی فعال است"],
      ["connected", "دسترسی فعال است"],
      ["rejected", "رد شده"],
      ["revoked", "دسترسی لغو شده است"],
      ["expired", "مدت دسترسی به پایان رسیده است"],
      ["failed", "ناموفق"],
      ["generic", null],
    ];
    cases.forEach(([state, label]) => {
      expect(connectionStateLabel(state)).toBe(label);
    });
  });
});
