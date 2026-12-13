/**
 * CareCalendarAttentionSection — Displays items that need follow-up («نیازمند پیگیری»).
 *
 * Priority order:
 *  1. Urgent / High priority pending tasks
 *  2. Overdue unresolved items
 *  3. Imminent pending items
 *
 * Automatically hidden if no items require attention or if all items are completed.
 */

import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { UnifiedCalendarItem } from "./CareCalendarPanel";

interface CareCalendarAttentionSectionProps {
  items: UnifiedCalendarItem[];
  onQuickComplete?: (item: UnifiedCalendarItem) => void;
}

export function CareCalendarAttentionSection({
  items,
  onQuickComplete,
}: CareCalendarAttentionSectionProps) {
  const theme = useAppTheme();
  const styles = React.useMemo(() => makeStyles(theme), [theme]);

  // Find the top attention item:
  // Priority 1: Overdue
  // Priority 2: Urgent / High
  // Priority 3: Pending
  const topAttentionItem = React.useMemo(() => {
    const overdue = items.find((i) => i.isOverdue && !i.isCompleted);
    if (overdue) return overdue;

    const urgent = items.find(
      (i) =>
        !i.isCompleted &&
        (i.priorityLabel === "فوری" || i.priorityLabel === "مهم"),
    );
    if (urgent) return urgent;

    return items.find((i) => !i.isCompleted);
  }, [items]);

  if (!topAttentionItem) return null;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <AppIcon
            name="AlertCircle"
            size={16}
            color={
              topAttentionItem.isOverdue
                ? theme.colors.status.error
                : theme.colors.action.primaryDark
            }
          />
          <AppText
            variant="captionSm"
            weight="bold"
            style={{
              color: topAttentionItem.isOverdue
                ? theme.colors.status.error
                : theme.colors.action.primaryDark,
            }}
          >
            نیازمند پیگیری
          </AppText>
        </View>

        <View style={styles.timeTag}>
          <AppIcon name="Clock" size={12} color={theme.colors.text.secondary} />
          <AppText variant="captionSm" weight="bold" color="secondary">
            {topAttentionItem.timeLabel}
          </AppText>
        </View>
      </View>

      <View style={styles.bodyRow}>
        <View style={styles.iconWrap}>
          <AppIcon
            name={topAttentionItem.categoryIcon}
            size={18}
            color={theme.colors.action.primary}
          />
        </View>

        <View style={styles.contentCol}>
          <AppText variant="bodyMd" weight="bold" numberOfLines={1}>
            {topAttentionItem.title}
          </AppText>
          <AppText variant="captionSm" color="secondary" numberOfLines={1}>
            مسئول: {topAttentionItem.assigneeLabel}
          </AppText>
        </View>

        {onQuickComplete ? (
          <Pressable
            onPress={() => onQuickComplete(topAttentionItem)}
            accessibilityRole="button"
            accessibilityLabel={`ثبت سریع ${topAttentionItem.title}`}
            style={({ pressed }) => [
              styles.actionButton,
              pressed && styles.actionButtonPressed,
            ]}
          >
            <AppIcon name="Check" size={14} color={theme.colors.text.inverse} />
            <AppText
              variant="captionSm"
              weight="bold"
              style={{ color: theme.colors.text.inverse }}
            >
              ثبت انجام
            </AppText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      backgroundColor: "#EEF6FF",
      borderRadius: theme.radius.xl,
      borderWidth: 1.2,
      borderColor: "#BAE0FD",
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.xs,
      ...theme.shadows.sm,
    },
    headerRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    titleWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    timeTag: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      backgroundColor: "rgba(255, 255, 255, 0.85)",
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing[2],
      borderRadius: theme.radius.pill,
    },
    bodyRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    iconWrap: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: "#DCEEFE",
    },
    contentCol: {
      flex: 1,
      gap: theme.spacing[2],
    },
    actionButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      backgroundColor: theme.colors.status.success,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.pill,
      ...theme.shadows.sm,
    },
    actionButtonPressed: {
      opacity: theme.motion.pressed.opacity,
    },
  });
}
