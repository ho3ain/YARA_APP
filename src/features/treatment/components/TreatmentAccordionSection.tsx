import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Collapse } from "@/src/components/motion/Collapse";
import { RotatingChevron } from "@/src/components/motion/RotatingChevron";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import {
  medicationAppearanceColor,
  medicationAppearanceFallbackInk,
  medicationAppearanceFill,
  medicationAppearanceInk,
} from "../utils/medicationAppearance";
import { MedicationAppearanceGlyph } from "./MedicationAppearanceGlyph";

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
 * Deliberately unornamented: a small right-aligned title, and a chevron on the
 * left that rotates into place. No container, no border, no leading icon badge
 * — the four sections read as statements rather than four cards, which is what
 * keeps the screen quiet once each of them can hold a list of its own.
 *
 * The body opens through `Collapse` (measured height + fade), so a long Persian
 * label or a large type setting can never be clipped by a guessed height.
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
          <AppText variant="labelLg" weight="semibold" color="primary">
            {title}
          </AppText>
          {count && count > 0 ? (
            <AppText variant="captionSm" color="tertiary">
              {`${count} مورد`}
            </AppText>
          ) : null}
        </View>

        <RotatingChevron
          expanded={expanded}
          size={theme.icons.sm}
          color={theme.colors.text.tertiary}
        />
      </Pressable>

      <Collapse expanded={expanded}>
        <View style={styles.content}>{children}</View>
      </Collapse>
    </View>
  );
}

/**
 * The "nothing here yet" affordance: a dashed outline that is itself the add
 * action.
 *
 * One line of copy and the section's own glyph — the glyph takes the place the
 * plus used to have, so the box says *what* is missing instead of repeating an
 * add symbol the floating button already owns. The whole box is the touch
 * target, so there is no small trailing button to miss.
 */
export function TreatmentEmptyInvite({
  title,
  icon,
  onPress,
  accessibilityLabel,
  testID,
}: {
  title: string;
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
      <AppIcon
        name={icon}
        size={theme.icons.lg}
        color={theme.colors.action.primary}
      />
      <AppText
        variant="labelLg"
        weight="medium"
        color="primary"
        align="right"
        style={styles.emptyText}
      >
        {title}
      </AppText>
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
  appearanceIcon?: string | null;
  appearanceColor?: string | null;
  dosageForm?: string | null;
  onPress: () => void;
  onPressReminder: () => void;
  testID?: string;
};

/**
 * A recorded medication, in the three lines the hub promises:
 *   ۱) name، ۲) schedule، ۳) remaining stock — with the reminder shortcut
 *   sitting on the right of the stock line.
 *
 * Missing data is never filled with a placeholder: an unscheduled
 * medication says «بدون برنامهٔ مصرف», and when no server inventory is
 * known the stock line is simply not shown (FEAT-002 R-07 — «موجودی
 * نامشخص» must never appear).
 */
export function MedicationSummaryCard({
  name,
  scheduleLabel,
  remainingLabel,
  lowStock = false,
  appearanceIcon,
  appearanceColor,
  dosageForm,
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
      accessibilityLabel={`${name}، ${scheduleLabel ?? "بدون برنامهٔ مصرف"}${
        remainingLabel ? `، ${remainingLabel}` : ""
      }`}
      testID={testID}
      style={({ pressed }) => [
        styles.medicationCard,
        {
          borderColor: pressed
            ? theme.colors.action.primary
            : theme.colors.border.secondary,
          backgroundColor: pressed
            ? theme.colors.action.primaryFaint
            : theme.colors.background.surface,
          transform: [
            {
              scale: pressed ? 0.985 : 1,
            },
          ],
        },
      ]}
    >
      <View style={styles.medicationTopRow}>
        <AppText
          variant="labelLg"
          weight="bold"
          color="primary"
          align="right"
          numberOfLines={1}
          style={styles.medicationName}
        >
          {name}
        </AppText>
        <View
          style={[
            styles.medicationGlyph,
            {
              backgroundColor: appearanceColor
                ? medicationAppearanceColor(theme, appearanceColor)
                : theme.colors.action.primaryFaint,
            },
          ]}
        >
          <MedicationAppearanceGlyph
            icon={appearanceIcon}
            dosageForm={dosageForm}
            size={28}
            color={
              appearanceColor
                ? medicationAppearanceInk(theme, appearanceColor)
                : theme.colors.action.primary
            }
            fill={
              appearanceColor
                ? medicationAppearanceFill(theme, appearanceColor)
                : undefined
            }
            fallbackColor={
              appearanceColor
                ? medicationAppearanceFallbackInk(theme, appearanceColor)
                : theme.colors.action.primary
            }
          />
        </View>
      </View>

      <AppText variant="bodySm" color="secondary" align="right">
        {scheduleLabel ?? "بدون برنامهٔ مصرف"}
      </AppText>

      <View style={styles.medicationBottomRow}>
        <Pressable
          onPress={onPressReminder}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={`یادآور ${name}`}
          style={({ pressed }) => [
            styles.reminderButton,
            {
              borderColor: pressed
                ? theme.colors.action.primary
                : theme.colors.border.secondary,
              opacity: pressed ? theme.motion.pressed.opacity : 1,
            },
          ]}
        >
          <AppIcon
            name="AlarmClock"
            size={theme.icons.md}
            color={theme.colors.action.primary}
          />
        </Pressable>

        {remainingLabel ? (
          <AppText
            variant="bodySm"
            color={lowStock ? "warning" : "tertiary"}
            align="left"
          >
            {remainingLabel}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

type TreatmentItemSummaryCardProps = {
  title: string;
  scheduleLabel: string | null;
  detailLabel?: string | null;
  iconName: React.ComponentProps<typeof AppIcon>["name"];
  onPress?: () => void;
  onPressReminder?: () => void;
  testID?: string;
};

/**
 * Universal summary card for measurements, activities, and mood/symptom plans.
 * Styled with the exact same visual language, padding, typography and iconography as MedicationSummaryCard.
 */
export function TreatmentItemSummaryCard({
  title,
  scheduleLabel,
  detailLabel,
  iconName,
  onPress,
  onPressReminder,
  testID,
}: TreatmentItemSummaryCardProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}، ${scheduleLabel ?? "بدون زمان‌بندی"}${
        detailLabel ? `، ${detailLabel}` : ""
      }`}
      testID={testID}
      style={({ pressed }) => [
        styles.medicationCard,
        {
          borderColor: pressed
            ? theme.colors.action.primary
            : theme.colors.border.secondary,
          backgroundColor: pressed
            ? theme.colors.action.primaryFaint
            : theme.colors.background.surface,
          transform: [
            {
              scale: pressed ? 0.985 : 1,
            },
          ],
        },
      ]}
    >
      <View style={styles.medicationTopRow}>
        <AppText
          variant="labelLg"
          weight="bold"
          color="primary"
          align="right"
          numberOfLines={1}
          style={styles.medicationName}
        >
          {title}
        </AppText>
        <View
          style={[
            styles.medicationGlyph,
            {
              backgroundColor: theme.colors.action.primaryFaint,
            },
          ]}
        >
          <AppIcon
            name={iconName}
            size={28}
            color={theme.colors.action.primary}
          />
        </View>
      </View>

      <AppText variant="bodySm" color="secondary" align="right">
        {scheduleLabel ?? "بدون زمان‌بندی"}
      </AppText>

      <View style={styles.medicationBottomRow}>
        {onPressReminder ? (
          <Pressable
            onPress={onPressReminder}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={`یادآور ${title}`}
            style={({ pressed }) => [
              styles.reminderButton,
              {
                borderColor: pressed
                  ? theme.colors.action.primary
                  : theme.colors.border.secondary,
                opacity: pressed ? theme.motion.pressed.opacity : 1,
              },
            ]}
          >
            <AppIcon
              name="AlarmClock"
              size={theme.icons.md}
              color={theme.colors.action.primary}
            />
          </Pressable>
        ) : (
          <View />
        )}

        {detailLabel ? (
          <AppText variant="bodySm" color="tertiary" align="left">
            {detailLabel}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: {
      // Breathing room between two sections: the header rows already carry
      // their own padding, so this is the extra gap that keeps four collapsed
      // titles from reading as one paragraph.
      marginBottom: theme.spacing.md,
    },
    header: {
      minHeight: theme.spacing["5xl"],
      flexDirection: "row-reverse",
      alignItems: "center",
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
    content: {
      paddingTop: theme.spacing.xs,
      paddingBottom: theme.spacing.sm,
      gap: theme.spacing.sm,
    },
    emptyInvite: {
      minHeight: theme.spacing["5xl"],
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      borderWidth: theme.borders.thin,
      borderStyle: "dashed",
      borderRadius: theme.radius.lg,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
    },
    emptyText: {
      flex: 1,
    },
    medicationCard: {
      borderWidth: theme.borders.thin,
      borderRadius: theme.radius.lg,
      paddingHorizontal: theme.spacing.xl,
      paddingVertical: theme.spacing.lg,
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.sm,
    },
    medicationTopRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },
    medicationGlyph: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.pill,
      alignItems: "center",
      justifyContent: "center",
    },
    medicationName: {
      flex: 1,
      textAlign: "right",
      fontSize: 16,
      lineHeight: 24,
    },
    medicationBottomRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: theme.spacing.sm,
    },
    reminderButton: {
      width: theme.accessibility.touchTarget,
      height: theme.accessibility.touchTarget,
      borderRadius: theme.radius.pill,
      borderWidth: theme.borders.thin,
      alignItems: "center",
      justifyContent: "center",
    },
  });
