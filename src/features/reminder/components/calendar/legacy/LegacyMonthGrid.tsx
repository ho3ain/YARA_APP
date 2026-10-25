/** LEGACY support component for `LegacyCalendarPickerModal` — not production-active. */
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { CalendarDayCell } from "../../../../../shared/calendar/calendar.types";

type Props = {
  cells: CalendarDayCell[];
  onSelectDay: (day: number) => void;
};

export const LegacyMonthGrid: React.FC<Props> = ({ cells, onSelectDay }) => {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <FlatList
      data={cells}
      numColumns={7}
      keyExtractor={(item) => item.key}
      scrollEnabled={false}
      renderItem={({ item }) => {
        if (!item.isCurrentMonth) {
          return <View style={styles.emptyCell} />;
        }

        return (
          <Pressable
            style={[styles.dayCell, item.isSelected && styles.selectedDay]}
            onPress={() => onSelectDay(item.day)}
            hitSlop={theme.accessibility.hitSlop}
          >
            <Text
              style={[
                styles.dayText,
                item.isToday && styles.todayText,
                item.isSelected && styles.selectedText,
              ]}
            >
              {item.day}
            </Text>
          </Pressable>
        );
      }}
    />
  );
};

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    emptyCell: {
      flex: 1,
      height: 36,
    },
    dayCell: {
      flex: 1,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.sm,
    },
    dayText: {
      fontSize: theme.typography.label.md.fontSize,
      lineHeight: theme.typography.label.md.lineHeight,
      fontWeight: theme.typography.label.md.fontWeight,
      color: theme.colors.text.primary,
    },
    todayText: {
      color: theme.colors.action.primary,
      fontWeight: theme.typography.label.lg.fontWeight,
    },
    selectedDay: {
      backgroundColor: theme.colors.action.primary,
    },
    selectedText: {
      color: theme.colors.text.inverse,
      fontWeight: theme.typography.label.lg.fontWeight,
    },
  });
