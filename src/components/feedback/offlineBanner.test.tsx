import React from "react";
import { render } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

import { OfflineBanner } from "./OfflineBanner";

// OfflineBanner → AppIcon → lucide-react-native (ESM baseline) — stub icons.
jest.mock("@/src/components/ui/AppIcon", () => ({
  AppIcon: () => null,
}));

/**
 * P1-10 §16 — the canonical offline banner: honest, quiet, announced once,
 * never rendered while online.
 */
let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

beforeEach(() => {
  mockTheme = lightTheme;
});

describe("OfflineBanner (P1-10)", () => {
  it("renders nothing while online", () => {
    const { queryByText } = render(<OfflineBanner visible={false} />);
    expect(queryByText(/آفلاین/)).toBeNull();
  });

  it("shows the cached-data message when offline", () => {
    const { getByText, root } = render(<OfflineBanner visible />);
    expect(getByText(/آفلاین هستید/)).toBeTruthy();
    expect(root.findByProps({ accessibilityRole: "alert" })).toBeTruthy();
  });

  it("surfaces the queued-mutation count honestly when operations are pending", () => {
    const { getByText } = render(<OfflineBanner visible queuedCount={3} />);
    expect(getByText(/۳ مورد ثبت‌شده در انتظار همگام‌سازی/)).toBeTruthy();
  });

  it("keeps cached content visible: the banner is a sibling, not a screen replacement", () => {
    // The component renders a banner View only — callers keep their content
    // mounted above/below it. Assert the component itself has no full-screen
    // container (flex:1) that could cover content.
    const { toJSON } = render(<OfflineBanner visible />);
    const json = toJSON() as unknown as { props: { style?: unknown } };
    const raw = json.props.style;
    const style = Array.isArray(raw) ? Object.assign({}, ...raw) : raw;
    expect((style as { flex?: unknown }).flex).toBeUndefined();
  });
});
