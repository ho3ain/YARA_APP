import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  buildDayHeading,
  buildShortDayLabelFa,
} from "../../utils/progressFormat";

type Props = {
  dayKey: string;
};

/**
 * RTL day separator: the short Jalali date («۱۲ آذر») pinned to the right.
 * No relative «امروز»/«دیروز» pill — the date itself is the label (owner
 * feedback). Derived from the backend `day_key`, never from
 * `Date.toISOString()` of an instant. The full date stays available to
 * screen readers via the header accessibility label.
 */
export function ProgressDayHeader({ dayKey }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const heading = buildDayHeading(dayKey);

  return (
    <View
      style={styles.container}
      accessibilityRole="header"
      accessibilityLabel={heading.accessible}
    >
      <View style={styles.textRow}>
        <AppText variant="labelLg" style={styles.dateLabel}>
          {buildShortDayLabelFa(dayKey)}
        </AppText>
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      direction: "rtl",
      flexDirection: "row-reverse",
      alignItems: "center",
      marginTop: theme.spacing.md,
      marginBottom: theme.spacing.xs,
      paddingHorizontal: theme.spacing.xs,
    },
    textRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    dateLabel: {
      color: theme.colors.text.primary,
      textAlign: "right",
    },
  });
}
