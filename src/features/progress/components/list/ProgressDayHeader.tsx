import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { buildDayHeading } from "../../utils/progressFormat";

type Props = {
  dayKey: string;
};

/**
 * RTL day separator: Jalali weekday + numeric date («شنبه ۸/۷/۰۵») pinned to
 * the right, with an «امروز»/«دیروز» marker. Derived from the backend
 * `day_key`, never from `Date.toISOString()` of an instant.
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
          {heading.fullLabel}
        </AppText>
        {heading.relative ? (
          <View style={styles.relative}>
            <AppText variant="captionSm" color="inverse">
              {heading.relative}
            </AppText>
          </View>
        ) : null}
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
    relative: {
      backgroundColor: theme.colors.action.primary,
      borderRadius: theme.radius.pill,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 1,
    },
  });
}
