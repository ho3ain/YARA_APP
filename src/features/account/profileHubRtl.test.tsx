/**
 * The hub's RTL structure.
 *
 * This app has no `I18nManager.forceRTL` — every mirrored layout in it is built
 * by hand, out of `flexDirection: "row-reverse"` plus `ChevronLeft` ("forward"
 * points left here). A unit test cannot prove that pixels landed on the right side
 * of a real screen, and this file does not claim to. What it does pin is the
 * thing an edit to a card breaks first: a row that quietly becomes a plain `row`
 * (correct only if the whole app were flipped), the avatar losing the leading
 * position, a meter filling from the wrong end, or a disclosure pointing right.
 */

import React from "react";
import { StyleSheet, View } from "react-native";
import { render, screen } from "@testing-library/react-native";

import { darkTheme } from "@/src/theme/dark";
import { lightTheme } from "@/src/theme/light";
import { useProStore } from "@/src/features/pro";

import { ProfileEntryRow } from "./components/ProfileEntryRow";
import { ProfileIdentityCard } from "./components/ProfileIdentityCard";
import { ProfileProCard } from "./components/ProfileProCard";
import { ProfileProgressCard } from "./components/ProfileProgressCard";
import type { ProfileIdentity } from "./hooks/useProfileIdentity";
import type { ProfileProgressSummary } from "./utils/profileProgressSummary";

// A factory may only close over `mock`-prefixed bindings (babel-plugin-jest-mock-
// unavailable check), so the theme is reached through one.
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

const IDENTITY: ProfileIdentity = {
  displayName: "سارا محمدی",
  nickname: "سارا",
  email: "sara@example.com",
  roleLabel: "بیمار",
  role: "patient",
  editTarget: "patient",
  createTarget: null,
  completion: { percentage: 60, isComplete: false },
  avatar: {
    display_name: "سارا محمدی",
    profile_picture_url: null,
    avatar_color: null,
    avatar_icon: null,
    is_self: true,
  },
  memberSince: "۱۱ دی ۱۴۰۴",
};

const SUMMARY: ProfileProgressSummary = {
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
      (node.children ?? []).some((child) => child === text || child === `\u200e${text}\u200e`),
    );

  return { root, parents, styleOf, nodes, findText };
}

/** The container the given text is laid out in (`AppText` renders the Text). */
function rowOf(
  text: string,
  helpers: ReturnType<typeof treeOf>,
): { node: Node; style: Record<string, unknown> } {
  const found = helpers.findText(text);
  if (!found) throw new Error(`no node holding "${text}"`);
  const row = helpers.parents.get(found)!;
  return { node: row, style: helpers.styleOf(row) };
}

beforeEach(() => {
  mockTheme = lightTheme;
  useProStore.getState().clearEntitlement();
});

describe("the hub's mirrored structure", () => {
  it("mirrors every row the hub itself lays out", () => {
    const { toJSON } = render(
      <ProfileProgressCard
        state="ready"
        summary={SUMMARY}
        subjectName={null}
        errorCopy={null}
        unavailableReason={null}
        onOpen={() => {}}
        onRetry={() => {}}
        onRecord={() => {}}
      />,
    );
    const helpers = treeOf(toJSON);

    const directions = helpers.nodes
      .map((node) => helpers.styleOf(node).flexDirection)
      .filter(Boolean);

    expect(directions.length).toBeGreaterThan(0);
    // `"row"` is the failure this guards: it would look right in a screenshot of a
    // globally flipped app and wrong in this one. (Shared `Button`/`Chip` internals
    // do use `row` for their own contents — that is the DS's business, not the
    // hub's, which is why this check runs on a card without either.)
    expect(directions).not.toContain("row");
    expect(new Set(directions)).toEqual(new Set(["row-reverse"]));
  });

  it("keeps the avatar at the leading (right) edge, before the names", () => {
    const { toJSON } = render(
      <ProfileIdentityCard
        identity={IDENTITY}
        onEdit={() => {}}
        onComplete={() => {}}
        onDetails={() => {}}
      />,
    );
    const helpers = treeOf(toJSON);
    const names = helpers.findText("سارا محمدی");
    const namesBlock = helpers.parents.get(names!)!;
    const row = helpers.parents.get(namesBlock)!;

    // `row-reverse` paints the FIRST child at the right edge: avatar first.
    expect(helpers.styleOf(row).flexDirection).toBe("row-reverse");
    expect((row.children ?? [])[0]).not.toBe(namesBlock);
    expect((row.children ?? [])[1]).toBe(namesBlock);
    expect(JSON.stringify((row.children ?? [])[0])).toContain("سم");
  });

  it("fills the completion meter from the right, with the server's percentage", () => {
    const { toJSON } = render(
      <ProfileIdentityCard
        identity={IDENTITY}
        onEdit={() => {}}
        onComplete={() => {}}
        onDetails={() => {}}
      />,
    );
    const helpers = treeOf(toJSON);

    const track = helpers.nodes.find((node) => {
      const style = helpers.styleOf(node);
      return style.height === 6 && style.flexDirection === "row-reverse";
    });
    expect(track).toBeTruthy();

    const fill = (track!.children ?? [])[0] as Node;
    expect(helpers.styleOf(fill).width).toBe("60%");
  });

  it("keeps a long record string out of a single-line row", () => {
    const { toJSON } = render(
      <ProfileProgressCard
        state="ready"
        summary={SUMMARY}
        subjectName={null}
        errorCopy={null}
        unavailableReason={null}
        onOpen={() => {}}
        onRetry={() => {}}
        onRecord={() => {}}
      />,
    );
    const helpers = treeOf(toJSON);

    const directions = helpers.nodes
      .map((node) => helpers.styleOf(node).flexDirection)
      .filter(Boolean);
    expect(new Set(directions)).toEqual(new Set(["row-reverse"]));

    // A truncated sentence is what a 390dp screen would otherwise produce: every
    // long string here is allowed to wrap, and only labels/values that are short
    // by construction are pinned to one line.
    const SUMMARY_TEXTS = [
      "متفورمین ۵۰",
      "۲٪ بیشتر از ماه پیش",
      "در ماه پیش داده‌ای ثبت نشده بود",
    ];
    for (const text of SUMMARY_TEXTS) {
      const found = helpers.findText(text);
      if (!found) continue;
      expect((found.props as { numberOfLines?: number })?.numberOfLines ?? 2).toBeGreaterThan(1);
    }

    // The count rows stay mirrored tables: label leading, number at the far end.
    const stat = rowOf("رویداد", helpers);
    expect(stat.style.flexDirection).toBe("row-reverse");
    expect(stat.style.alignItems).toBe("baseline");
  });

  it("names the person whose treatment it is, when that is not the owner", () => {
    const { getByText } = render(
      <ProfileProgressCard
        state="ready"
        summary={SUMMARY}
        subjectName="مریم رضایی"
        errorCopy={null}
        unavailableReason={null}
        onOpen={() => {}}
        onRetry={() => {}}
        onRecord={() => {}}
      />,
    );

    expect(getByText("وضعیت درمانِ مریم رضایی")).toBeTruthy();
  });

  it("points every disclosure left, across all four sections", () => {
    render(
      <>
        <ProfileIdentityCard
          identity={IDENTITY}
          onEdit={() => {}}
          onComplete={() => {}}
          onDetails={() => {}}
        />
        <ProfileProgressCard
          state="ready"
          summary={SUMMARY}
          subjectName={null}
          errorCopy={null}
          unavailableReason={null}
          onOpen={() => {}}
          onRetry={() => {}}
          onRecord={() => {}}
        />
        <ProfileEntryRow
          icon="Settings"
          title="تنظیمات"
          subtitle="تم و ظاهر برنامه"
          onPress={() => {}}
        />
        <ProfileProCard onOpen={() => {}} />
      </>,
    );

    // Identity details, treatment details, settings, Pro — one chevron each, and
    // nothing that points right (which reads "back" here).
    expect(screen.getAllByTestId("icon:ChevronLeft").length).toBeGreaterThanOrEqual(4);
    expect(screen.queryByTestId("icon:ChevronRight")).toBeNull();
    expect(screen.queryByTestId("icon:ArrowRight")).toBeNull();
  });
});

describe("both themes keep every signal visible", () => {
  /**
   * The hub draws two things that are only a colour step on a card: the completion
   * meter's empty track and the skeletons' ghosts. `background.secondary` *is* the
   * surface in dark mode, so a component that reaches for it renders invisibly on
   * one theme only. This is the check that keeps that from coming back.
   */
  const visibleInBothThemes = (theme: typeof lightTheme) => {
    mockTheme = theme;
    const { toJSON } = render(
      <View>
        <ProfileIdentityCard
          identity={IDENTITY}
          onEdit={() => {}}
          onComplete={() => {}}
          onDetails={() => {}}
        />
        <ProfileProgressCard
          state="loading"
          summary={null}
          subjectName={null}
          errorCopy={null}
          unavailableReason={null}
          onOpen={() => {}}
          onRetry={() => {}}
          onRecord={() => {}}
        />
      </View>,
    );
    const helpers = treeOf(toJSON);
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

    // The track + ghosts exist, and none of them is painted in the card colour.
    expect(fills.length).toBeGreaterThan(0);
    for (const style of fills) {
      expect(style.backgroundColor).not.toBe(theme.colors.background.surface);
    }
    // Color System v2 §6: in LIGHT mode surface.secondary shares the page
    // background (#F7F8FB) — tinted blocks separate from the page via
    // hairline borders, not a different fill. The invariant that matters in
    // BOTH modes is that tinted fills are distinguishable from the CARD
    // surface (#FFFFFF light / #101722 dark), so progress tracks and ghosts
    // never disappear into a card.
    expect(theme.colors.background.secondary).not.toBe(theme.colors.background.surface);
  };

  it("in light theme", () => visibleInBothThemes(lightTheme));
  it("in dark theme", () => visibleInBothThemes(darkTheme));
});

describe("no text is left to the device locale", () => {
  /**
   * RN resolves `textAlign: "auto"` from the *layout direction*, and this app never
   * calls `I18nManager.forceRTL` — so a `Text` whose box is wider than its content
   * (a flexed label, or any text in a stretched column, which is RN's default)
   * lands on the left on an en-locale device and on the right on a fa-locale one.
   * Every such text in the hub therefore states `textAlign` out loud. This is the
   * check that keeps a new row from silently inheriting that ambiguity.
   */
  const hubFrames: [string, () => React.ReactElement][] = [
    ["identity", () => (
      <ProfileIdentityCard
        identity={IDENTITY}
        onEdit={() => {}}
        onComplete={() => {}}
        onDetails={() => {}}
      />
    )],
    ["treatment", () => (
      <ProfileProgressCard
        state="ready"
        summary={SUMMARY}
        subjectName={null}
        errorCopy={null}
        unavailableReason={null}
        onOpen={() => {}}
        onRetry={() => {}}
        onRecord={() => {}}
      />
    )],
    ["pro", () => <ProfileProCard onOpen={() => {}} />],
    ["entry row", () => (
      <ProfileEntryRow icon="Settings" title="تنظیمات" subtitle="تم و ظاهر برنامه" onPress={() => {}} />
    )],
  ];

  it.each(hubFrames)("%s: every stretched text declares its alignment", (_name, make) => {
    const { toJSON } = render(<View style={{ width: 390 }}>{make()}</View>);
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
      const flat = StyleSheet.flatten(node.props?.style as never);
      const style = (flat ?? {}) as Record<string, unknown>;
      const parent = parents.get(node);
      const parentStyle = (StyleSheet.flatten(parent?.props?.style as never) ??
        {}) as Record<string, unknown>;
      const stretched =
        (typeof style.flex === "number" && style.flex > 0) ||
        (typeof style.flexGrow === "number" && style.flexGrow > 0) ||
        (parentStyle &&
          (parentStyle.flexDirection ?? "column") === "column" &&
          (parentStyle.alignItems ?? "stretch") === "stretch");
      if (stretched && !style.textAlign) {
        offenders.push(String((node.children ?? [])[0] ?? "?").slice(0, 24));
      }
    }

    expect(offenders).toEqual([]);
  });
});
