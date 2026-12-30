import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import type { ProgressPerson } from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

type RangeInfo = {
  range: string;
  from_day_key: string;
  to_day_key: string;
  days: number;
  timezone: string;
  month_key?: string;
};

type Props = {
  person: ProgressPerson | null;
  range?: RangeInfo;
  onOpenPersons: () => void;
  onExport: () => void;
  onViewOnline: () => void;
  onBack?: () => void;
};

/**
 * Standard Yara Screen Header matching MedicationSelectionHeader / Recipient Selection:
 * - Physical Left: Back button (ChevronLeft)
 * - Center: Title "گزارش پیشرفت و سلامت"
 * - Physical Right: Icon-only Share button (Share2, no text, no background pill)
 * - Profile Bar below: Person selector
 */
export function ProgressScreenHeader({
  person,
  onOpenPersons,
  onExport,
  onBack,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const personDisplayName = useMemo(() => {
    if (!person) return "حسین (من)";
    if (person.is_self) {
      return `${person.display_name} (من)`;
    }
    return person.display_name;
  }, [person]);

  return (
    <View style={styles.container}>
      {/* Top Header Row matching MedicationSelectionHeader */}
      <View style={styles.headerRow}>
        {/* Left Side: Back Chevron */}
        {onBack ? (
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="بازگشت"
            hitSlop={12}
            style={({ pressed }) => [styles.sideSlot, pressed && styles.pressed]}
          >
            <AppIcon
              name="ChevronLeft"
              size={theme.icons.md}
              color={theme.colors.text.primary}
            />
          </Pressable>
        ) : (
          <View style={styles.sideSlot} />
        )}

        {/* Center Title */}
        <AppText
          variant="headingSm"
          weight="bold"
          align="center"
          accessibilityRole="header"
          style={styles.title}
        >
          گزارش پیشرفت و سلامت
        </AppText>

        {/* Right Side: Clean Icon-only Share Button */}
        <Pressable
          onPress={onExport}
          accessibilityRole="button"
          accessibilityLabel="اشتراک‌گذاری گزارش"
          hitSlop={12}
          style={({ pressed }) => [styles.sideSlot, pressed && styles.pressed]}
        >
          <AppIcon
            name="Share2"
            size={theme.icons.md}
            color={theme.colors.text.primary}
          />
        </Pressable>
      </View>

      {/* Select Profile Sub-Bar */}
      <View style={styles.profileBar}>
        <View style={styles.profileLabelGroup}>
          <AppIcon
            name="User"
            size={theme.icons.xs}
            color={theme.colors.text.tertiary}
          />
          <AppText variant="labelMd" color="secondary">
            انتخاب پرونده سلامت:
          </AppText>
        </View>

        <Pressable
          onPress={onOpenPersons}
          accessibilityRole="button"
          accessibilityLabel={`انتخاب پرونده سلامت: ${personDisplayName}`}
          style={({ pressed }) => [styles.profileSelector, pressed && styles.pressed]}
        >
          <AppText variant="labelMd" weight="bold" style={styles.profileValue}>
            {personDisplayName}
          </AppText>
          <AppIcon
            name="ChevronDown"
            size={14}
            color={theme.colors.action.primary}
          />
        </Pressable>
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    headerRow: {
      direction: "ltr",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.md,
      minHeight: theme.layout.header.height,
    },
    sideSlot: {
      width: theme.accessibility.touchTarget,
      minHeight: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      flex: 1,
      color: theme.colors.text.primary,
    },
    profileBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    profileLabelGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    profileSelector: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      paddingVertical: 4,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    profileValue: {
      color: theme.colors.action.primary,
    },
    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
  });
}
