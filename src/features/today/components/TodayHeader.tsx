import type { AppTheme } from "@/src/theme/types";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { WaveHeader } from "@/src/components/ui/WaveHeader";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/lib/settings/format";
import { useUnreadCount } from "../../notifications/hooks/useNotifications";
import { useFocusEffect } from "@react-navigation/native";

/**
 * The streak metric's truthful states (TS-TODAY-TRUTH-002 / UX-015).
 *
 * A streak is a motivational metric: rendering a fabricated «۰» while the
 * value is loading reads as "you broke your streak". The header therefore
 * receives the state itself, never a pre-coerced number — and, per the product
 * rule for this surface, anything that is not a real positive count is simply
 * not rendered at all (no zero, no «unavailable» caption, no spinner).
 */
export type StreakState =
  | { state: "loading" }
  | { state: "ready"; value: number }
  | { state: "unavailable" };

interface Props {
  streak: StreakState;
  onPressCalendar: () => void;
  onPressMessages: () => void;
}

/**
 * Today's header — the wellness band.
 *
 * Reading right to left, as a Persian reader scans it: the calendar, then the
 * streak (flame plus its own count, the count sitting immediately beside the
 * glyph it belongs to), then the inbox on the far left. The account shortcut
 * is gone from here — it lives in the tab bar, and a header with three jobs
 * does not need a fourth.
 *
 * The streak is only drawn when the server returned a real value above zero:
 * a hidden metric is honest, a fabricated zero is not.
 */
export function TodayHeader({ streak, onPressCalendar, onPressMessages }: Props) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const band = theme.colors.header.secondary;

  const { data: unreadCount = 0, refetch } = useUnreadCount();

  // Refresh unread count strictly when the screen comes into focus.
  // This explicitly prevents socket polling overhead, executing safe V1 contract logic.
  useFocusEffect(
    React.useCallback(() => {
      refetch();
    }, [refetch])
  );

  const showStreak = streak.state === "ready" && streak.value > 0;
  const streakLabel = `امتیاز پیوستگی: ${toPersianDigits(
    streak.state === "ready" ? streak.value : 0
  )} روز`;

  return (
    <WaveHeader tone="secondary" testID="today-header">
      <View style={styles.row}>
        <Pressable
          onPress={onPressCalendar}
          style={styles.iconButton}
          hitSlop={theme.accessibility.hitSlop}
          accessibilityRole="button"
          accessibilityLabel="تقویم"
        >
          <AppIcon
            name="Calendar"
            size={theme.icons.md}
            color={band.foreground}
          />
        </Pressable>

        {showStreak ? (
          <View
            style={styles.streak}
            accessible
            accessibilityLabel={streakLabel}
          >
            <AppIcon
              name="Flame"
              size={theme.icons.md}
              color={theme.colors.accent.primary}
            />
            <AppText
              variant="labelLg"
              weight="bold"
              style={{ color: band.foreground }}
            >
              {toPersianDigits(streak.state === "ready" ? streak.value : 0)}
            </AppText>
          </View>
        ) : null}

        <View style={styles.spacer} />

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
          <AppIcon name="Mail" size={theme.icons.md} color={band.foreground} />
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
      </View>
    </WaveHeader>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    // row-reverse: the first child sits at the physical right edge.
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    iconButton: {
      width: theme.accessibility.touchTarget,
      height: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
    },
    streak: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    spacer: {
      flex: 1,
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
  });
