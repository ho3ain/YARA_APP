/**
 * Illustration — the canonical illustration component (P3-18).
 *
 * One entry point for every illustration in YARA. Features never import
 * assets or scene internals:
 *
 *   <Illustration name="planEmpty" />                          // decorative
 *   <Illustration name="allDone" accessibilityLabel="…" />     // informative
 *
 * - Theme: every scene draws with semantic theme tokens → Light/Dark adapt
 *   automatically; no raw hex exists in the system (lint:ui).
 * - Accessibility (§8.5): decorative by DEFAULT (hidden from screen readers —
 *   it carries no information the surrounding copy doesn't). Providing
 *   `accessibilityLabel` flips it to an informative image.
 * - RTL: scenes are centered, non-directional compositions.
 * - Sizes: sm 96 / md 140 / lg 180 — semantic, not per-screen magic numbers.
 */

import React from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

import { SCENES, type IllustrationScene } from "./scenes";

export type IllustrationName = IllustrationScene;
export type IllustrationSize = "sm" | "md" | "lg";

const SIZE_MAP: Record<IllustrationSize, number> = {
  sm: 96,
  md: 140,
  lg: 180,
};

type IllustrationProps = {
  name: IllustrationName;
  size?: IllustrationSize;
  /** Provide only when the illustration itself carries meaning (§8.5). */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function Illustration({
  name,
  size = "md",
  accessibilityLabel,
  style,
}: IllustrationProps) {
  const Scene = SCENES[name];
  const px = SIZE_MAP[size];
  const decorative = !accessibilityLabel;

  return (
    <View
      style={style}
      accessible={!decorative}
      accessibilityLabel={decorative ? undefined : accessibilityLabel}
      accessibilityRole={decorative ? undefined : "image"}
      accessibilityElementsHidden={decorative || undefined}
      importantForAccessibility={decorative ? "no-hide-descendants" : undefined}
    >
      <Scene size={px} />
    </View>
  );
}
