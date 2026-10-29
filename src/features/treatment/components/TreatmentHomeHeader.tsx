import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  title: string;
  /** Small line under the title. Omitted by default so the header stays calm. */
  caption?: string;
};

/**
 * Treatment hub header — a compact, centred title on calm water.
 *
 * The separation from the body is drawn, not boxed: three very low-opacity
 * wave bands in the brand hue fade toward the content, so the header reads as
 * its own surface without a border, a shadow or a gradient. The bands are
 * stacked back-to-front with decreasing height and increasing opacity, which
 * is what gives the "sea horizon" impression at a glance rather than a
 * decorative flourish.
 *
 * Everything is theme-driven (no raw colours), so dark mode keeps the same
 * silhouette: the waves take the dark brand hue and the title the dark ink.
 */
export function TreatmentHomeHeader({ title, caption }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container} testID="treatment-home-header">
      <Svg
        style={styles.waves}
        viewBox="0 0 360 64"
        preserveAspectRatio="none"
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Path
          d="M0,26 C60,6 118,46 180,32 C242,18 300,40 360,22 L360,64 L0,64 Z"
          fill={theme.colors.action.primary}
          opacity={0.05}
        />
        <Path
          d="M0,40 C64,22 122,56 184,42 C246,28 306,46 360,34 L360,64 L0,64 Z"
          fill={theme.colors.action.primary}
          opacity={0.08}
        />
        <Path
          d="M0,52 C78,38 138,62 198,54 C258,46 318,56 360,50 L360,64 L0,64 Z"
          fill={theme.colors.action.primary}
          opacity={0.12}
        />
      </Svg>

      <View style={styles.titleBlock}>
        <AppText
          variant="headingSm"
          weight="semibold"
          color="primary"
          align="center"
          accessibilityRole="header"
        >
          {title}
        </AppText>
        {caption ? (
          <AppText variant="captionSm" color="tertiary" align="center">
            {caption}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: {
      // Compact on purpose: the body below is the subject of this screen.
      minHeight: theme.spacing["6xl"],
      justifyContent: "center",
      alignItems: "center",
      overflow: "hidden",
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.xl,
    },
    waves: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      height: theme.spacing["5xl"],
    },
    titleBlock: {
      alignItems: "center",
      gap: theme.spacing.xxs,
      paddingHorizontal: theme.spacing.lg,
    },
  });
