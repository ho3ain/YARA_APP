/**
 * CareCalendarFilterBar — Smart filter chips for the shared care calendar.
 *
 * Styled exactly matching the Doctor Search / HubFilters chip design:
 *  - Generous internal padding and border styling
 *  - No emojis
 *  - Interactive count badges
 *  - Active and inactive token states
 */

import React from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";
import { toPersianDigits } from "@/src/utils/digits";

export type CalendarFilterType =
  | "all"
  | "medications"
  | "tasks"
  | "my_tasks"
  | "companion_tasks"
  | "overdue"
  | "completed";

export interface FilterCountMap {
  all: number;
  medications: number;
  tasks: number;
  my_tasks: number;
  companion_tasks: number;
  overdue: number;
  completed: number;
}

interface CareCalendarFilterBarProps {
  activeFilter: CalendarFilterType;
  onSelectFilter: (filter: CalendarFilterType) => void;
  counts: FilterCountMap;
}

const FILTER_CONFIGS: Array<{
  id: CalendarFilterType;
  label: string;
}> = [
  { id: "all", label: "همه" },
  { id: "medications", label: "داروها" },
  { id: "tasks", label: "وظایف" },
  { id: "my_tasks", label: "وظایف من" },
  { id: "companion_tasks", label: "وظایف همراهان" },
  { id: "overdue", label: "معوق" },
  { id: "completed", label: "انجام‌شده" },
];

export function CareCalendarFilterBar({
  activeFilter,
  onSelectFilter,
  counts,
}: CareCalendarFilterBarProps) {
  const theme = useAppTheme();
  const styles = React.useMemo(() => makeStyles(theme), [theme]);

  const handlePress = (filter: CalendarFilterType) => {
    haptics.selection();
    onSelectFilter(filter);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {FILTER_CONFIGS.map((cfg) => {
          const isSelected = activeFilter === cfg.id;
          const count = counts[cfg.id] ?? 0;

          return (
            <Pressable
              key={cfg.id}
              onPress={() => handlePress(cfg.id)}
              accessibilityRole="button"
              accessibilityLabel={`${cfg.label}، ${count} مورد`}
              accessibilityState={{ selected: isSelected }}
              style={({ pressed }) => [
                styles.chip,
                isSelected ? styles.chipSelected : styles.chipUnselected,
                pressed && styles.chipPressed,
              ]}
            >
              <AppText
                variant="captionSm"
                weight={isSelected ? "bold" : "medium"}
                style={[
                  styles.chipText,
                  isSelected && { color: theme.colors.action.primaryDark },
                ]}
              >
                {cfg.label}
              </AppText>

              {count > 0 ? (
                <View
                  style={[
                    styles.countBadge,
                    isSelected ? styles.countBadgeSelected : styles.countBadgeUnselected,
                  ]}
                >
                  <AppText
                    variant="captionSm"
                    weight="bold"
                    style={[
                      styles.countText,
                      isSelected
                        ? { color: theme.colors.text.inverse }
                        : { color: theme.colors.text.secondary },
                    ]}
                  >
                    {toPersianDigits(count)}
                  </AppText>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      marginVertical: theme.spacing.xs,
    },
    scrollContent: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.xs,
      paddingVertical: theme.spacing.xs,
    },
    chip: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs + 2,
      paddingHorizontal: theme.spacing.md + 2,
      paddingVertical: theme.spacing.sm,
      minHeight: 38,
      borderRadius: theme.radius.pill,
      borderWidth: 1.2,
      ...theme.shadows.sm,
    },
    chipUnselected: {
      backgroundColor: theme.colors.background.surface,
      borderColor: theme.colors.border.secondary,
    },
    chipSelected: {
      backgroundColor: theme.colors.action.primarySoft,
      borderColor: theme.colors.action.primary,
    },
    chipPressed: {
      opacity: theme.motion.pressed.opacity,
    },
    chipText: {
      color: theme.colors.text.secondary,
      fontSize: 13,
      lineHeight: 18,
    },
    countBadge: {
      minWidth: 20,
      height: 20,
      paddingHorizontal: 6,
      borderRadius: theme.radius.pill,
      alignItems: "center",
      justifyContent: "center",
    },
    countBadgeUnselected: {
      backgroundColor: theme.colors.background.primary,
    },
    countBadgeSelected: {
      backgroundColor: theme.colors.action.primary,
    },
    countText: {
      fontSize: 11,
      lineHeight: 14,
    },
  });
}
