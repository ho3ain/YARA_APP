/**
 * CareCalendarNextUpCard — Prominent "Next Up" hero banner for the upcoming item.
 *
 * Displays the next pending task or medication occurrence with:
 *  - Time badge & countdown highlight
 *  - Title & Category Icon
 *  - Assigned performer
 *  - Quick 1-tap complete action
 */

import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { UnifiedCalendarItem } from "./CareCalendarPanel";

interface CareCalendarNextUpCardProps {
  item: UnifiedCalendarItem;
  onQuickComplete: (item: UnifiedCalendarItem) => void;
}

export function CareCalendarNextUpCard({
  item,
  onQuickComplete,
}: CareCalendarNextUpCardProps) {
  const theme = useAppTheme();
  const styles = React.useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={styles.bannerContainer}>
      <View style={styles.bannerHeader}>
        <View style={styles.headerTag}>
          <AppIcon name="Sparkles" size={14} color={theme.colors.action.primaryDark} />
          <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
            نزدیک‌ترین برنامه پیش‌رو
          </AppText>
        </View>

        <View style={styles.timeTag}>
          <AppIcon name="Clock" size={13} color={theme.colors.action.primaryDark} />
          <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
            {item.timeLabel}
          </AppText>
        </View>
      </View>

      <View style={styles.bannerBody}>
        <View style={styles.itemIconWrap}>
          <AppIcon name={item.categoryIcon} size={20} color={theme.colors.action.primary} />
        </View>

        <View style={styles.textColumn}>
          <AppText variant="bodyMd" weight="bold" numberOfLines={1}>
            {item.title}
          </AppText>
          {item.description ? (
            <AppText variant="captionSm" color="secondary" numberOfLines={1}>
              {item.description}
            </AppText>
          ) : (
            <AppText variant="captionSm" color="secondary">
              انجام‌دهنده: {item.assigneeLabel}
            </AppText>
          )}
        </View>

        <Pressable
          onPress={() => onQuickComplete(item)}
          accessibilityRole="button"
          accessibilityLabel={`ثبت سریع انجام ${item.title}`}
          style={({ pressed }) => [
            styles.quickCompleteButton,
            pressed && styles.quickCompleteButtonPressed,
          ]}
        >
          <AppIcon name="Check" size={16} color={theme.colors.text.inverse} />
          <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.text.inverse }}>
            ثبت انجام
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    bannerContainer: {
      backgroundColor: "#EEF6FF",
      borderRadius: theme.radius.xl,
      borderWidth: 1.5,
      borderColor: "#BAE0FD",
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
      ...theme.shadows.sm,
    },
    bannerHeader: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    headerTag: {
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
    bannerBody: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    itemIconWrap: {
      width: 38,
      height: 38,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: "#DCEEFE",
    },
    textColumn: {
      flex: 1,
      gap: theme.spacing[2],
    },
    quickCompleteButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      backgroundColor: theme.colors.status.success,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.pill,
      ...theme.shadows.sm,
    },
    quickCompleteButtonPressed: {
      opacity: theme.motion.pressed.opacity,
    },
  });
}
