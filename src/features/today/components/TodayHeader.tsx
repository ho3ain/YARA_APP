import type { AppTheme } from "@/src/theme/types";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/lib/settings/format";
import { useUnreadCount } from "../../notifications/hooks/useNotifications";
import { useFocusEffect } from "@react-navigation/native";

/**
 * The streak metric's truthful states (TS-TODAY-TRUTH-002 / UX-015).
 */
export type StreakState =
  | { state: "loading" }
  | { state: "ready"; value: number }
  | { state: "unavailable" };

interface Props {
  streak: StreakState;
  onPressCalendar: () => void;
  onPressMessages: () => void;
  /** Wallet management moved next to the inbox (owner decision). */
  onPressWallet: () => void;
}

const FLAME_ORANGE = "#FF6A00";

/**
 * Today's transparent header — fits seamlessly on top of the organic patterned background.
 */
export function TodayHeader({
  streak,
  onPressCalendar,
  onPressMessages,
  onPressWallet,
}: Props) {
  const theme = useAppTheme();
  const styles = createStyles(theme);

  const { data: unreadCount = 0, refetch } = useUnreadCount();
  const refetchRef = React.useRef(refetch);
  refetchRef.current = refetch;

  // Refresh unread count strictly when the screen comes into focus.
  useFocusEffect(
    React.useCallback(() => {
      void refetchRef.current();
    }, []),
  );

  const hasStreak = streak.state === "ready" && streak.value > 0;
  const streakValue = streak.state === "ready" ? streak.value : 0;

  return (
    <View style={styles.headerContainer} testID="today-header">
      {/* Right side (RTL start): Calendar and Streak Box */}
      <View style={styles.rightGroup}>
        <Pressable
          onPress={onPressCalendar}
          style={styles.iconButton}
          hitSlop={theme.accessibility.hitSlop}
          accessibilityRole="button"
          accessibilityLabel="تقویم"
          testID="today-calendar-button"
        >
          <AppIcon
            name="CalendarDays"
            size={24}
            color={theme.colors.action.primary}
          />
        </Pressable>

        <View
          style={styles.streakBox}
          accessible
          accessibilityLabel={
            hasStreak
              ? `امتیاز پیوستگی: ${toPersianDigits(streakValue)} روز`
              : "امتیاز پیوستگی"
          }
        >
          <AppIcon
            name="Flame"
            size={20}
            color={FLAME_ORANGE}
          />
          {hasStreak ? (
            <AppText
              variant="labelMd"
              weight="bold"
              style={styles.streakCount}
            >
              {toPersianDigits(streakValue)}
            </AppText>
          ) : null}
        </View>
      </View>

      {/* Center: "یارا" Wordmark */}
      <View
        style={styles.titleContainer}
        accessible
        accessibilityRole="header"
        accessibilityLabel="امروز"
        testID="today-header-title"
      >
        <AppText
          variant="headingMd"
          weight="bold"
          style={styles.headerTitleText}
        >
          یارا
        </AppText>
      </View>

      {/* Left side (RTL end): Messages and Wallet */}
      <View style={styles.leftGroup}>
        <Pressable
          onPress={onPressMessages}
          style={styles.iconButton}
          hitSlop={theme.accessibility.hitSlop}
          accessibilityRole="button"
          accessibilityLabel={
            unreadCount > 0
              ? `پیام‌ها، ${toPersianDigits(unreadCount)} پیام خوانده‌نشده`
              : "پیام‌ها"
          }
        >
          <AppIcon
            name="Mail"
            size={24}
            color={theme.colors.action.primary}
          />
          {unreadCount > 0 ? (
            <View style={styles.badge}>
              <AppText
                variant="captionSm"
                color="inverse"
                weight="bold"
                style={styles.badgeText}
              >
                {unreadCount > 99
                  ? `${toPersianDigits(99)}+`
                  : toPersianDigits(unreadCount)}
              </AppText>
            </View>
          ) : null}
        </Pressable>

        <Pressable
          onPress={onPressWallet}
          style={styles.iconButton}
          hitSlop={theme.accessibility.hitSlop}
          accessibilityRole="button"
          accessibilityLabel="کیف پول"
          testID="today-wallet-button"
        >
          <AppIcon
            name="Wallet"
            size={24}
            color={theme.colors.action.primary}
          />
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    headerContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.xs,
      backgroundColor: "transparent",
    },
    leftGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    rightGroup: {
      flexDirection: "row",
      direction: "rtl",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    iconButton: {
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    streakBox: {
      flexDirection: "row",
      direction: "rtl",
      alignItems: "center",
      gap: 4,
      backgroundColor: theme.colors.background.surface,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: "rgba(0, 0, 0, 0.05)",
      minHeight: 32,
      ...theme.shadows.xs,
    },
    streakCount: {
      color: theme.colors.action.primary,
      fontSize: 14,
      fontWeight: "700",
    },
    titleContainer: {
      alignItems: "center",
      justifyContent: "center",
    },
    headerTitleText: {
      fontSize: 22,
      fontWeight: "bold",
      color: theme.colors.action.primary,
    },
    badge: {
      position: "absolute",
      top: 4,
      right: 4,
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 2,
      backgroundColor: theme.colors.status.error,
    },
    badgeText: {
      fontSize: 10,
      lineHeight: 12,
    },
  });
