import React, { useMemo } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

type WaveTone = "primary" | "secondary";

/** How the band meets the page: a drawn wave, or a flat edge. */
type WaveVariant = "wave" | "flat";
/**
 * How a flat band closes at its two bottom corners:
 *   "flare"  — the corners cut OUT into the page (concave), which reads as a
 *              sharp, deliberate transition into the content below.
 *   "rounded" — the classic inward radius.
 */
type FlatCorners = "flare" | "rounded";

type Props = {
  /** Which band from the theme: brand teal (primary) or wellness teal (secondary). */
  tone?: WaveTone;
  variant?: WaveVariant;
  /** Flat variant only. Default: "flare". */
  corners?: FlatCorners;
  /** Centred title. Omit when the children already carry the header's content. */
  title?: string;
  /**
   * Rendered in the centred title slot instead of `title` (e.g. the brand
   * wordmark). `titleLabel` keeps the spoken/accessible name.
   */
  titleNode?: React.ReactNode;
  /** Accessible name for `titleNode` (the visible mark may not be readable). */
  titleLabel?: string;
  /** Slot at the physical right edge (first thing a Persian reader meets). */
  right?: React.ReactNode;
  /** Slot at the physical left edge. */
  left?: React.ReactNode;
  /** Custom header content. Replaces the title row entirely. */
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * WaveHeader — the one gradient header surface (Treatment Plan, Today).
 *
 * The band is one SVG: a diagonal two-stop gradient from the theme's header
 * tokens. How it meets the page is the only difference between the two screens:
 *
 *   "wave" — one shallow organic wave filled with the PAGE background colour, so
 *            the gradient reads as flowing into the page (Treatment Plan).
 *   "flat" — a straight bottom edge with soft bottom corners, the way an iOS
 *            large-title bar closes (Today).
 *
 * Neither has a border, a shadow or a second decorative curve: the seam IS the
 * design, and a second curve would advertise it.
 *
 * Nothing here is a raw colour: the stops and the foreground come from the
 * theme, so dark mode keeps the same silhouette. The decoration is hidden from
 * assistive tech; the title is the real header.
 */
export function WaveHeader({
  tone = "primary",
  variant = "wave",
  corners = "flare",
  title,
  titleNode,
  titleLabel,
  right,
  left,
  children,
  style,
  testID,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const band = theme.colors.header[tone];
  // Per-tone id: two bands on one tree must not share a gradient definition.
  const gradientId = `yara-wave-header-${tone}`;
  const isWave = variant === "wave";
  const isFlare = !isWave && corners === "flare";

  return (
    <View
      style={[
        styles.container,
        isWave ? styles.waveBox : styles.flatBox,
        !isWave && corners === "rounded" ? styles.flatRounded : null,
        style,
      ]}
      testID={testID}
    >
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
        {isWave ? (
          <Path
            d="M0,112 C36,103 72,120 112,114 C152,108 190,97 232,103 C274,109 314,120 375,107 L375,140 L0,140 Z"
            fill={theme.colors.background.primary}
          />
        ) : null}

        {/*
          Concave bottom corners: two page-coloured bites out of the band. The
          horizontal/vertical radii differ because the viewBox is stretched with
          `preserveAspectRatio="none"`; the quadratic curve hides that, so the
          transition stays smooth at any width.
        */}
        {isFlare ? (
          <>
            <Path
              d="M0,104 Q0,140 36,140 L0,140 Z"
              fill={theme.colors.background.primary}
            />
            <Path
              d="M375,104 Q375,140 339,140 L375,140 Z"
              fill={theme.colors.background.primary}
            />
          </>
        ) : null}
      </Svg>

      <View style={styles.content}>
        {children ?? (
          <>
            {/*
              The title is centred on the SCREEN, not on the space left between
              the slots: the action groups at the edges have different widths, so
              a flex-centred title would visibly drift off-centre.
            */}
            {titleNode ? (
              <View
                style={styles.titleOverlay}
                pointerEvents="none"
                accessible
                accessibilityRole="header"
                accessibilityLabel={titleLabel}
                testID="wave-header-title"
              >
                {titleNode}
              </View>
            ) : title ? (
              <View style={styles.titleOverlay} pointerEvents="none">
                <AppText
                  variant="headingMd"
                  weight="bold"
                  align="center"
                  accessibilityRole="header"
                  numberOfLines={1}
                  style={{ color: band.foreground }}
                  testID="wave-header-title"
                >
                  {title}
                </AppText>
              </View>
            ) : null}

            <View style={styles.row}>
              <View style={styles.slot}>{right}</View>
              <View style={styles.grow} />
              <View style={styles.slot}>{left}</View>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: {
      overflow: "hidden",
    },
    waveBox: {
      // 56pt content row + the room the wave needs underneath it.
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.xxxl,
    },
    flatBox: {
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.xs,
      // No radius on the box itself: a flat band's corners are either drawn
      // (flare, in the SVG above) or set by the caller through `style`.
      overflow: "hidden",
    },
    flatRounded: {
      borderBottomStartRadius: theme.radius.xl,
      borderBottomEndRadius: theme.radius.xl,
    },
    content: {
      minHeight: theme.layout.header.height,
      justifyContent: "center",
      paddingHorizontal: theme.spacing.lg,
    },
    titleOverlay: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: "center",
      justifyContent: "center",
      // Keeps a long label from running under the edge controls.
      paddingHorizontal: theme.spacing["5xl"] + theme.spacing.lg,
    },
    // direction: rtl + row → the first child sits at the physical right edge,
    // independent of the device's global RTL flag.
    row: {
      flexDirection: "row",
      direction: "rtl",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    slot: {
      flexDirection: "row",
      alignItems: "center",
    },
    grow: {
      flex: 1,
    },
  });
