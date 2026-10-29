import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  title: string;
  /** Number of recorded items, shown as a quiet hint next to the title. */
  count?: number;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  testID?: string;
};

/**
 * One section of the treatment hub, as a borderless disclosure.
 *
 * Deliberately unornamented: a small right-aligned title, and the chevron
 * resting at the bottom-left of the row (the direction the content opens
 * toward). No container, no border, no icon badge — the four sections read as
 * a list of statements rather than four cards, which is what keeps the screen
 * quiet once each of them can hold a list of its own.
 */
export function TreatmentAccordionSection({
  title,
  count,
  expanded,
  onToggle,
  children,
  testID,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container} testID={testID}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={
          count && count > 0 ? `${title}، ${count} مورد` : title
        }
        accessibilityHint={expanded ? "بستن این بخش" : "باز کردن این بخش"}
        style={({ pressed }) => [
          styles.header,
          { opacity: pressed ? theme.motion.pressed.opacity : 1 },
        ]}
      >
        <View style={styles.headerText}>
          <AppText variant="labelLg" weight="medium" color="primary">
            {title}
          </AppText>
          {count && count > 0 ? (
            <AppText variant="captionSm" color="tertiary">
              {`${count} مورد`}
            </AppText>
          ) : null}
        </View>

        {/* Bottom-left by design: the chevron sits on the side the content
            expands from, not centred against the label. */}
        <View style={styles.chevron}>
          <AppIcon
            name={expanded ? "ChevronUp" : "ChevronDown"}
            size={16}
            color={theme.colors.text.tertiary}
          />
        </View>
      </Pressable>

      {expanded ? <View style={styles.content}>{children}</View> : null}
    </View>
  );
}

/**
 * The "nothing here yet" affordance: a dashed outline that is itself the add
 * action. The plus sits on the right where a Persian reader starts, the
 * section glyph anchors the left, and the whole box is one large target
 * instead of a tiny trailing button.
 */
export function TreatmentEmptyInvite({
  title,
  caption,
  icon,
  onPress,
  accessibilityLabel,
  testID,
}: {
  title: string;
  caption?: string;
  icon: React.ComponentProps<typeof AppIcon>["name"];
  onPress: () => void;
  accessibilityLabel: string;
  testID?: string;
}) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={({ pressed }) => [
        styles.emptyInvite,
        {
          borderColor: theme.colors.border.strong,
          opacity: pressed ? theme.motion.pressed.opacity : 1,
        },
      ]}
    >
      <View
        style={[
          styles.plusRing,
          { borderColor: theme.colors.action.primary },
        ]}
      >
        <AppIcon name="Plus" size={16} color={theme.colors.action.primary} />
      </View>

      <View style={styles.emptyText}>
        <AppText variant="labelMd" color="secondary" align="right">
          {title}
        </AppText>
        {caption ? (
          <AppText variant="captionSm" color="tertiary" align="right">
            {caption}
          </AppText>
        ) : null}
      </View>

      <View
        style={[
          styles.sectionGlyph,
          { backgroundColor: theme.colors.action.primaryFaint },
        ]}
      >
        <AppIcon name={icon} size={18} color={theme.colors.action.primary} />
      </View>
    </Pressable>
  );
}

type MedicationSummaryCardProps = {
  name: string;
  /** «روزانه، ۸ صبح». Null when the server has no plan for this medication. */
  scheduleLabel: string | null;
  /** «۲۹ قرص باقی‌مانده». Null while the stock read has not resolved. */
  remainingLabel: string | null;
  lowStock?: boolean;
  onPress: () => void;
  onPressReminder: () => void;
  testID?: string;
};

/**
 * A recorded medication, in the three lines the hub promises:
 *   ۱) name, ۲) schedule, ۳) remaining stock — with the reminder shortcut
 *   sitting on the right of the stock line.
 *
 * Missing data is stated, never filled: an unscheduled medication says «بدون
 * برنامهٔ مصرف» and an unread stock says «موجودی نامشخص», so the card can be
 * read as a fact rather than an estimate.
 */
export function MedicationSummaryCard({
  name,
  scheduleLabel,
  remainingLabel,
  lowStock = false,
  onPress,
  onPressReminder,
  testID,
}: MedicationSummaryCardProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}، ${
        scheduleLabel ?? "بدون برنامهٔ مصرف"
      }، ${remainingLabel ?? "موجودی نامشخص"}`}
      testID={testID}
      style={({ pressed }) => [
        styles.medicationCard,
        {
          borderColor: theme.colors.border.secondary,
          backgroundColor: theme.colors.background.surface,
          opacity: pressed ? theme.motion.pressed.opacity : 1,
        },
      ]}
    >
      <View style={styles.medicationTopRow}>
        <View
          style={[
            styles.medicationGlyph,
            { backgroundColor: theme.colors.action.primaryFaint },
          ]}
        >
          <AppIcon name="Pill" size={16} color={theme.colors.action.primary} />
        </View>
        <AppText
          variant="bodyMd"
          weight="medium"
          color="primary"
          numberOfLines={1}
          style={styles.medicationName}
        >
          {name}
        </AppText>
      </View>

      <AppText variant="captionMd" color="secondary" align="right">
        {scheduleLabel ?? "بدون برنامهٔ مصرف"}
      </AppText>

      <View style={styles.medicationBottomRow}>
        <Pressable
          onPress={onPressReminder}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`یادآور ${name}`}
          style={({ pressed }) => [
            styles.reminderButton,
            {
              borderColor: theme.colors.border.secondary,
              opacity: pressed ? theme.motion.pressed.opacity : 1,
            },
          ]}
        >
          <AppIcon
            name="AlarmClock"
            size={16}
            color={theme.colors.action.primary}
          />
        </Pressable>

        <AppText
          variant="captionMd"
          color={lowStock ? "warning" : "tertiary"}
          align="left"
        >
          {remainingLabel ?? "موجودی نامشخص"}
        </AppText>
      </View>
    </Pressable>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: {
      marginBottom: theme.spacing.xs,
    },
    header: {
      minHeight: theme.accessibility.touchTarget,
      flexDirection: "row-reverse",
      alignItems: "flex-end",
      justifyContent: "space-between",
      paddingVertical: theme.spacing.sm,
      gap: theme.spacing.sm,
    },
    headerText: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    chevron: {
      // A hair below the label baseline — the "bottom-left" the design calls
      // for, without a second row of chrome.
      paddingBottom: theme.spacing.xxs,
    },
    content: {
      paddingBottom: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    emptyInvite: {
      minHeight: theme.accessibility.touchTarget + theme.spacing.md,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      borderWidth: 1,
      borderStyle: "dashed",
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.md,
    },
    plusRing: {
      width: theme.spacing.xxl,
      height: theme.spacing.xxl,
      borderRadius: theme.radius.full,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    emptyText: {
      flex: 1,
      alignItems: "flex-end",
      gap: theme.spacing.xxs,
    },
    sectionGlyph: {
      width: theme.spacing.xxl,
      height: theme.spacing.xxl,
      borderRadius: theme.radius.sm,
      alignItems: "center",
      justifyContent: "center",
    },
    medicationCard: {
      borderWidth: 1,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    medicationTopRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    medicationGlyph: {
      width: theme.spacing.xxl,
      height: theme.spacing.xxl,
      borderRadius: theme.radius.sm,
      alignItems: "center",
      justifyContent: "center",
    },
    medicationName: {
      flex: 1,
    },
    medicationBottomRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: theme.spacing.xxs,
    },
    reminderButton: {
      width: theme.accessibility.touchTarget,
      height: theme.accessibility.touchTarget,
      borderRadius: theme.radius.full,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
  });
