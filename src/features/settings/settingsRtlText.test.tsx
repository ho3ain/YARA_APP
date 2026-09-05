import React from "react";
import { render, screen, waitFor } from "@testing-library/react-native";

import { PreferencesScreen } from "@/src/features/settings/screens/PreferencesScreen";

/**
 * Persian text in the Settings stack.
 *
 * Two properties are checked on the real render tree: no visible Persian text is
 * left-aligned (a left-aligned RTL row is what "the layout is not really RTL"
 * looks like in a screenshot), and no row prints a bare Latin digit. Both are
 * read from the rendered props, so a regression in the Design System usage fails
 * here rather than in review.
 */
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => require("@/src/theme/light").lightTheme,
}));

jest.mock("@/src/lib/api/endpoints/settings", () => ({
  settingsApi: {
    read: jest.fn(async () => ({
      timezone: "Asia/Tehran",
      clock_format: "24h",
      weight_unit: "kg",
      height_unit: "cm",
      recorded_time_policy: "scheduled",
      show_continuous_trends: false,
      country_code: "IR",
      preferred_language: "fa",
      updated_at: 1,
    })),
    patch: jest.fn(async (body: unknown) => ({ ...(body as object), updated_at: 2 })),
    notificationPreferences: jest.fn(async () => ({})),
    updateNotificationPreferences: jest.fn(async (body: unknown) => body),
  },
}));

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock("@react-navigation/native", () => ({
  createNavigationContainerRef: () => ({ navigate: jest.fn() }),
  useFocusEffect: (effect: () => void) => require("react").useEffect(effect, [effect]),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));

type Node = {
  type?: unknown;
  props?: Record<string, unknown>;
  children?: Node[];
} | string;

function texts(node: Node | Node[], found: Array<{ text: string; align?: string }> = []) {
  if (!node) return found;
  if (typeof node === "string" || typeof node === "number") {
    found.push({ text: String(node) });
    return found;
  }
  if (Array.isArray(node)) {
    for (const child of node) texts(child, found);
    return found;
  }
  const style = node.props?.style;
  const flat = (Array.isArray(style) ? style.flat(Infinity) : [style]).filter(
    (entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === "object",
  );
  const align = flat.map((entry) => entry.textAlign).find(Boolean);
  const children = (node.children ?? []).concat(
    typeof node.props?.children === "undefined"
      ? []
      : Array.isArray(node.props!.children)
        ? (node.props!.children as Node[])
        : [node.props!.children as Node],
  );
  if (typeof node.props?.children === "string" || typeof node.props?.children === "number") {
    found.push({ text: String(node.props.children), align: String(align ?? "") });
  }
  for (const child of children) texts(child, found);
  return found;
}

describe("settings text layout", () => {
  it("aligns every rendered string right or center, never left", async () => {
    render(<PreferencesScreen />);
    await waitFor(() => expect(screen.getByText("واحد وزن")).toBeTruthy());

    const found = texts(screen.toJSON() as Node).filter((entry) =>
      /[\u0600-\u06FF]/.test(entry.text),
    );
    expect(found.length).toBeGreaterThan(6);
    const leftAligned = found.filter((entry) => entry.align === "left");
    expect(leftAligned.map((entry) => entry.text)).toEqual([]);
  });

  it("writes numbers in Persian digits", async () => {
    render(<PreferencesScreen key="digits" />);
    await waitFor(() => expect(screen.getByText("واحد وزن")).toBeTruthy());

    const latinDigits = texts(screen.toJSON() as Node)
      .filter((entry) => /\d/.test(entry.text))
      .map((entry) => entry.text);
    expect(latinDigits).toEqual([]);
  });
});
