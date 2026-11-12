/**
 * B13 — the animation foundation contract:
 *  - the adapter renders a real, structurally-validated asset;
 *  - reduced motion = the FINAL frame, held still (never a playing loop);
 *  - a missing/invalid asset renders NOTHING (never crashes, never fakes);
 *  - the component is decorative by default and clean on unmount.
 */
import React from "react";
import { Text, View } from "react-native";
import { render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

import { LottieAnimation } from "./LottieAnimation";
import { SuccessCheck } from "./SuccessCheck";
import successCheckAsset from "./assets/successCheck.json";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("lottie-react-native", () => {
  const ReactActual = require("react");
  const LottieView = ReactActual.forwardRef(function LottieView(props: Record<string, unknown>, ref: unknown) {
    return ReactActual.createElement("LottieView", { ...props, ref, __lottie: true });
  });
  return { __esModule: true, default: LottieView };
});

const renderLottieTree = () => {
  const tree = screen.UNSAFE_getAllByType(require("react").Fragment);
  return tree;
};

describe("LottieAnimation adapter (B13)", () => {
  it("renders a valid asset with playback on", () => {
    const { UNSAFE_getByType } = render(
      <LottieAnimation source={successCheckAsset} testID="anim" />,
    );
    const view = UNSAFE_getByType(require("lottie-react-native").default);
    expect(view.props.source).toBe(successCheckAsset);
    expect(view.props.autoPlay).toBe(true);
  });

  it("holds the FINAL frame under reduced motion — never a playing animation", () => {
    const reducedTheme = {
      ...lightTheme,
      motion: { ...lightTheme.motion, normal: 0, fast: 0 },
    };
    mockTheme = reducedTheme as typeof lightTheme;
    const { UNSAFE_getByType } = render(
      <LottieAnimation source={successCheckAsset} testID="anim" />,
    );
    const view = UNSAFE_getByType(require("lottie-react-native").default);
    expect(view.props.autoPlay).toBe(false);
    expect(view.props.progress).toBe(1);
    mockTheme = lightTheme;
  });

  it("renders NOTHING for an invalid asset — no crash, no fake state", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const { queryByTestId } = render(
      <LottieAnimation source={{ broken: true }} testID="anim" />,
    );
    expect(queryByTestId("anim")).toBeNull();
    warn.mockRestore();
  });

  it("is decorative by default (no label → hidden from screen readers)", () => {
    // no-hide-descendants hides it from the default query — query explicitly.
    const { getByTestId } = render(
      <LottieAnimation source={successCheckAsset} testID="anim" />,
    );
    expect(
      getByTestId("anim", { includeHiddenElements: true }).props
        .accessibilityElementsHidden,
    ).toBe(true);
  });

  it("survives mount/unmount cleanly (navigation away mid-animation)", () => {
    const { unmount } = render(<LottieAnimation source={successCheckAsset} />);
    expect(() => unmount()).not.toThrow();
  });
});

describe("SuccessCheck base animation (B13 §7.2)", () => {
  it("renders the shipped YARA asset through the adapter", () => {
    const { UNSAFE_getByType } = render(<SuccessCheck />);
    const view = UNSAFE_getByType(require("lottie-react-native").default);
    expect(view.props.source).toBe(successCheckAsset);
  });

  it("pairs with TEXT that carries the meaning (the P4 contract)", () => {
    // The intended usage pattern: the animation is decorative; text talks.
    const { getByText, getByTestId } = render(
      <View>
        <SuccessCheck size={72} />
        <Text>آیتم با موفقیت ثبت شد</Text>
      </View>,
    );
    expect(getByText("آیتم با موفقیت ثبت شد")).toBeTruthy();
    expect(getByTestId("success-check", { includeHiddenElements: true })).toBeTruthy();
  });
});
