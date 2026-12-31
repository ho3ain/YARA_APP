import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { buildDayHeading } from "../../utils/progressFormat";

type Props = {
  dayKey: string;
  /** `event_count` for the day — the truth, independent of the clipped `events`. */
  eventCount: number;
};

/**
 * Day separator: Jalali weekday + numeric date («شنبه ۸/۷/۰۵»), with an
 * «امروز»/«دیروز» marker. Derived from the backend `day_key`, never from
 * `Date.toISOString()` of an instant.
 */
export function ProgressDayHeader({ dayKey, eventCount }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const heading = buildDayHeading(dayKey);

  return (
    <View
      style={styles.container}
      accessibilityRole="header"
      accessibilityLabel={`${heading.accessible}${heading.relative ? `، ${heading.relative}` : ""}، ${toFa(eventCount)} مورد`}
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

      <View style={styles.count}>
        <AppText variant="captionSm" color="tertiary">
          {toFa(eventCount)}
        </AppText>
      </View>
    </View>
  );
}

function toFa(value: number): string {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: theme.spacing.md,
      marginBottom: theme.spacing.xs,
      paddingHorizontal: theme.spacing.xs,
    },
    textRow: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },
    dateLabel: { color: theme.colors.text.primary },
    relative: {
      backgroundColor: theme.colors.action.primary,
      borderRadius: theme.radius.pill,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 1,
    },
    count: {
      minWidth: 24,
      alignItems: "center",
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.secondary,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 1,
    },
  });
}
