/**
 * CareCalendarItemCard — Interactive care task & reminder occurrence card
 * designed according to modern healthcare design specs and the provided visual layout.
 *
 * Features & Design:
 *  1. Flush top-right badge displaying Assignee Avatar and Custom Alias (no margins, attached to top-right corner).
 *  2. Top-left status badge / notification bell («نیازمند پیگیری»، «در انتظار تأیید»، آیکون زنگوله).
 *  3. Central row with squircle icon box, high-contrast title, and subtitle instructions.
 *  4. Bottom row with full pill action buttons: «رد کردن / Skip» and «ثبت انجام / Dose Taken» / «تأیید بیمار».
 *  5. Tapping on the card body navigates to the Task Details screen (`CareTaskDetailScreen`).
 */

import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { UnifiedCalendarItem } from "./CareCalendarPanel";

interface CareCalendarItemCardProps {
  item: UnifiedCalendarItem;
  onPressCard?: (item: UnifiedCalendarItem) => void;
  onToggleComplete: (item: UnifiedCalendarItem) => void;
  onSkipItem?: (item: UnifiedCalendarItem) => void;
  onConfirmTask?: (item: UnifiedCalendarItem) => void;
}

export function CareCalendarItemCard({
  item,
  onPressCard,
  onToggleComplete,
  onSkipItem,
  onConfirmTask,
}: CareCalendarItemCardProps) {
  const theme = useAppTheme();
  const styles = React.useMemo(() => makeStyles(theme), [theme]);

  const isCompleted = item.isCompleted || item.statusLabel === "انجام‌شده";

  // Determine card background theme
  const cardBgColor = isCompleted
    ? "#059669" // Soothing Emerald for completed
    : item.isOverdue
      ? "#2563EB" // Deep Royal Blue
      : "#2563EB"; // Signature Modern Healthcare Blue

  return (
    <View style={[styles.card, { backgroundColor: cardBgColor }]}>
      <Pressable
        onPress={() => onPressCard?.(item)}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}، ${item.timeLabel}، مسئول: ${item.assigneeLabel}`}
        style={({ pressed }) => [
          styles.contentPressable,
          pressed && styles.cardPressed,
        ]}
      >
        {/* 1. Top Row: Flush Assignee Badge on Right, Status / Bell on Left */}
        <View style={styles.topHeaderRow}>
          {/* Right Corner (RTL): Flush Assignee Box */}
          <View style={styles.flushAssigneeBox}>
            <View style={styles.avatarCircle}>
              <AppIcon
                name={item.isAssignedToMe ? "UserCheck" : "User"}
                size={11}
                color="#2563EB"
              />
            </View>
            <AppText variant="captionSm" weight="bold" style={styles.assigneeText}>
              {item.assigneeLabel}
            </AppText>
          </View>

          {/* Left Corner (RTL): Needs Follow-up / Confirmation / Urgent / Bell Icon */}
          <View style={styles.statusFollowupWrap}>
            {item.needsConfirmation ? (
              <View style={styles.urgentStatusPill}>
                <AppIcon name="CheckCheck" size={12} color="#D97706" />
                <AppText variant="captionSm" weight="bold" style={{ color: "#D97706" }}>
                  نیازمند تأیید
                </AppText>
              </View>
            ) : item.isOverdue ? (
              <View style={styles.urgentStatusPill}>
                <AppIcon name="AlertCircle" size={12} color="#DC2626" />
                <AppText variant="captionSm" weight="bold" style={{ color: "#DC2626" }}>
                  نیازمند پیگیری
                </AppText>
              </View>
            ) : item.priorityLabel === "فوری" ? (
              <View style={styles.urgentStatusPill}>
                <AppIcon name="Flame" size={12} color="#DC2626" />
                <AppText variant="captionSm" weight="bold" style={{ color: "#DC2626" }}>
                  فوری
                </AppText>
              </View>
            ) : (
              <View style={styles.bellIconCircle}>
                <AppIcon name="Bell" size={14} color="#2563EB" />
              </View>
            )}
          </View>
        </View>

        {/* 2. Middle Row: Category Icon Box + Title & Instructions */}
        <View style={styles.middleContentRow}>
          {/* Right: Squircle Category Icon Container */}
          <View style={styles.squircleIconBox}>
            <AppIcon name={item.categoryIcon} size={24} color="#FFFFFF" />
          </View>

          {/* Left: Title & Subtitle Instructions */}
          <View style={styles.titleColumn}>
            <AppText variant="bodyLg" weight="bold" style={styles.cardTitle}>
              {item.title}
            </AppText>
            {item.description ? (
              <AppText variant="captionMd" style={styles.cardSubtitle} numberOfLines={2}>
                {item.description}
              </AppText>
            ) : (
              <AppText variant="captionMd" style={styles.cardSubtitle}>
                {item.timeLabel} • برنامه مراقبتی
              </AppText>
            )}
          </View>
        </View>
      </Pressable>

      {/* 3. Bottom Row: Pill Action Buttons */}
      <View style={styles.bottomActionsRow}>
        {/* Skip / Cancel Button */}
        {!isCompleted && onSkipItem ? (
          <Pressable
            onPress={() => onSkipItem(item)}
            accessibilityRole="button"
            accessibilityLabel={`رد کردن ${item.title}`}
            style={({ pressed }) => [
              styles.skipActionPill,
              pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
            ]}
          >
            <AppIcon name="X" size={16} color="#DC2626" />
            <AppText variant="labelMd" weight="bold" style={{ color: "#DC2626" }}>
              رد کردن
            </AppText>
          </Pressable>
        ) : null}

        {/* Patient Confirmation Button (if required) */}
        {item.needsConfirmation && onConfirmTask ? (
          <Pressable
            onPress={() => onConfirmTask(item)}
            accessibilityRole="button"
            accessibilityLabel={`تأیید انجام ${item.title} توسط بیمار`}
            style={({ pressed }) => [
              styles.confirmActionPill,
              pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
            ]}
          >
            <AppIcon name="CheckCheck" size={16} color="#D97706" />
            <AppText variant="labelMd" weight="bold" style={{ color: "#D97706" }}>
              تأیید بیمار
            </AppText>
          </Pressable>
        ) : null}

        {/* Primary Complete / Dose Taken Button */}
        <Pressable
          onPress={() => onToggleComplete(item)}
          accessibilityRole="button"
          accessibilityLabel={
            isCompleted ? `لغو تکمیل ${item.title}` : `ثبت انجام ${item.title}`
          }
          style={({ pressed }) => [
            styles.completeActionPill,
            pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
          ]}
        >
          <AppIcon
            name={isCompleted ? "CheckCheck" : "CheckCircle2"}
            size={17}
            color={isCompleted ? "#059669" : "#1E293B"}
          />
          <AppText
            variant="labelMd"
            weight="bold"
            style={{ color: isCompleted ? "#059669" : "#1E293B" }}
          >
            {isCompleted
              ? "انجام‌شده"
              : item.type === "reminder"
                ? "ثبت مصرف"
                : "ثبت انجام"}
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: {
      borderRadius: 22,
      padding: 16,
      overflow: "hidden",
      marginBottom: 14,
      shadowColor: "#1E40AF",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 10,
      elevation: 4,
    },
    contentPressable: {
      marginBottom: 4,
    },
    cardPressed: {
      opacity: 0.96,
      transform: [{ scale: 0.995 }],
    },
    topHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: -16,
      marginRight: -16,
      marginLeft: -16,
      paddingLeft: 14,
    },
    flushAssigneeBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      backgroundColor: "rgba(255, 255, 255, 0.22)",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderBottomLeftRadius: 14,
    },
    avatarCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: "#FFFFFF",
      alignItems: "center",
      justifyContent: "center",
    },
    assigneeText: {
      color: "#FFFFFF",
      fontSize: 12,
    },
    statusFollowupWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingTop: 8,
    },
    urgentStatusPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: "rgba(255, 255, 255, 0.96)",
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    bellIconCircle: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: "rgba(255, 255, 255, 0.95)",
      alignItems: "center",
      justifyContent: "center",
    },
    middleContentRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 14,
      marginTop: 14,
      marginBottom: 14,
    },
    squircleIconBox: {
      width: 50,
      height: 50,
      borderRadius: 15,
      backgroundColor: "rgba(255, 255, 255, 0.22)",
      alignItems: "center",
      justifyContent: "center",
    },
    titleColumn: {
      flex: 1,
      gap: 4,
    },
    cardTitle: {
      textAlign: "right",
      color: "#FFFFFF",
      fontSize: 16,
      lineHeight: 22,
    },
    cardSubtitle: {
      textAlign: "right",
      color: "rgba(255, 255, 255, 0.88)",
      fontSize: 13,
      lineHeight: 18,
    },
    bottomActionsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    skipActionPill: {
      flex: 1,
      height: 42,
      borderRadius: 999,
      backgroundColor: "#FFFFFF",
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    confirmActionPill: {
      flex: 1.2,
      height: 42,
      borderRadius: 999,
      backgroundColor: "#FEF3C7",
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    completeActionPill: {
      flex: 1.4,
      height: 42,
      borderRadius: 999,
      backgroundColor: "#FFFFFF",
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
  });
}
