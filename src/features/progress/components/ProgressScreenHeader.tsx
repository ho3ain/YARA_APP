import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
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
  /** Display name override for a device-local person (FEAT-002 R-03). */
  personDisplayName?: string;
  range?: RangeInfo;
  onOpenPersons: () => void;
  onExport: () => void;
  onViewOnline: () => void;
  onBack?: () => void;
};

/**
 * Standard Yara Screen Header with Transparent Background:
 * - Directly uses MedicationSelectionHeader for exact 1:1 visual match with Yara screens
 * - Clean icon-only share action on the right (no text, no pill background, no 3-dots)
 * - Seamless transparent styling
 */
export function ProgressScreenHeader({
  person,
  personDisplayName: personDisplayNameOverride,
  onOpenPersons,
  onExport,
  onBack,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const personDisplayName = useMemo(() => {
    if (personDisplayNameOverride) return personDisplayNameOverride;
    if (!person) return "پروندهٔ سلامت";
    if (person.is_self) {
      return `${person.display_name} (من)`;
    }
    return person.display_name;
  }, [person, personDisplayNameOverride]);

  return (
    <View style={styles.container}>
      {/* 1:1 Yara Selection Header Component */}
      <MedicationSelectionHeader
        title="© YARA · گزارش درمان"
        showBack={Boolean(onBack)}
        onBack={onBack ?? (() => {})}
        rightAction={
          <Pressable
            onPress={onExport}
            accessibilityRole="button"
            accessibilityLabel="اشتراک‌گذاری گزارش"
            hitSlop={12}
            style={({ pressed }) => [styles.shareBtn, pressed && styles.pressed]}
          >
            <AppIcon
              name="Share2"
              size={theme.icons.md}
              color={theme.colors.text.primary}
            />
          </Pressable>
        }
      />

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
      backgroundColor: "transparent",
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    shareBtn: {
      width: theme.accessibility.touchTarget,
      minHeight: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
    },
    profileBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      backgroundColor: "transparent",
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
      // FEAT-002 R-03: the health recipient row is transparent — no white
      // pill surface and no border box around the selected person.
      backgroundColor: "transparent",
    },
    profileValue: {
      color: theme.colors.action.primary,
    },
    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
  });
}
