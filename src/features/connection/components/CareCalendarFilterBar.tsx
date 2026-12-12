/**
 * CareCalendarFilterBar — Smart filter chips for the shared care calendar.
 *
 * Allows one-tap filtering of daily tasks:
 *  - All items (همه)
 *  - Medications / Reminders (داروها)
 *  - Care Tasks (وظایف)
 *  - My Tasks (وظایف من)
 *  - Companion Tasks (وظایف همراهان)
 *  - Overdue (گذشته از موعد)
 *  - Completed (انجام‌شده)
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
  emoji?: string;
}> = [
  { id: "all", label: "همه" },
  { id: "medications", label: "داروها", emoji: "💊" },
  { id: "tasks", label: "وظایف", emoji: "📋" },
  { id: "my_tasks", label: "وظایف من", emoji: "👤" },
  { id: "companion_tasks", label: "همراهان", emoji: "👥" },
  { id: "overdue", label: "معوق", emoji: "⚠️" },
  { id: "completed", label: "انجام‌شده", emoji: "✅" },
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
                isSelected && styles.chipSelected,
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
                {cfg.emoji ? `${cfg.emoji} ` : ""}
                {cfg.label}
              </AppText>

              {count > 0 ? (
                <View
                  style={[
                    styles.countBadge,
                    isSelected && styles.countBadgeSelected,
                  ]}
                >
                  <AppText
                    variant="captionSm"
                    weight="bold"
                    style={[
                      styles.countText,
                      isSelected && { color: theme.colors.text.inverse },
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
      marginVertical: theme.spacing[2],
    },
    scrollContent: {
      direction: "rtl",
      flexDirection: "row",
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing[2],
    },
    chip: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs + 2,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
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
    },
    countBadge: {
      minWidth: 18,
      height: 18,
      paddingHorizontal: theme.spacing.xs,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    countBadgeSelected: {
      backgroundColor: theme.colors.action.primary,
    },
    countText: {
      fontSize: 10,
      lineHeight: 12,
      color: theme.colors.text.secondary,
    },
  });
}
