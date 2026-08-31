import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import type { ProgressViewMode } from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

type Props = {
  mode: ProgressViewMode;
  onChange: (mode: ProgressViewMode) => void;
  /** Shown while the saved layout is being written (disabled, not dead). */
  saving?: boolean;
};

const OPTIONS: Array<{ value: ProgressViewMode; label: string; icon: IconName }> = [
  { value: "list", label: "فهرست", icon: "List" },
  { value: "charts", label: "نمودارها", icon: "ChartColumn" },
];

/**
 * Per-tab List / Charts switch.
 *
 * The choice is the backend's `view_mode` (persisted per user+subject), so it is
 * reported upward rather than kept in local state; `saving` disables the
 * control without making it look unavailable.
 */
export function ProgressModeSwitch({ mode, onChange, saving }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={styles.container} pointerEvents="box-none">
      <View style={styles.segment} accessibilityRole="radiogroup">
        {OPTIONS.map((option) => {
          const selected = option.value === mode;
          return (
            <Pressable
              key={option.value}
              onPress={() => !saving && onChange(option.value)}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected, disabled: Boolean(saving) }}
              style={({ pressed }) => [
                styles.segmentItem,
                selected && styles.segmentItemSelected,
                pressed && styles.segmentItemPressed,
              ]}
            >
              <AppIcon
                name={option.icon}
                size={theme.icons.sm}
                color={selected ? theme.colors.action.primary : theme.colors.text.secondary}
              />
              <AppText
                variant="labelMd"
                color={selected ? "primary" : "secondary"}
                style={styles.segmentLabel}
              >
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      alignItems: "center",
      marginVertical: theme.spacing.sm,
    },
    segment: {
      flexDirection: "row",
      alignSelf: "center",
      padding: 3,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
      ...theme.shadows.sm,
    },
    segmentItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm + 2,
      borderRadius: theme.radius.pill,
      minHeight: 36,
    },
    segmentItemSelected: {
      backgroundColor: theme.colors.action.primarySoft,
    },
    segmentItemPressed: { opacity: theme.motion.pressed.opacity },
    segmentLabel: { textAlign: "center" },
  });
}
