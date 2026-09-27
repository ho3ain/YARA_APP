import React from "react";
import { render } from "@testing-library/react-native";
import { useSharedValue } from "react-native-reanimated";

import { lightTheme } from "@/src/theme/light";
import { ReadingProgressBar } from "./ReadingProgressBar";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

/** A real component so the hook is called where hooks are legal. */
function Harness({ initial }: { initial: number }) {
  const progress = useSharedValue(initial);
  return <ReadingProgressBar progress={progress} />;
}

/** §44/A — the visible reading-progress line mirrors real scroll state. */
describe("ReadingProgressBar (§44/A)", () => {
  it("renders the track out of the accessibility tree", () => {
    const { getByTestId, queryByLabelText } = render(<Harness initial={0.4} />);
    // no-hide-descendants hides it from the default query — query it as a
    // hidden element explicitly (that IS the contract under test).
    expect(getByTestId("reading-progress-track", { includeHiddenElements: true })).toBeTruthy();
    // Deliberately silent for screen readers (scroll position is theirs already).
    expect(queryByLabelText(/پیشرفت/)).toBeNull();
  });
});

