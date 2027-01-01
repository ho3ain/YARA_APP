import React, { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Sheet } from "@/src/components/ui/Sheet";
import type { ProgressTab } from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  PROGRESS_FILTER_ICONS,
  PROGRESS_FILTER_LABELS_FA,
  PROGRESS_TAB_ORDER,
} from "./progressTabLabels";

export type ProgressFilter = "all" | ProgressTab;

const FILTER_ORDER: ProgressFilter[] = ["all", ...PROGRESS_TAB_ORDER];

type Props = {
  /** Currently selected categories. `["all"]` means every permitted category. */
  selected: ProgressFilter[];
  /** Filters the current person may read; others stay disabled. */
  permitted: ProgressTab[];
  onToggle: (filter: ProgressFilter) => void;
};

/**
 * Inline filter pill sitting in the toolbar next to the mode switch,
 * opening a multi-select filter sheet. The sheet has a centered title, no
 * close (X) button and no subtitle; rows are borderless and carry no count
 * badges. The pill is tinted while a subset of categories is selected.
 */
export function ProgressFilterButton({
  selected,
  permitted,
  onToggle,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [open, setOpen] = React.useState(false);
  const subsetSelected = !selected.includes("all") && selected.length > 0;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="فیلتر گزارش"
        accessibilityState={{ expanded: open }}
        testID="progress-filter-button"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.pill,
          {
            borderColor: subsetSelected
              ? theme.colors.action.primary
              : theme.colors.border.secondary,
            backgroundColor: subsetSelected
              ? theme.colors.action.primarySoft
              : theme.colors.background.surface,
          },
          pressed && styles.pressed,
        ]}
      >
        <AppIcon
          name="Filter"
          size={theme.icons.sm}
          color={theme.colors.action.primary}
        />
        <AppText
          variant="labelMd"
          weight="bold"
          style={{ color: theme.colors.action.primary }}
        >
          فیلتر
        </AppText>
      </Pressable>

      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title="فیلتر گزارش"
        titleAlign="center"
        showCloseButton={false}
      >
        <ScrollView style={styles.sheetList} showsVerticalScrollIndicator={false}>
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
        </ScrollView>
      </Sheet>
    </>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    pill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      height: theme.accessibility.touchTarget,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
    },
    pressed: { opacity: theme.motion.pressed.opacity },
    sheetList: { gap: theme.spacing.xs, maxHeight: 420 },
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
