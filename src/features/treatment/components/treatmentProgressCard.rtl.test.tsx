/**
 * The treatment summary card's RTL structure.
 *
 * It moved here from the account hub («وضعیت درمان» now lives beside the plan it
 * summarises), and it keeps its own structural guarantee: this app has no
 * `I18nManager.forceRTL`, so every mirrored row is built by hand out of
 * `flexDirection: "row-reverse"`. A unit test cannot prove where pixels landed;
 * what it can pin is the thing an edit breaks first — a row that quietly becomes
 * a plain `row`, a name that loses its leading position, or a sentence that is
 * ellipsised into saying something false.
 */

import React from "react";
import { StyleSheet, View } from "react-native";
import { render, screen } from "@testing-library/react-native";

import { darkTheme } from "@/src/theme/dark";
import { lightTheme } from "@/src/theme/light";

import { TreatmentProgressCard } from "./TreatmentProgressCard";
import type { TreatmentProgressSummary } from "../utils/treatmentProgressSummary";

let mockTheme = lightTheme;

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

// `AppIcon` renders a lucide SVG whose `name` is invisible in the host tree, so
// this stand-in prints it as a testID: "which way does the chevron point" becomes
// an assertion instead of a code review comment.
jest.mock("@/src/components/ui/AppIcon", () => {
  const ReactLocal = require("react");
  const ReactNative = require("react-native");
  return {
    AppIcon: ({ name }: { name: string }) =>
      ReactLocal.createElement(ReactNative.Text, { testID: `icon:${name}` }),
  };
});

type Node = {
  type?: unknown;
  props?: Record<string, unknown>;
  children?: (Node | string)[];
};

const SUMMARY: TreatmentProgressSummary = {
  hasData: true,
  windowLabel: "۳۰ روز اخیر",
  adherence: { label: "مصرف‌شده", value: "۶۷ ٪" },
  adherenceChart: null,
  doses: { label: "رویداد", value: "۳" },
  lastEntry: {
    title: "متفورمین ۵۰۰",
    when: "دیروز · ۰۹:۰۰",
    status: { label: "مصرف شد", tone: "positive" },
  },
  activity: {
    entries: 12,
    monthLabel: "خرداد",
    comparison: "۲۰٪ بیشتر از ماه پیش",
    tone: "success",
  },
};

const readyCard = (overrides: Partial<React.ComponentProps<typeof TreatmentProgressCard>> = {}) => (
  <TreatmentProgressCard
    state="ready"
    summary={SUMMARY}
    subjectName={null}
    errorCopy={null}
    unavailableReason={null}
    onOpen={() => {}}
    onRetry={() => {}}
    onRecord={() => {}}
    {...overrides}
  />
);

/** Parent lookup over the host tree, so "the row this text sits in" is walkable. */
function treeOf(toJSON: () => unknown) {
  const root = toJSON() as Node;
  const parents = new Map<Node, Node>();

  const walk = (node: Node) => {
    for (const child of node.children ?? []) {
      if (typeof child === "string") continue;
      parents.set(child, node);
      walk(child);
    }
  };
  walk(root);

  const nodes: Node[] = [root, ...parents.keys()];
  const styleOf = (node: Node | undefined) =>
    (StyleSheet.flatten(node?.props?.style as never) ?? {}) as Record<string, unknown>;
  const findText = (text: string) =>
    nodes.find((node) =>
      (node.children ?? []).some(
        (child) => child === text || child === `\u200e${text}\u200e`,
      ),
    );

  return { root, parents, styleOf, nodes, findText };
}

beforeEach(() => {
  mockTheme = lightTheme;
});

describe("the treatment card's mirrored structure", () => {
  it("mirrors every row the card itself lays out", () => {
    const helpers = treeOf(render(readyCard()).toJSON);

    const directions = helpers.nodes
      .map((node) => helpers.styleOf(node).flexDirection)
      .filter(Boolean);

    expect(directions.length).toBeGreaterThan(0);
    // `"row"` is the failure this guards: it would look right in a screenshot of
    // a globally flipped app and wrong in this one.
    expect(directions).not.toContain("row");
    expect(new Set(directions)).toEqual(new Set(["row-reverse"]));
  });

  it("keeps a long record string out of a single-line row", () => {
    const helpers = treeOf(render(readyCard()).toJSON);

    const directions = helpers.nodes
      .map((node) => helpers.styleOf(node).flexDirection)
      .filter(Boolean);
    expect(new Set(directions)).toEqual(new Set(["row-reverse"]));

    // A truncated sentence is what a 390dp screen would otherwise produce: the
    // last record is allowed to wrap, and only short labels are pinned.
    const found = helpers.findText("متفورمین ۵۰۰");
    expect(found).toBeTruthy();
    expect((found!.props as { numberOfLines?: number })?.numberOfLines ?? 2).toBeGreaterThan(1);

    // The count rows stay mirrored tables: label leading, number at the far end.
    const stat = helpers.findText("رویداد");
    expect(stat).toBeTruthy();
    const statRow = helpers.parents.get(stat!)!;
    expect(helpers.styleOf(statRow).flexDirection).toBe("row-reverse");
    expect(helpers.styleOf(statRow).alignItems).toBe("baseline");
  });

  it("names the person whose treatment it is, when that is not the owner", () => {
    const { getByText } = render(readyCard({ subjectName: "مریم رضایی" }));
    expect(getByText("وضعیت درمانِ مریم رضایی")).toBeTruthy();
  });

  it("prints no invented number when the server sent none", () => {
    const { queryByText } = render(
      readyCard({ state: "empty", summary: null }),
    );
    // The empty state invites a first record; it does not say ۰٪.
    expect(queryByText("۰٪")).toBeNull();
    expect(queryByText("۰ ٪")).toBeNull();
    expect(queryByText("ثبت در امروز")).toBeTruthy();
  });
});

describe("both themes keep every signal visible", () => {
  /**
   * The card draws the skeleton's ghosts and the status dot. `background.secondary`
   * *is* the surface in dark mode, so a component that reaches for it renders
   * invisibly on one theme only. This is the check that keeps that from coming back.
   */
  const visibleInBothThemes = (theme: typeof lightTheme) => {
    mockTheme = theme;
    const helpers = treeOf(render(readyCard({ state: "loading", summary: null })).toJSON);

    const surfaces = new Set(
      helpers.nodes
        .map((node) => helpers.styleOf(node))
        .filter((style) => style.borderRadius === theme.radius.xl)
        .map((style) => style.backgroundColor),
    );

    const fills = helpers.nodes
      .map((node) => helpers.styleOf(node))
      .filter(
        (style) =>
          typeof style.backgroundColor === "string" &&
          style.backgroundColor !== "transparent" &&
          !surfaces.has(style.backgroundColor),
      );

    expect(fills.length).toBeGreaterThan(0);
    for (const style of fills) {
      expect(style.backgroundColor).not.toBe(theme.colors.background.surface);
    }
    expect(theme.colors.background.secondary).not.toBe(theme.colors.background.surface);
  };

  it("in light theme", () => visibleInBothThemes(lightTheme));
  it("in dark theme", () => visibleInBothThemes(darkTheme));
});

describe("no text is left to the device locale", () => {
  /**
   * RN resolves `textAlign: "auto"` from the *layout direction*, and this app never
   * calls `I18nManager.forceRTL` — so a `Text` inside a stretched column lands on
   * the left on an en-locale device. Every text in this card states it out loud.
   */
  it("declares its alignment on every stretched text", () => {
    const { toJSON } = render(<View style={{ width: 390 }}>{readyCard()}</View>);
    const root = toJSON() as Node;
    const parents = new Map<Node, Node>();
    const walk = (node: Node) => {
      for (const child of node.children ?? []) {
        if (typeof child === "string") continue;
        parents.set(child, node);
        walk(child);
      }
    };
    walk(root);

    const offenders: string[] = [];
    for (const node of [root, ...parents.keys()]) {
      if (node.type !== "Text") continue;
      const style = (StyleSheet.flatten(node.props?.style as never) ?? {}) as Record<
        string,
        unknown
      >;
      const parentStyle = (StyleSheet.flatten(
        parents.get(node)?.props?.style as never,
      ) ?? {}) as Record<string, unknown>;
      const stretched =
        (typeof style.flex === "number" && style.flex > 0) ||
        (typeof style.flexGrow === "number" && style.flexGrow > 0) ||
        ((parentStyle.flexDirection ?? "column") === "column" &&
          (parentStyle.alignItems ?? "stretch") === "stretch");
      if (stretched && !style.textAlign) {
        offenders.push(String((node.children ?? [])[0] ?? "?").slice(0, 24));
      }
    }

    expect(offenders).toEqual([]);
  });
});
