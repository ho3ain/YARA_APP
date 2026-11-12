/** §39/A — the cover is never a silent blank: empty and failed are states. */
import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

import { ContentCoverImage } from "./ContentCoverImage";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => require("@/src/theme/light").lightTheme,
}));

describe("ContentCoverImage (§39)", () => {
  it("keeps the card rhythm with an empty panel when there is no cover", () => {
    const { getByTestId, queryByTestId } = render(
      <ContentCoverImage uri={null} accessibilityLabel="تصویر مقاله" />,
    );
    expect(getByTestId("content-cover-empty")).toBeTruthy();
    expect(queryByTestId("content-cover-image")).toBeNull();
  });

  it("renders the image while it loads", () => {
    const { getByTestId } = render(
      <ContentCoverImage uri="https://cdn.example/cover.jpg" accessibilityLabel="تصویر" />,
    );
    expect(getByTestId("content-cover-image")).toBeTruthy();
  });

  it("a failed download becomes an explicit fallback state (never a blank)", () => {
    const { getByTestId, UNSAFE_getByType } = render(
      <ContentCoverImage uri="https://cdn.example/broken.jpg" accessibilityLabel="تصویر" />,
    );
    const image = UNSAFE_getByType(require("expo-image").Image);
    fireEvent(image, "error");
    expect(getByTestId("content-cover-failed")).toBeTruthy();
  });
});
