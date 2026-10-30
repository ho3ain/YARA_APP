/** Structural checks for the centered profile hero, legacy details rows,
 * grouped navigation and readable RTL text. Pixel layout still needs device QA. */

import React from "react";
import { StyleSheet, View } from "react-native";
import { render, screen } from "@testing-library/react-native";

import { darkTheme } from "@/src/theme/dark";
import { lightTheme } from "@/src/theme/light";
import { useProStore } from "@/src/features/pro";

import { ProfileEntryRow } from "./components/ProfileEntryRow";
import { ProfileGroup } from "./components/ProfileGroup";
import { ProfileIdentityCard } from "./components/ProfileIdentityCard";
import { ProfileProCard } from "./components/ProfileProCard";
import type { ProfileIdentity } from "./hooks/useProfileIdentity";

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
  useProStore.getState().clearEntitlement();
});

describe("the hub's mirrored structure", () => {
  it("centres the avatar above the name", () => {
    const { toJSON } = render(<ProfileIdentityCard identity={IDENTITY} onDetails={() => {}} />);
    const helpers = treeOf(toJSON);
    const hero = helpers.nodes.find((node) => node.props?.testID === "account-card");
    expect(hero).toBeTruthy();
    expect(helpers.styleOf(hero).alignItems).toBe("center");
    expect(JSON.stringify((hero!.children ?? [])[0])).toContain("سم");
    expect(JSON.stringify((hero!.children ?? [])[1])).toContain("سارا محمدی");
  });

  it("does not show an unrelated server percentage in the identity hero", () => {
    render(<ProfileIdentityCard identity={IDENTITY} onDetails={() => {}} />);
    expect(screen.queryByText(/۶۰٪/)).toBeNull();
    expect(screen.getByText("مشاهده اطلاعات حساب")).toBeTruthy();
  });

  it("mirrors a destination row: icon leading, label, chevron at the far end", () => {
    const { toJSON } = render(
      <ProfileEntryRow
        icon="Users"
        title="مراقبان من"
        subtitle="افرادی که به اطلاعات درمانی شما دسترسی دارند"
        onPress={() => {}}
      />,
    );
    const helpers = treeOf(toJSON);

    const title = helpers.findText("مراقبان من");
    expect(title).toBeTruthy();
    const textBlock = helpers.parents.get(title!)!;
    const row = helpers.parents.get(textBlock)!;

    expect(helpers.styleOf(row).flexDirection).toBe("row-reverse");
    // icon chip first (painted at the right), the labels in the middle.
    expect(JSON.stringify((row.children ?? [])[0])).toContain("icon:Users");
    expect((row.children ?? [])[1]).toBe(textBlock);
    expect(JSON.stringify((row.children ?? [])[2])).toContain("icon:ChevronLeft");
  });

  it("groups rows under one caption and one surface", () => {
    const { toJSON } = render(
      <ProfileGroup title="مدیریت شخصی" testID="group">
        <ProfileEntryRow icon="Users" title="مراقبان من" onPress={() => {}} />
        <ProfileEntryRow icon="Map" title="مسیرهای درمانی من" onPress={() => {}} />
        <ProfileEntryRow icon="Bookmark" title="مقالات ذخیره‌شده" onPress={() => {}} />
      </ProfileGroup>,
    );
    const helpers = treeOf(toJSON);

    const caption = helpers.findText("مدیریت شخصی");
    expect(caption).toBeTruthy();
    // Three rows, two hairlines between them — never a card per row.
    const hairlines = helpers.nodes.filter(
      (node) => helpers.styleOf(node).height === StyleSheet.hairlineWidth,
    );
    expect(hairlines).toHaveLength(2);
  });

  it("points every disclosure left, on every door of the page", () => {
    render(
      <>
        <ProfileIdentityCard
          identity={IDENTITY}
          onEdit={() => {}}
          onComplete={() => {}}
          onDetails={() => {}}
        />
        <ProfileGroup title="مدیریت شخصی">
          <ProfileEntryRow icon="Users" title="مراقبان من" onPress={() => {}} />
          <ProfileEntryRow icon="Map" title="مسیرهای درمانی من" onPress={() => {}} />
          <ProfileEntryRow icon="Bookmark" title="مقالات ذخیره‌شده" onPress={() => {}} />
        </ProfileGroup>
        <ProfileGroup title="برنامه">
          <ProfileEntryRow icon="Settings" title="تنظیمات" onPress={() => {}} />
        </ProfileGroup>
        <ProfileProCard onOpen={() => {}} />
      </>,
    );

    // Four default detail rows and Pro use the existing left-facing affordance.
    // The compact profile-only variant has its own right-chevron test.
    expect(screen.getAllByTestId("icon:ChevronLeft").length).toBeGreaterThanOrEqual(5);
    expect(screen.queryByTestId("icon:ChevronRight")).toBeNull();
    expect(screen.queryByTestId("icon:ArrowRight")).toBeNull();
  });
});

describe("both themes keep every signal visible", () => {
  /** The avatar ring and details control remain bordered in both themes. */
  const visibleInBothThemes = (theme: typeof lightTheme) => {
    mockTheme = theme;
    const { toJSON } = render(<ProfileIdentityCard identity={IDENTITY} onDetails={() => {}} />);
    const helpers = treeOf(toJSON);
    const borderedSurfaces = helpers.nodes.map((node) => helpers.styleOf(node)).filter(
      (style) => style.backgroundColor === theme.colors.background.surface && style.borderWidth === theme.borders.thin,
    );
    expect(borderedSurfaces.length).toBeGreaterThanOrEqual(2);
    expect(borderedSurfaces.every((style) => typeof style.borderColor === "string")).toBe(true);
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
    ["group", () => (
      <ProfileGroup title="مدیریت شخصی">
        <ProfileEntryRow
          icon="Users"
          title="مراقبان من"
          subtitle="افرادی که به اطلاعات درمانی شما دسترسی دارند"
          onPress={() => {}}
        />
      </ProfileGroup>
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
