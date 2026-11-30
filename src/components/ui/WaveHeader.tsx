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
type FlatCorners = "flare" | "rounded" | "none";

type Props = {
  /** Which band from the theme: brand teal (primary) or wellness teal (secondary). */
  tone?: WaveTone;
  variant?: WaveVariant;
  /** Flat variant only. Default: "none". */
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
 * WaveHeader — the canonical gradient header surface (Today, Services, Treatment).
 *
 * Clean rectangular band with a subtle, elegant drop shadow from the bottom.
 */
export function WaveHeader({
  tone = "primary",
  variant = "flat",
  corners = "none",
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
  const isWave = variant === "wave";
  const isFlare = !isWave && corners === "flare";

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: band.to },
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
        {/* Solid header band */}
        <Rect x="0" y="0" width="375" height="140" fill={band.to} />

        {/* Wave and flare paths when explicitly requested */}
        {isWave ? (
          <Path
            d="M0,112 C36,103 72,120 112,114 C152,108 190,97 232,103 C274,109 314,120 375,107 L375,140 L0,140 Z"
            fill={theme.colors.background.primary}
          />
        ) : null}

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
      shadowColor: "#0A2624",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.16,
      shadowRadius: 8,
      elevation: 6,
      zIndex: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: "rgba(23, 74, 70, 0.10)",
    },
    waveBox: {
      // 56pt content row + the room the wave needs underneath it.
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.xxxl,
    },
    flatBox: {
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.sm,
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
