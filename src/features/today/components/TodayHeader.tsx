import type { AppTheme } from "@/src/theme/types";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Spinner } from "@/src/components/ui/Spinner";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/lib/settings/format";
import { useUnreadCount } from "../../notifications/hooks/useNotifications";
import { useFocusEffect } from "@react-navigation/native";

/**
 * The streak metric's truthful states (TS-TODAY-TRUTH-002 / UX-015).
 *
 * A streak is a motivational metric: rendering a fabricated «۰» while the
 * value is loading or unavailable reads as "you broke your streak" — the exact
 * false negative the truthfulness rules forbid. The header therefore receives
 * the state itself, never a pre-coerced number.
 */
export type StreakState =
  | { state: "loading" }
  | { state: "ready"; value: number }
  | { state: "unavailable" };

interface Props {
  streak: StreakState;
  onPressCalendar: () => void;
  onPressMessages: () => void;
  onPressProfile?: () => void;
}

const UNAVAILABLE_LABEL = "اطلاعات در دسترس نیست";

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

  const streakA11y =
    streak.state === "ready"
      ? `امتیاز پیوستگی: ${toPersianDigits(streak.value)} روز`
      : streak.state === "loading"
        ? "امتیاز پیوستگی در حال بارگذاری"
        : `امتیاز پیوستگی: ${UNAVAILABLE_LABEL}`;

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

      <View style={styles.streakBox} accessibilityLabel={streakA11y}>
        <AppIcon
          name="Flame"
          size={theme.icons.sm}
          color={streak.state === "unavailable" ? theme.colors.text.tertiary : theme.colors.action.primary}
        />
        {streak.state === "ready" ? (
          <>
            <AppText variant="metricMd" color="primary">
              {toPersianDigits(streak.value)}
            </AppText>
            <AppText variant="captionMd" color="secondary">
              روز
            </AppText>
          </>
        ) : streak.state === "loading" ? (
          <Spinner size="small" />
        ) : (
          <AppText variant="captionMd" color="tertiary">
            {UNAVAILABLE_LABEL}
          </AppText>
        )}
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
