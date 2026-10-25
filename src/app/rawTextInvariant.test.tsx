/**
 * Raw-text invariant regression suite — the IntroScreen startup crash.
 *
 * Root cause (found 2026-10-25): in IntroScreen the top bar closed on the
 * same line as its last child —
 *
 *     <TextButton ... />        </View>
 *
 * JSX only strips whitespace that contains a newline, so those same-line
 * spaces were emitted as a literal "        " text child of the <View>.
 * Fabric then raises "Text strings must be rendered within a <Text>
 * component" on the very first screen of a fresh install. Jest's
 * react-test-renderer does not enforce that rule at all (verified: even
 * <View>{'x'}</View> renders silently), which is why 1152 green tests never
 * saw it. Two layers now guard the class:
 *   1. the JSX-creation guard in jest.setup.js fails ANY suite that creates
 *      raw text under an RN host component from app source;
 *   2. this suite pins the original offender explicitly by walking the
 *      rendered host tree of every intro slide.
 *
 * Note: React drops "" children entirely and never creates a text node for
 * them, so `{maybeEmptyString && <El/>}` cannot trigger this error; only
 * non-empty strings (including whitespace-only) and numbers can.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactTestInstance } from "react-test-renderer";
import { Text as RNText, View } from "react-native";

import { lightTheme } from "@/src/theme/light";
import { IntroScreen } from "@/src/features/onboarding/screens/IntroScreen";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

const mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

const mockMarkSeen = jest.fn();
jest.mock("@/src/features/onboarding/state/introStore", () => ({
  useIntroStore: (selector: (s: unknown) => unknown) =>
    selector({ seen: false, markSeen: (...args: unknown[]) => mockMarkSeen(...args) }),
}));

const TEXT_HOST_NAMES = new Set(["Text", "RNSVGText", "RNSVGTSpan", "SvgText"]);

function isTextHost(instance: ReactTestInstance): boolean {
  const t = instance.type as unknown;
  if (t === RNText) return true;
  if (typeof t === "string") return TEXT_HOST_NAMES.has(t);
  if (typeof t === "function" || (typeof t === "object" && t !== null)) {
    const name =
      (t as { displayName?: string; name?: string }).displayName ??
      (t as { name?: string }).name ??
      "";
    return TEXT_HOST_NAMES.has(name);
  }
  return false;
}

/** Every raw text node in the host tree that lacks a <Text> ancestor. */
function findRawTextViolations(
  node: ReactTestInstance | string,
  insideText: boolean,
  trail: string[],
  out: string[],
): string[] {
  if (typeof node === "string") {
    if (!insideText) out.push(`${trail.join(" > ")} :: ${JSON.stringify(node)}`);
    return out;
  }
  const name =
    typeof node.type === "string"
      ? node.type
      : ((node.type as { displayName?: string; name?: string }).displayName ??
        (node.type as { name?: string }).name ??
        "anonymous");
  const nextInside = insideText || isTextHost(node);
  for (const child of node.children) {
    findRawTextViolations(child, nextInside, [...trail, name], out);
  }
  return out;
}

describe("raw-text invariant (device crash guard)", () => {
  it("detector control: DOES flag a deliberate raw string under <View>", () => {
    const { root } = render(<View>{"متن خام" as never}</View>);
    expect(findRawTextViolations(root, false, [], []).length).toBe(1);
  });

  it("detector control: DOES flag whitespace-only text under <View> (the original bug shape)", () => {
    const { root } = render(
      <View>
        <View />
        {"        " as never}
      </View>,
    );
    expect(findRawTextViolations(root, false, [], []).length).toBe(1);
  });

  it("IntroScreen renders no raw text on any of the three slides", () => {
    const { root } = render(<IntroScreen />);
    expect(findRawTextViolations(root, false, [], [])).toEqual([]);

    fireEvent.press(screen.getByText("ادامه"));
    expect(findRawTextViolations(root, false, [], [])).toEqual([]);

    fireEvent.press(screen.getByText("ادامه"));
    expect(findRawTextViolations(root, false, [], [])).toEqual([]);

    // Back to slide 2 and 1 — the back affordance branch renders too.
    fireEvent.press(screen.getByLabelText("اسلاید قبلی"));
    expect(findRawTextViolations(root, false, [], [])).toEqual([]);
    fireEvent.press(screen.getByLabelText("اسلاید قبلی"));
    expect(findRawTextViolations(root, false, [], [])).toEqual([]);
  });
});
