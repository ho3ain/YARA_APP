/**
 * CareCalendarFilterBar — Multi-dimensional smart filter chips for the shared care calendar.
 *
 * Filter dimensions:
 *  1. Responsibility:
 *     - All («همه»)
 *     - Assigned to Me («بر عهده من»)
 *     - Assigned to Others («بر عهده دیگران»)
 *     - Unassigned («بدون مسئول»)
 *  2. Program Type:
 *     - Medications («داروها»)
 *     - Care Tasks («وظایف مراقبتی»)
 *  3. Status:
 *     - Pending («در انتظار»)
 *     - Completed («انجام‌شده»)
 *     - Overdue («معوق»)
 *     - Needs Confirmation («نیازمند تأیید»)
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
  | "my_tasks"
  | "companion_tasks"
  | "unassigned"
  | "medications"
  | "tasks"
  | "pending"
  | "completed"
  | "overdue"
  | "needs_confirmation";

export interface FilterCountMap {
  all: number;
  my_tasks: number;
  companion_tasks: number;
  unassigned: number;
  medications: number;
  tasks: number;
  pending: number;
  completed: number;
  overdue: number;
  needs_confirmation: number;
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
  { id: "my_tasks", label: "بر عهده من" },
  { id: "companion_tasks", label: "بر عهده دیگران" },
  { id: "unassigned", label: "بدون مسئول" },
  { id: "medications", label: "داروها" },
  { id: "tasks", label: "وظایف مراقبتی" },
  { id: "pending", label: "در انتظار" },
  { id: "completed", label: "انجام‌شده" },
  { id: "overdue", label: "معوق" },
  { id: "needs_confirmation", label: "نیازمند تأیید" },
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

          // Don't clutter with zero-count secondary filters (keep all, my_tasks, companion_tasks, medications, tasks always visible)
          if (
            count === 0 &&
            cfg.id !== "all" &&
            cfg.id !== "my_tasks" &&
            cfg.id !== "companion_tasks" &&
            cfg.id !== "medications" &&
            cfg.id !== "tasks"
          ) {
            return null;
          }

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
