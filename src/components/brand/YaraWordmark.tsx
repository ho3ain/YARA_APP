import React from "react";
import type { StyleProp, TextStyle } from "react-native";

import { AppText } from "@/src/components/ui/AppText";

type Props = {
  /** CurrentColor source — brand teal when the home destination is active. */
  color: string;
  style?: StyleProp<TextStyle>;
};

/**
 * YaraWordmark — the product's name, set in the app's own Persian typeface.
 *
 * There is no YARA logo file in this repository: `assets/images/icon.png` is the
 * LEGACY «Salamat Coach» mark (dark red, different product), and the panel's
 * `logo512.png` is the untouched Create-React-App atom. Reusing either would
 * put a foreign mark in the navigation. So this is a typographic wordmark —
 * «یارا» in Vazirmatn, the same family the whole app already renders in — not an
 * invented symbol: no new glyph, no new geometry, no second palette.
 *
 * When the real logo artwork arrives it replaces this component's body only,
 * and every surface that shows the brand follows in one edit.
 */
export function YaraWordmark({ color, style }: Props) {
  return (
    <AppText
      variant="headingSm"
      weight="bold"
      align="center"
      style={[{ color, letterSpacing: 0.5 }, style]}
    >
      یارا
    </AppText>
  );
}
