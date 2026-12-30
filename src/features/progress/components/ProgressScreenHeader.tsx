import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Header } from "@/src/components/layout/Header";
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
 * Progress Header matching Yara Design System:
 * - Uses standard Header component for title & back button + share action
 * - Profile selector row styled with Yara UI Kit tokens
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
    <View style={styles.wrapper}>
      {/* Standard Yara Header */}
      <Header
        title="گزارش پیشرفت و سلامت"
        titleVariant="headingMd"
        showBack={Boolean(onBack)}
        onBackPress={onBack}
        trailing={
          <Pressable
            onPress={onExport}
            accessibilityRole="button"
            accessibilityLabel="اشتراک‌گذاری و خروجی گزارش"
            hitSlop={8}
            style={({ pressed }) => [styles.shareBtn, pressed && styles.pressed]}
          >
            <AppIcon
              name="Share2"
              size={theme.icons.sm}
              color={theme.colors.action.primary}
            />
            <AppText variant="labelMd" weight="bold" color="primary" style={styles.shareText}>
              اشتراک‌گذاری
            </AppText>
          </Pressable>
        }
      />

      {/* Select Profile Bar */}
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
    wrapper: {
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    shareBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.action.primarySoft,
    },
    shareText: {
      color: theme.colors.action.primary,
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
