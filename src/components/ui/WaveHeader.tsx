import React, { useMemo } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

type WaveTone = "primary" | "secondary";

type Props = {
  /** Which band from the theme: brand teal (primary) or wellness teal (secondary). */
  tone?: WaveTone;
  /** Centred title. Omit when the children already carry the header's content. */
  title?: string;
  /** Custom header content (e.g. Today's control row). Replaces the title. */
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * WaveHeader — the one gradient header surface (Treatment Plan, Today).
 *
 * The band is drawn as a single SVG: a diagonal two-stop gradient from the
 * theme's header tokens, then one shallow organic wave filled with the PAGE
 * background colour, so the gradient reads as flowing into the page instead of
 * being boxed above it. That is also why there is no border, no shadow and no
 * second wave layer — the seam is the design, and a second curve would show it.
 *
 * Nothing here is a raw colour: the stops, the foreground and the page fill all
 * come from the theme, so dark mode keeps the same silhouette. The wave is
 * decorative and hidden from assistive tech; the title is the real header.
 */
export function WaveHeader({
  tone = "primary",
  title,
  children,
  style,
  testID,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const band = theme.colors.header[tone];
  // Per-tone id: two bands on one tree must not share a gradient definition.
  const gradientId = `yara-wave-header-${tone}`;

  return (
    <View style={[styles.container, style]} testID={testID}>
      <Svg
        style={StyleSheet.absoluteFill}
        viewBox="0 0 375 140"
        preserveAspectRatio="none"
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={band.from} />
            <Stop offset="1" stopColor={band.to} />
          </LinearGradient>
        </Defs>

        {/* The band itself. */}
        <Rect x="0" y="0" width="375" height="140" fill={`url(#${gradientId})`} />

        {/*
          One gentle swell, ~10 user units of amplitude across the full width,
          filled with the page colour. Shallow on purpose: a deeper curve reads
          as decoration and starts competing with the content below it.
        */}
        <Path
          d="M0,112 C36,103 72,120 112,114 C152,108 190,97 232,103 C274,109 314,120 375,107 L375,140 L0,140 Z"
          fill={theme.colors.background.primary}
        />
      </Svg>

      <View style={styles.content}>
        {children ??
          (title ? (
            <AppText
              variant="headingMd"
              weight="bold"
              align="center"
              accessibilityRole="header"
              numberOfLines={1}
              style={{ color: band.foreground }}
            >
              {title}
            </AppText>
          ) : null)}
      </View>
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: {
      // 56pt content row + the room the wave needs underneath it. The wave is
      // drawn inside this box, so it is breathing space, not extra chrome.
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.xxxl,
      overflow: "hidden",
    },
    content: {
      minHeight: theme.layout.header.height,
      justifyContent: "center",
      paddingHorizontal: theme.spacing.lg,
    },
  });
