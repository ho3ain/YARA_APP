import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { getJalaliMonthLabel } from "../../../../shared/calendar/jalaliDate";

type Props = {
  year: number;
  month: number;
  onChangeMonth: (delta: number) => void;
  yearOptions: number[];
  onSelectYear: (year: number) => void;
  isYearSelectorOpen: boolean;
  onToggleYearSelector: () => void;
};

export const MonthYearSelector: React.FC<Props> = ({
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
      elevation: 20,
    },

    headerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: theme.spacing.xs,
    },

    arrow: {
      fontSize: 22,
      paddingHorizontal: theme.spacing.md,
      color: theme.colors.text.primary,
    },

    titleButton: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },

    title: {
      color: theme.colors.text.primary,
      fontWeight: "600",
      textAlign: "center",
    },
  });
