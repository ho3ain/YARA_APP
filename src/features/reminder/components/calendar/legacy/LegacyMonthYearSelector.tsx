/** LEGACY support component for `LegacyCalendarPickerModal` — not production-active. */
import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { getJalaliMonthLabel } from "../../../../../shared/calendar/jalaliDate";
import { fontWeights } from "@/src/constants/typography";

type Props = {
  year: number;
  month: number;
  onChangeMonth: (delta: number) => void;
  yearOptions: number[];
  onSelectYear: (year: number) => void;
  isYearSelectorOpen: boolean;
  onToggleYearSelector: () => void;
};

export const LegacyMonthYearSelector: React.FC<Props> = ({
  year,
  month,
  onChangeMonth,
  isYearSelectorOpen,
  onToggleYearSelector,
}) => {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.wrapper}>
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => onChangeMonth(-1)}
          hitSlop={theme.accessibility.hitSlop}
        >
          <AppText style={styles.arrow}>‹</AppText>
        </Pressable>

        <Pressable
          style={styles.titleButton}
          onPress={onToggleYearSelector}
          hitSlop={theme.accessibility.hitSlop}
        >
          <AppText style={styles.title}>
            {year} {getJalaliMonthLabel(month)} {isYearSelectorOpen ? "▲" : "▼"}
          </AppText>
        </Pressable>

        <Pressable
          onPress={() => onChangeMonth(1)}
          hitSlop={theme.accessibility.hitSlop}
        >
          <AppText style={styles.arrow}>›</AppText>
        </Pressable>
      </View>
    </View>
  );
};

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    wrapper: {
      position: "relative",
      zIndex: 20,
      // Overlay elevation — the canonical shadows.lg token (P0 §43; the
      // former raw `elevation: 20` had no iOS counterpart at all).
      ...theme.shadows.lg,
    },

    headerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: theme.spacing.xs,
    },

    arrow: {
      fontSize: theme.typography.metric.md.fontSize,
      paddingHorizontal: theme.spacing.md,
      color: theme.colors.text.primary,
    },

    titleButton: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },

    title: {
      color: theme.colors.text.primary,
      fontWeight: fontWeights.semibold,
      textAlign: "center",
    },
  });
