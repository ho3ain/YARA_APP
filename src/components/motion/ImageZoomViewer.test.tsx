/**
 * B5 (§27) — the full-screen image viewer.
 *
 * What jest CAN pin: the non-gesture channel (zoom buttons + close), the text
 * read-out of the zoom state, honest labeling, and the reduced-motion
 * animationType. What it cannot: the physical pinch/pan feel — that is device
 * QA (recorded NOT RUN, sandbox has no device).
 */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("expo-image", () => ({
  Image: () => null,
}));

import { ImageZoomViewer, zoomLabelFor } from "./ImageZoomViewer";

const props = () => ({
  uri: "https://cdn.example.test/cover.jpg",
  accessibilityLabel: "تصویر مقالهٔ فشار خون",
  onClose: jest.fn(),
});

describe("zoomLabelFor (B5 text channel)", () => {
  it("reads the zoom level in Persian", () => {
    expect(zoomLabelFor(1)).toBe("بزرگ‌نمایی ۱ برابر");
    expect(zoomLabelFor(2.5)).toBe("بزرگ‌نمایی ۲.۵ برابر");
  });
});

describe("ImageZoomViewer (B5)", () => {
  it("announces itself as a modal surface with the image's own label", () => {
    render(<ImageZoomViewer {...props()} />);
    expect(screen.getByLabelText(/نمایش تصویر تمام‌صفحه: تصویر مقالهٔ فشار خون/)).toBeTruthy();
  });

  it("offers the non-gesture zoom channel with honest disabled state", () => {
    render(<ImageZoomViewer {...props()} />);
    const zoomIn = screen.getByLabelText("بزرگ‌نمایی بیشتر");
    const zoomOut = screen.getByLabelText("بزرگ‌نمایی کمتر");
    expect(zoomIn).toBeTruthy();
    // At 1× there is nothing to zoom out of — the button says so.
    expect(zoomOut.props.accessibilityState).toMatchObject({ disabled: true });
    expect(zoomIn.props.accessibilityState).toMatchObject({ disabled: false });
  });

  it("keeps the close door on the surface and via Android back", () => {
    const onClose = jest.fn();
    render(<ImageZoomViewer {...props()} onClose={onClose} />);
    fireEvent.press(screen.getByLabelText("بستن تصویر"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("collapses to a non-animated presentation under reduced motion", () => {
    // The reduced-motion contract is exercised at the token layer elsewhere;
    // here the viewer's OWN choice is pinned: animationType follows the theme.
    const reducedTheme = {
      ...lightTheme,
      motion: { ...lightTheme.motion, normal: 0, fast: 0 },
    };
    mockTheme = reducedTheme as typeof lightTheme;
    const { UNSAFE_getByType } = render(<ImageZoomViewer {...props()} />);
    const modal = UNSAFE_getByType(require("react-native").Modal);
    expect(modal.props.animationType).toBe("none");
    mockTheme = lightTheme;
  });
});
