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
 * Progress Header matching Screenshot 1 & Yara Design System:
 * - Top Row: Title "Progress" + "Share" action on right
 * - Profile Row: "Select profile" on left + "Hossein (me) ▼" on right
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
      {/* Top Title & Share Action Row */}
      <View style={styles.topRow}>
        <View style={styles.leftTitleGroup}>
          {onBack ? (
            <Pressable
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="بازگشت"
              hitSlop={10}
              style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
            >
              <AppIcon name="ArrowLeft" size={theme.icons.md} color={theme.colors.text.primary} />
            </Pressable>
          ) : null}
          <AppText variant="headingLg" weight="bold" style={styles.title}>
            Progress
          </AppText>
        </View>

        <Pressable
          onPress={onExport}
          accessibilityRole="button"
          accessibilityLabel="اشتراک‌گذاری و خروجی گزارش"
          hitSlop={10}
          style={({ pressed }) => [styles.shareBtn, pressed && styles.pressed]}
        >
          <AppText variant="labelLg" weight="bold" style={styles.shareText}>
            Share
          </AppText>
        </Pressable>
      </View>

      {/* Select Profile Bar */}
      <View style={styles.profileBar}>
        <AppText variant="labelMd" color="secondary" style={styles.profileLabel}>
          Select profile
        </AppText>

        <Pressable
          onPress={onOpenPersons}
          accessibilityRole="button"
          accessibilityLabel={`انتخاب پروفایل: ${personDisplayName}`}
          style={({ pressed }) => [styles.profileSelector, pressed && styles.pressed]}
        >
          <AppText variant="labelMd" weight="bold" style={styles.profileValue}>
            {personDisplayName}
          </AppText>
          <AppIcon name="ChevronDown" size={16} color="#7A4B2A" />
        </Pressable>
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      paddingTop: theme.spacing.lg,
      paddingHorizontal: theme.spacing.lg,
      backgroundColor: theme.colors.background.primary,
      gap: theme.spacing.md,
    },
    topRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    leftTitleGroup: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    backBtn: {
      padding: theme.spacing.xxs,
    },
    title: {
      color: theme.colors.text.primary,
    },
    shareBtn: {
      paddingVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
    },
    shareText: {
      color: theme.colors.text.primary,
    },
    profileBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: theme.spacing.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    profileLabel: {
      color: theme.colors.text.secondary,
    },
    profileSelector: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    profileValue: {
      color: "#7A4B2A", // Brown/Caramel Accent matching Screenshot 1
    },
    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
  });
}
