import { lightTheme } from "@/src/theme/light";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

// The Sheet's drag-dismissal path fires a semantic haptic; the layer reads
// the user preference synchronously — a minimal store double keeps the
// AsyncStorage-backed real store out of jest.
jest.mock("@/src/app/state/settingsStore", () => ({
  useSettingsStore: {
    getState: () => ({ local: { hapticsEnabled: true } }),
  },
}));

import React from "react";
import { ScrollView, Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";

import { Sheet } from "./Sheet";

/**
 * P2-15 — canonical Sheet behavior: the exit path (explicit close button,
 * backdrop), the a11y modal surface, and the scroll/keyboard contract for
 * ceilinged sheets. Drag dismissal thresholds are gesture-physics — those
 * are device-QA territory (P2 §53), not jest assertions.
 */
describe("Sheet (P2)", () => {
  it("renders nothing while closed", () => {
    const { queryByText } = render(
      <Sheet visible={false} onClose={() => undefined}>
        <Text>محتوا</Text>
      </Sheet>,
    );
    expect(queryByText("محتوا")).toBeNull();
  });

  it("closes from the explicit close button (the drag's a11y alternative — §26)", () => {
    const onClose = jest.fn();
    const { getByTestId } = render(
      <Sheet visible onClose={onClose} title="انتخاب">
        <Text>محتوا</Text>
      </Sheet>,
    );
    fireEvent.press(getByTestId("sheet-close"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes from the backdrop (the first «بستن» surface)", () => {
    const onClose = jest.fn();
    const { getAllByLabelText } = render(
      <Sheet visible onClose={onClose} title="انتخاب">
        <Text>محتوا</Text>
      </Sheet>,
    );
    const closers = getAllByLabelText("بستن");
    expect(closers.length).toBeGreaterThanOrEqual(2); // backdrop + close button
    fireEvent.press(closers[0]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("exposes one modal surface to screen readers (§35)", () => {
    const { root } = render(
      <Sheet visible onClose={() => undefined} title="عنوان">
        <Text>محتوا</Text>
      </Sheet>,
    );
    // The sheet surface (and RN's Modal host) both carry the flag — what
    // matters for §35 is that screen readers DO get a modal surface.
    expect(root.findAll((n) => n.props.accessibilityViewIsModal === true).length).toBeGreaterThanOrEqual(1);
  });

  it("ceilinged sheets scroll their body — the sheet drag never hijacks it (§34)", () => {
    const { UNSAFE_getByType } = render(
      <Sheet visible onClose={() => undefined} maxHeight="expanded">
        <Text>لیست بلند</Text>
      </Sheet>,
    );
    const scroll = UNSAFE_getByType(ScrollView);
    expect(scroll.props.keyboardShouldPersistTaps).toBe("handled");
  });

  it("content-height sheets keep the plain body (no scroll container)", () => {
    const { UNSAFE_queryAllByType } = render(
      <Sheet visible onClose={() => undefined}>
        <Text>کوتاه</Text>
      </Sheet>,
    );
    expect(UNSAFE_queryAllByType(ScrollView)).toHaveLength(0);
  });
});
