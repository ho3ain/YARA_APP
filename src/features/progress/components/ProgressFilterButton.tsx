import React, { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Sheet } from "@/src/components/ui/Sheet";
import type { ProgressTab } from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toPersianDigits } from "@/src/utils/digits";
import {
  PROGRESS_FILTER_ICONS,
  PROGRESS_FILTER_LABELS_FA,
  PROGRESS_TAB_ORDER,
} from "./progressTabLabels";

export type ProgressFilter = "all" | ProgressTab;

const FILTER_ORDER: ProgressFilter[] = ["all", ...PROGRESS_TAB_ORDER];

type Props = {
  active: ProgressFilter;
  /** Filters the current person may read; others show a lock and stay disabled. */
  permitted: ProgressTab[];
  counts?: Partial<Record<ProgressFilter, number>>;
  onSelect: (filter: ProgressFilter) => void;
};

/**
 * Single report filter control replacing the old four-tab strip.
 *
 * One button opens a sheet with friendly, unambiguous labels and the real
 * count of recorded items per category. Non-permitted categories remain
 * visible but disabled, so "no permission" never looks like "no records".
 */
export function ProgressFilterButton({
  active,
  permitted,
  counts,
  onSelect,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [open, setOpen] = React.useState(false);

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`فیلتر گزارش: ${PROGRESS_FILTER_LABELS_FA[active]}`}
        accessibilityState={{ expanded: open }}
        testID="progress-filter-button"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.button,
          { borderColor: theme.colors.border.secondary },
          pressed && styles.buttonPressed,
        ]}
      >
        <View style={styles.buttonLeading}>
          <AppIcon name="Filter" size={theme.icons.sm} color={theme.colors.action.primary} />
          <AppText variant="labelMd" weight="bold">
            {PROGRESS_FILTER_LABELS_FA[active]}
          </AppText>
        </View>
        <AppIcon name="ChevronDown" size={theme.icons.sm} color={theme.colors.text.secondary} />
      </Pressable>

      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title="فیلتر گزارش"
        description="دسته‌ای از ثبت‌ها را برای نمایش انتخاب کنید."
      >
        <ScrollView style={styles.sheetList} showsVerticalScrollIndicator={false}>
          {FILTER_ORDER.map((filter) => {
            const enabled = filter === "all" || permitted.includes(filter);
            const selected = active === filter;
            const count = counts?.[filter];
            return (
              <Pressable
                key={filter}
                disabled={!enabled}
                accessibilityRole="menuitem"
                accessibilityState={{ selected, disabled: !enabled }}
                accessibilityLabel={PROGRESS_FILTER_LABELS_FA[filter]}
                testID={`progress-filter-option-${filter}`}
                onPress={() => {
                  if (!enabled) return;
                  onSelect(filter);
                  setOpen(false);
                }}
                style={({ pressed }) => [
                  styles.option,
                  { borderColor: theme.colors.border.secondary },
                  selected && styles.optionSelected,
                  !enabled && styles.optionDisabled,
                  pressed && enabled && styles.buttonPressed,
                ]}
              >
                <View style={styles.optionLeading}>
                  <View
                    style={[
                      styles.optionIcon,
                      {
                        backgroundColor: selected
                          ? theme.colors.action.primarySoft
                          : theme.colors.background.secondary,
                      },
                    ]}
                  >
                    <AppIcon
                      name={PROGRESS_FILTER_ICONS[filter]}
                      size={theme.icons.sm}
                      color={
                        enabled
                          ? selected
                            ? theme.colors.action.primary
                            : theme.colors.text.secondary
                          : theme.colors.text.disabled
                      }
                    />
                  </View>
                  <AppText
                    variant="bodyMd"
                    weight={selected ? "bold" : "medium"}
                    style={!enabled && { opacity: 0.5 }}
                  >
                    {PROGRESS_FILTER_LABELS_FA[filter]}
                  </AppText>
                </View>

                <View style={styles.optionTrailing}>
                  {enabled && typeof count === "number" ? (
                    <AppText variant="captionSm" color="tertiary">
                      {toPersianDigits(count)}
                    </AppText>
                  ) : null}
                  {!enabled ? (
                    <AppIcon name="Lock" size={14} color={theme.colors.text.disabled} />
                  ) : selected ? (
                    <AppIcon
                      name="Check"
                      size={16}
                      color={theme.colors.action.primary}
                    />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </Sheet>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
    },
    button: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 46,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      backgroundColor: theme.colors.background.surface,
    },
    buttonLeading: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    buttonPressed: { opacity: theme.motion.pressed.opacity },
    sheetList: { gap: theme.spacing.sm, maxHeight: 420 },
    option: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
    },
    optionSelected: { borderColor: theme.colors.action.primary },
    optionDisabled: { opacity: 0.45 },
    optionLeading: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      flex: 1,
    },
    optionIcon: {
      width: 34,
      height: 34,
      borderRadius: theme.radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    optionTrailing: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
  });
}
