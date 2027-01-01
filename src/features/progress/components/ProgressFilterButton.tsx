import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import type { ProgressTab } from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  PROGRESS_FILTER_ICONS,
  PROGRESS_FILTER_LABELS_FA,
  PROGRESS_TAB_ORDER,
} from "./progressTabLabels";

export type ProgressFilter = "all" | ProgressTab;

export const FILTER_ORDER: ProgressFilter[] = ["all", ...PROGRESS_TAB_ORDER];

type Props = {
  /** Currently selected categories. `["all"]` means every permitted category. */
  selected: ProgressFilter[];
  /** Filters the current person may read; others stay disabled. */
  permitted: ProgressTab[];
  onToggle: (filter: ProgressFilter) => void;
};

/**
 * The category filter options, rendered inside the customize page
 * («شخصی‌سازی نمایش») so filtering and display customization live on one
 * screen behind one entry button (owner feedback). Rows are borderless and
 * carry no count badges; categories the person may not read stay visible
 * but disabled.
 */
export function ProgressFilterOptions({ selected, permitted, onToggle }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={styles.list}>
      {FILTER_ORDER.map((filter) => {
        const enabled = filter === "all" || permitted.includes(filter);
        const isSelected = selected.includes(filter);
        return (
          <Pressable
            key={filter}
            disabled={!enabled}
            accessibilityRole="menuitem"
            accessibilityState={{ selected: isSelected, disabled: !enabled }}
            accessibilityLabel={PROGRESS_FILTER_LABELS_FA[filter]}
            testID={`progress-filter-option-${filter}`}
            onPress={() => {
              if (!enabled) return;
              onToggle(filter);
            }}
            style={({ pressed }) => [
              styles.option,
              !enabled && styles.optionDisabled,
              pressed && enabled && styles.pressed,
            ]}
          >
            <View style={styles.optionLeading}>
              <AppIcon
                name={PROGRESS_FILTER_ICONS[filter]}
                size={theme.icons.sm}
                color={
                  enabled
                    ? isSelected
                      ? theme.colors.action.primary
                      : theme.colors.text.secondary
                    : theme.colors.text.disabled
                }
              />
              <AppText
                variant="bodyMd"
                weight={isSelected ? "bold" : "medium"}
                style={[
                  styles.optionLabel,
                  !enabled && { opacity: 0.5 },
                  isSelected && { color: theme.colors.action.primary },
                ]}
              >
                {PROGRESS_FILTER_LABELS_FA[filter]}
              </AppText>
            </View>

            {!enabled ? (
              <AppIcon name="Lock" size={14} color={theme.colors.text.disabled} />
            ) : isSelected ? (
              <AppIcon name="Check" size={18} color={theme.colors.action.primary} />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    pressed: { opacity: theme.motion.pressed.opacity },
    list: { gap: theme.spacing.xs },
    option: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.xs,
      borderRadius: theme.radius.md,
    },
    optionDisabled: { opacity: 0.45 },
    optionLeading: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      flex: 1,
    },
    optionLabel: { textAlign: "right" },
  });
}
