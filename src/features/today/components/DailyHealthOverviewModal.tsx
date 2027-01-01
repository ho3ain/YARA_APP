import React, { useMemo } from "react";
import { View, StyleSheet, Modal, Pressable, ScrollView, Share } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/lib/settings/format";
import {
  DailyHealthOverviewCard,
  type DailyHealthOverviewCardProps,
} from "./DailyHealthOverviewCard";
import {
  DAY_STATUS_COPY_FA,
  resolveDayStatus,
  type DayStatus,
} from "./dayStatus";

export interface DailyHealthOverviewModalProps extends DailyHealthOverviewCardProps {
  visible: boolean;
  onClose: () => void;
  /**
   * T-11 (FEAT-002): the day's backend-vocabulary status, computed by the
   * Today screen from the real occurrences (including missed counts the
   * card totals cannot express). Derived from the card totals when omitted.
   */
  dayStatus?: DayStatus;
}

/**
 * DailyHealthOverviewModal — T-11 (FEAT-002): the day-status popup is a
 * FULL-SCREEN surface (no margin, no card chrome, green background) with an
 * icon-only circular share button and the day's report. The headline copy is
 * picked by the day's resolved status (D-5 wording).
 */
export function DailyHealthOverviewModal({
  visible,
  onClose,
  dayStatus: dayStatusProp,
  ...cardProps
}: DailyHealthOverviewModalProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const dayStatus =
    dayStatusProp ??
    resolveDayStatus({
      total: cardProps.totalTasks,
      completed: cardProps.completedTasks,
      missed: 0,
    });
  const statusCopy = DAY_STATUS_COPY_FA[dayStatus];

  const handleShare = () => {
    const counts =
      cardProps.totalTasks > 0
        ? `${toPersianDigits(cardProps.completedTasks)} از ${toPersianDigits(cardProps.totalTasks)} مورد انجام شده است.`
        : "برای امروز برنامه‌ای ثبت نشده است.";
    void Share.share({
      message: `گزارش وضعیت سلامت امروز\n${statusCopy}\n${counts}`,
      title: "گزارش وضعیت سلامت امروز",
    }).catch(() => {
      // Sharing is best-effort; dismissing the native sheet is not an error.
    });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      testID="daily-health-overview-modal"
    >
      <View style={styles.screen}>
        <View style={styles.header}>
          <Pressable
            onPress={handleShare}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="اشتراک‌گذاری گزارش روز"
            testID="today-day-status-share"
            style={styles.circleBtn}
          >
            <AppIcon name="Share2" size={18} color={theme.colors.text.primary} />
          </Pressable>

          <AppText variant="headingSm" weight="bold" color="primary">
            خلاصه وضعیت سلامت
          </AppText>

          <Pressable
            onPress={onClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="بستن"
            style={styles.circleBtn}
          >
            <AppIcon name="X" size={18} color={theme.colors.text.secondary} />
          </Pressable>
        </View>

        <AppText
          variant="bodyLg"
          weight="bold"
          color="primary"
          align="right"
          testID="today-day-status-copy"
          style={styles.statusCopy}
        >
          {statusCopy}
        </AppText>

        <ScrollView
          bounces={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <DailyHealthOverviewCard {...cardProps} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    // T-11: full-screen, edge-to-edge green surface — no margin, no radius.
    screen: {
      flex: 1,
      backgroundColor: theme.colors.status.successSoft,
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
    },
    header: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingBottom: theme.spacing.xs,
    },
    circleBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    statusCopy: {
      paddingHorizontal: theme.spacing.xs,
    },
    scrollContent: {
      flexGrow: 1,
    },
  });
