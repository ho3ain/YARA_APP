import React, { useMemo } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";

import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  /** Height of the atmospheric band. Defaults to the token below. */
  height?: number;
  style?: StyleProp<ViewStyle>;
};

/** How tall the mist reaches before it has fully dissolved into the page. */
export const CLOUD_BAND_HEIGHT = 360;

/**
 * CloudBackground — the app's "light through mist" surface.
 *
 * Four very large radial gradients in the brand's own teal/mint steps, each one
 * fading to fully transparent, so what lands on screen is atmosphere rather than
 * shapes: no circle has a visible edge, which is what separates this from the
 * "three coloured blobs" look. A linear fade then dissolves the whole band into
 * the page colour, so the effect ends without a seam.
 *
 * Everything is one static SVG: no images, no blur filters, no animation, no
 * per-frame work while the list scrolls. The colours are the existing semantic
 * tokens (`header.secondary`, `health.surface`, `action.primarySoft`), so dark
 * mode gets the same composition at a lower intensity instead of a second design.
 *
 * It is decoration: hidden from assistive technology and never touchable.
 */
export function CloudBackground({ height = CLOUD_BAND_HEIGHT, style }: Props) {
  const theme = useAppTheme();

  const clouds = useMemo(() => {
    const light = !theme.isDark;
    return {
      // Two greens of the brand ramp give the mist its depth…
      deep: theme.colors.header.secondary.from,
      mint: theme.colors.header.secondary.foreground,
      wash: theme.colors.health.surface,
      // …and the page colour is what the band dissolves into.
      page: theme.colors.background.primary,
      // Dark mode keeps the same shapes at roughly half strength: on a deep
      // teal page, a bright wash would glare where a light one whispers.
      strength: light ? 1 : 0.45,
    };
  }, [theme]);

  const ids = {
    a: "yara-cloud-a",
    b: "yara-cloud-b",
    c: "yara-cloud-c",
    d: "yara-cloud-d",
    fade: "yara-cloud-fade",
    veil: "yara-cloud-veil",
  };

  return (
    <View
      style={[{ height }, style]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="cloud-background"
    >
      <Svg width="100%" height="100%" viewBox="0 0 390 360" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id={ids.a} cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={clouds.deep} stopOpacity={0.16 * clouds.strength} />
            <Stop offset="0.55" stopColor={clouds.deep} stopOpacity={0.06 * clouds.strength} />
            <Stop offset="1" stopColor={clouds.deep} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={ids.b} cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={clouds.wash} stopOpacity={0.9 * clouds.strength} />
            <Stop offset="0.6" stopColor={clouds.wash} stopOpacity={0.35 * clouds.strength} />
            <Stop offset="1" stopColor={clouds.wash} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={ids.c} cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={clouds.mint} stopOpacity={0.1 * clouds.strength} />
            <Stop offset="0.7" stopColor={clouds.mint} stopOpacity={0.03 * clouds.strength} />
            <Stop offset="1" stopColor={clouds.mint} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={ids.d} cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={clouds.deep} stopOpacity={0.09 * clouds.strength} />
            <Stop offset="1" stopColor={clouds.deep} stopOpacity={0} />
          </RadialGradient>
          {/* The entry: the band begins as the page's own colour and lets the
              mist in, so the layer has no hard top edge to butt against a status
              bar or a header. */}
          <LinearGradient id={ids.veil} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={clouds.page} stopOpacity={1} />
            <Stop offset="0.16" stopColor={clouds.page} stopOpacity={0} />
          </LinearGradient>
          {/* The dissolve: solid page colour at the bottom, nothing above it. */}
          <LinearGradient id={ids.fade} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={clouds.page} stopOpacity={0} />
            <Stop offset="0.55" stopColor={clouds.page} stopOpacity={0} />
            <Stop offset="1" stopColor={clouds.page} stopOpacity={1} />
          </LinearGradient>
        </Defs>

        {/* Off-centre and overlapping on purpose: edges never line up. */}
        <Ellipse cx="300" cy="60" rx="230" ry="150" fill={`url(#${ids.a})`} />
        <Ellipse cx="80" cy="120" rx="210" ry="170" fill={`url(#${ids.b})`} />
        <Ellipse cx="230" cy="210" rx="200" ry="120" fill={`url(#${ids.c})`} />
        <Ellipse cx="360" cy="200" rx="150" ry="130" fill={`url(#${ids.d})`} />

        <Rect x="0" y="0" width="390" height="360" fill={`url(#${ids.veil})`} />
        <Rect x="0" y="0" width="390" height="360" fill={`url(#${ids.fade})`} />
      </Svg>
    </View>
  );
}
