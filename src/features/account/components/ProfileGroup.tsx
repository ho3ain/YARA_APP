import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

type Props = {
  /** Small caption above the group — the only chrome it gets. */
  title?: string;
  children: React.ReactNode;
  testID?: string;
  /** Lock physical separator insets for a manually laid-out settings group. */
  fixedDirection?: boolean;
};

/**
 * One labelled group of navigable rows on the account page.
 *
 * A single soft surface per group (rounded, hairline, no shadow) with the rows
 * separated inside it: grouping is carried by the surface and the caption, so
 * no row needs its own border or card. That is what keeps four destinations
 * from reading as four more cards stacked under the identity card.
 */
export function ProfileGroup({ title, children, testID, fixedDirection = false }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  // The separators are inserted here, so callers pass plain rows and never
  // repeat hairline logic (or forget the last one is not followed by a line).
  const rows = React.Children.toArray(children).filter(Boolean);

  return (
    <View style={styles.container} testID={testID}>
      {title ? (
        <AppText
          variant="labelSm"
          color="tertiary"
          align="right"
          style={styles.caption}
          accessibilityRole="header"
        >
          {title}
        </AppText>
      ) : null}

      <View style={fixedDirection ? [styles.surface, styles.fixedDirection] : styles.surface}>
        {rows.map((row, index) => (
          <View key={index}>
            {index > 0 ? <View style={styles.separator} /> : null}
            {row}
          </View>
        ))}
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: { gap: theme.spacing.sm },
    caption: {
      paddingHorizontal: theme.spacing.xs,
    },
    surface: {
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      overflow: "hidden",
    },
    fixedDirection: { direction: "ltr" },
    separator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.secondary,
      // Inset from the leading edge, under the labels rather than the icons.
      marginStart: theme.spacing["4xl"],
      marginEnd: theme.spacing.lg,
    },
  });
}
