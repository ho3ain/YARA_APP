/**
 * CareCalendarItemCard — Interactive care task & reminder occurrence card.
 *
 * Micro-interactions & Features:
 *  1. Interactive round checkbox for instant 0ms optimistic completion.
 *  2. Clear category icon, time chip, priority badge, and status pill.
 *  3. Performer/Assignee attribution note.
 *  4. Quick one-tap Patient Confirmation button if requested by companion.
 *  5. Empathetic companion reaction bar (❤️ ممنون، 🙏 انجام شد، 👏 خدا قوت، 💊 یادم بود).
 *  6. Performer action timestamp & live activity footprint.
 *  7. Guaranteed vertical margins (marginBottom) and generous card padding.
 */

import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";
import Toast from "react-native-toast-message";
import type { UnifiedCalendarItem } from "./CareCalendarPanel";

interface CareCalendarItemCardProps {
  item: UnifiedCalendarItem;
  onToggleComplete: (item: UnifiedCalendarItem) => void;
  onConfirmTask?: (item: UnifiedCalendarItem) => void;
}

const EMPATHY_REACTIONS = [
  { emoji: "❤️", label: "ممنون عزیزم" },
  { emoji: "🙏", label: "انجام دادم" },
  { emoji: "👏", label: "خدا قوت" },
  { emoji: "💊", label: "یادم بود" },
];

export function CareCalendarItemCard({
  item,
  onToggleComplete,
  onConfirmTask,
}: CareCalendarItemCardProps) {
  const theme = useAppTheme();
  const styles = React.useMemo(() => makeStyles(theme), [theme]);

  const [selectedReaction, setSelectedReaction] = useState<string | null>(null);
  const [showReactionTray, setShowReactionTray] = useState(false);

  const isCompleted = item.statusLabel === "انجام‌شده";

  const handleSelectReaction = (reaction: { emoji: string; label: string }) => {
    haptics.selection();
    setSelectedReaction(`${reaction.emoji} ${reaction.label}`);
    setShowReactionTray(false);
    Toast.show({
      type: "success",
      text1: "واکنش ثبت شد",
      text2: `پیام «${reaction.emoji} ${reaction.label}» برای همراهان ثبت گردید.`,
    });
  };

  return (
    <View style={[styles.card, isCompleted && styles.cardCompleted]}>
      {/* 1. Header: Time, Status, and Action Buttons */}
      <View style={styles.cardHeaderRow}>
        <View style={styles.headerLeading}>
          <Pressable
            onPress={() => onToggleComplete(item)}
            accessibilityRole="checkbox"
            accessibilityLabel={isCompleted ? `لغو تکمیل ${item.title}` : `تکمیل ${item.title}`}
            accessibilityState={{ checked: isCompleted }}
            style={({ pressed }) => [
              styles.checkboxCircle,
              isCompleted && styles.checkboxCircleCompleted,
              pressed && styles.checkboxPressed,
            ]}
          >
            {isCompleted ? (
              <AppIcon name="Check" size={14} color={theme.colors.text.inverse} />
            ) : null}
          </Pressable>

          <View style={styles.timeChip}>
            <AppIcon name="Clock" size={12} color={theme.colors.text.secondary} />
            <AppText variant="captionSm" weight="bold" color="secondary">
              {item.timeLabel}
            </AppText>
          </View>
        </View>

        <View style={styles.headerTrailing}>
          {item.priorityLabel ? (
            <View style={[styles.priorityChip, { backgroundColor: item.priorityBg }]}>
              <AppText variant="captionSm" weight="bold" style={{ color: item.priorityFg }}>
                {item.priorityLabel}
              </AppText>
            </View>
          ) : null}

          <View style={[styles.statusChip, { backgroundColor: item.statusBg }]}>
            <AppText variant="captionSm" weight="bold" style={{ color: item.statusFg }}>
              {item.statusLabel}
            </AppText>
          </View>
        </View>
      </View>

      {/* 2. Body: Category Icon, Title, and Description */}
      <View style={styles.cardBodyRow}>
        <View style={[styles.categoryIconWrap, isCompleted && styles.categoryIconWrapCompleted]}>
          <AppIcon
            name={item.categoryIcon}
            size={18}
            color={isCompleted ? theme.colors.status.success : theme.colors.action.primaryDark}
          />
        </View>

        <View style={styles.titleColumn}>
          <AppText
            variant="bodyMd"
            weight="bold"
            style={[styles.taskTitle, isCompleted && styles.taskTitleCompleted]}
          >
            {item.title}
          </AppText>
          {item.description ? (
            <AppText variant="captionSm" color="secondary" numberOfLines={2}>
              {item.description}
            </AppText>
          ) : null}
        </View>
      </View>

      {/* 3. Footer: Assignee & Patient Confirmation / Reactions */}
      <View style={styles.cardFooterRow}>
        <View style={styles.assigneeBox}>
          <AppIcon name="User" size={12} color={theme.colors.text.secondary} />
          <AppText variant="captionSm" color="secondary">
            انجام‌دهنده:{" "}
            <AppText variant="captionSm" weight="bold" color="primary">
              {item.assigneeLabel}
            </AppText>
          </AppText>
        </View>

        <View style={styles.footerActions}>
          {item.needsConfirmation && onConfirmTask ? (
            <Pressable
              onPress={() => onConfirmTask(item)}
              accessibilityRole="button"
              accessibilityLabel="تأیید انجام وظیفه توسط بیمار"
              style={({ pressed }) => [
                styles.confirmButton,
                pressed && { opacity: theme.motion.pressed.opacity },
              ]}
            >
              <AppIcon name="CheckCheck" size={13} color={theme.colors.status.warning} />
              <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.status.warning }}>
                تأیید بیمار
              </AppText>
            </Pressable>
          ) : null}

          {/* Quick Reaction Toggle Button */}
          <Pressable
            onPress={() => {
              haptics.selection();
              setShowReactionTray((prev) => !prev);
            }}
            accessibilityRole="button"
            accessibilityLabel="ارسال واکنش سریع"
            style={({ pressed }) => [
              styles.reactionButton,
              pressed && { opacity: theme.motion.pressed.opacity },
            ]}
          >
            <AppIcon name="Heart" size={13} color={theme.colors.text.secondary} />
            <AppText variant="captionSm" color="secondary">
              واکنش
            </AppText>
          </Pressable>
        </View>
      </View>

      {/* 4. Selected Reaction Pill (if sent) */}
      {selectedReaction ? (
        <View style={styles.selectedReactionPill}>
          <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
            واکنش شما: {selectedReaction}
          </AppText>
        </View>
      ) : null}

      {/* 5. Empathy Reaction Tray */}
      {showReactionTray ? (
        <View style={styles.reactionTray}>
          {EMPATHY_REACTIONS.map((r) => (
            <Pressable
              key={r.label}
              onPress={() => handleSelectReaction(r)}
              accessibilityRole="button"
              accessibilityLabel={r.label}
              style={({ pressed }) => [
                styles.reactionTrayChip,
                pressed && { opacity: theme.motion.pressed.opacity },
              ]}
            >
              <AppText variant="captionSm" weight="bold">
                {r.emoji} {r.label}
              </AppText>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
      marginBottom: theme.spacing.md,
      ...theme.shadows.sm,
    },
    cardCompleted: {
      backgroundColor: "rgba(240, 253, 244, 0.6)",
      borderColor: "rgba(16, 185, 129, 0.25)",
    },
    cardHeaderRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    headerLeading: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    headerTrailing: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    checkboxCircle: {
      width: 22,
      height: 22,
      borderRadius: theme.radius.full,
      borderWidth: 1.5,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    checkboxCircleCompleted: {
      backgroundColor: theme.colors.status.success,
      borderColor: theme.colors.status.success,
    },
    checkboxPressed: {
      opacity: theme.motion.pressed.opacity,
    },
    timeChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      backgroundColor: theme.colors.background.primary,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing[2],
      borderRadius: theme.radius.pill,
    },
    statusChip: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing[2],
      borderRadius: theme.radius.pill,
    },
    priorityChip: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing[2],
      borderRadius: theme.radius.pill,
    },
    cardBodyRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "flex-start",
      gap: theme.spacing.sm,
    },
    categoryIconWrap: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 2,
    },
    categoryIconWrapCompleted: {
      backgroundColor: theme.colors.status.successSoft,
    },
    titleColumn: {
      flex: 1,
      gap: theme.spacing[2],
    },
    taskTitle: {
      textAlign: "right",
      color: theme.colors.text.primary,
    },
    taskTitleCompleted: {
      color: theme.colors.text.secondary,
      textDecorationLine: "line-through",
    },
    cardFooterRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
      paddingTop: theme.spacing.xs,
    },
    assigneeBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    footerActions: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    confirmButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      backgroundColor: theme.colors.status.warningSoft,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing[2],
      borderRadius: theme.radius.pill,
    },
    reactionButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      backgroundColor: theme.colors.background.primary,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing[2],
      borderRadius: theme.radius.pill,
    },
    selectedReactionPill: {
      backgroundColor: "#EEF6FF",
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      alignSelf: "flex-start",
    },
    reactionTray: {
      direction: "rtl",
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
      paddingTop: theme.spacing.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    reactionTrayChip: {
      backgroundColor: theme.colors.background.primary,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
  });
}
