import type { AppTheme } from "@/src/theme/types";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/lib/settings/format";
import { useUnreadCount } from "../../notifications/hooks/useNotifications";
import { useFocusEffect } from "@react-navigation/native";

interface Props {
  streak: number;
  onPressCalendar: () => void;
  onPressMessages: () => void;
  onPressProfile?: () => void;
}

export function TodayHeader({
  streak,
  onPressCalendar,
  onPressMessages,
  onPressProfile,
}: Props) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  
  const { data: unreadCount = 0, refetch } = useUnreadCount();

  // Refresh unread count strictly when the screen comes into focus.
  // This explicitly prevents socket polling overhead, executing safe V1 contract logic.
  useFocusEffect(
    React.useCallback(() => {
      refetch();
    }, [refetch])
  );

  return (
    <View style={styles.container}>
      {onPressProfile ? (
        <Pressable onPress={onPressProfile} style={styles.iconBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel="پروفایل کاربر">
          <AppIcon name="CircleUser" size={24} color={theme.colors.text.primary} />
        </Pressable>
      ) : null}

      <Pressable onPress={onPressMessages} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel={unreadCount > 0 ? `پیام‌ها، ${toPersianDigits(unreadCount)} پیام خوانده‌نشده` : "پیام‌ها"}>
        <AppIcon name="MessageCircle" size={24} color={theme.colors.text.primary} />
        {unreadCount > 0 && (
          <View style={styles.badge}>
            <AppText variant="captionSm" color="inverse" weight="bold" style={styles.badgeText}>
              {unreadCount > 99 ? `${toPersianDigits(99)}+` : toPersianDigits(unreadCount)}
            </AppText>
          </View>
        )}
      </Pressable>

      <View style={{ flex: 1 }} />

      <View style={styles.streakBox}>
        <AppIcon name="Flame" size={theme.icons.sm} color={theme.colors.action.primary} />
        <AppText variant="metricMd" color="primary">
          {toPersianDigits(streak)}
        </AppText>
      </View>

      <View style={{ flex: 1 }} />

      <Pressable onPress={onPressCalendar} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="تقویم">
        <AppIcon name="Calendar" size={24} color={theme.colors.text.primary} />
      </Pressable>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
    },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.xl,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badge: {
      position: 'absolute',
      top: -2,
      right: -4,
      minWidth: 18,
      height: 18,
      borderRadius: theme.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.xs,
      borderWidth: 1.5,
      backgroundColor: theme.colors.status.error,
      borderColor: theme.colors.raw.white,
    },
    badgeText: {
      fontSize: theme.typography.caption.sm.fontSize,
      lineHeight: theme.typography.caption.sm.lineHeight,
    },
    streakBox: {
      flexDirection: 'row-reverse',
      alignItems: 'center',
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.action.primarySoft,
    },
  });
