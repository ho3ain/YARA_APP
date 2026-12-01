import type { AppTheme } from "@/src/theme/types";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { WaveHeader } from "@/src/components/ui/WaveHeader";
import { YaraLogo } from "@/src/components/brand/YaraLogo";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/lib/settings/format";
import { useUnreadCount } from "../../notifications/hooks/useNotifications";
import { useFocusEffect } from "@react-navigation/native";

/**
 * The streak metric's truthful states (TS-TODAY-TRUTH-002 / UX-015).
 *
 * A streak is a motivational metric: a fabricated «۰» reads as "you broke your
 * streak". The header receives the state itself, never a pre-coerced number,
 * and draws the count only for a real positive value — while the flame itself
 * is always present, so the metric never disappears from the header entirely.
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
 * Today's header — the wellness band, flat-edged.
 *
 * Reading right to left, as a Persian reader scans it: the calendar, then the
 * flame with its count beside it in a rounded streak box, then the centred YARA
 * wordmark, then the inbox and the wallet shortcut on the far left.
 */
export function TodayHeader({
  streak,
  onPressCalendar,
  onPressMessages,
  onPressWallet,
}: Props) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const band = theme.colors.header.secondary;

  const { data: unreadCount = 0, refetch } = useUnreadCount();
  const refetchRef = React.useRef(refetch);
  refetchRef.current = refetch;

  // Refresh unread count strictly when the screen comes into focus.
  // This explicitly prevents socket polling overhead, executing safe V1 contract logic.
  useFocusEffect(
    React.useCallback(() => {
      void refetchRef.current();
    }, []),
  );

  const hasStreak = streak.state === "ready" && streak.value > 0;
  const streakValue = streak.state === "ready" ? streak.value : 0;

  return (
    <WaveHeader
      tone="secondary"
      variant="flat"
      corners="none"
      titleNode={
        <View style={styles.titleContainer}>
          <YaraLogo
            variant="primary-horizontal"
            width={96}
            height={32}
            accessibilityLabel="لوگوی یارا"
          />
          <AppText style={styles.hiddenAccessibleText}>یارا</AppText>
        </View>
      }
      titleLabel="امروز"
      testID="today-header"
      right={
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
              size={22}
              color={band.foreground}
            />
          </Pressable>

          <View
            style={styles.streakBox}
            accessible
            // No claim is made when there is no real value to report.
            accessibilityLabel={
              hasStreak
                ? `امتیاز پیوستگی: ${toPersianDigits(streakValue)} روز`
                : "امتیاز پیوستگی"
            }
          >
            <AppIcon
              name="Flame"
              size={22}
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
      }
      left={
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
              size={theme.icons.md}
              color={band.foreground}
            />
            {unreadCount > 0 ? (
              <View style={[styles.badge, { borderColor: band.from }]}>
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
              size={theme.icons.md}
              color={band.foreground}
            />
          </Pressable>
        </View>
      }
    />
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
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
      width: 38,
      height: 38,
      alignItems: "center",
      justifyContent: "center",
    },
    streakBox: {
      flexDirection: "row",
      direction: "rtl",
      alignItems: "center",
      gap: 4,
      backgroundColor: theme.isDark
        ? "rgba(255, 255, 255, 0.12)"
        : "rgba(255, 255, 255, 0.85)",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.isDark
        ? "rgba(255, 255, 255, 0.15)"
        : "rgba(23, 74, 70, 0.12)",
      minHeight: 30,
      ...theme.shadows.xs,
    },
    streakCount: {
      color: theme.colors.header.secondary.foreground,
      fontSize: 14,
      fontWeight: "700",
    },
    badge: {
      position: "absolute",
      top: theme.spacing.xxs,
      right: theme.spacing.xxs,
      minWidth: theme.spacing.lg,
      height: theme.spacing.lg,
      borderRadius: theme.radius.pill,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.xxs,
      borderWidth: theme.borders.medium,
      backgroundColor: theme.colors.status.error,
    },
    badgeText: {
      fontSize: theme.typography.caption.sm.fontSize,
      lineHeight: theme.typography.caption.sm.lineHeight,
    },
    titleContainer: {
      alignItems: "center",
      justifyContent: "center",
    },
    hiddenAccessibleText: {
      position: "absolute",
      width: 0,
      height: 0,
      opacity: 0,
      overflow: "hidden",
    },
  });
