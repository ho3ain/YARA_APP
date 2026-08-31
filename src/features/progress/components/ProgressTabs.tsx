import React, { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import type { ProgressTab } from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { PROGRESS_TAB_ICONS, PROGRESS_TAB_LABELS_FA, PROGRESS_TAB_ORDER } from "./progressTabLabels";

type Props = {
  active: ProgressTab;
  /** Tabs the current person may be read; others render disabled with a reason. */
  permitted: ProgressTab[];
  counts?: Partial<Record<ProgressTab, number>>;
  onChange: (tab: ProgressTab) => void;
};

/**
 * The four fixed Progress tabs.
 *
 * A tab the actor may not read is still shown (the product spec is exactly four
 * tabs) but disabled, with the lock communicated through accessibility state —
 * never silently hidden, because "missing data" and "no permission" are
 * different answers for a patient.
 */
export function ProgressTabs({ active, permitted, counts, onChange }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={styles.container} accessibilityRole="tablist">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scroller}
      >
        {PROGRESS_TAB_ORDER.map((tab) => {
          const enabled = permitted.includes(tab);
          const selected = active === tab;
          const count = counts?.[tab];
          return (
            <Pressable
              key={tab}
              onPress={() => enabled && onChange(tab)}
              accessibilityRole="tab"
              accessibilityLabel={PROGRESS_TAB_LABELS_FA[tab]}
              accessibilityState={{ selected, disabled: !enabled }}
              style={({ pressed }) => [
                styles.tab,
                selected && styles.tabSelected,
                pressed && enabled && styles.tabPressed,
                !enabled && styles.tabDisabled,
              ]}
            >
              <AppIcon
                name={PROGRESS_TAB_ICONS[tab]}
                size={theme.icons.sm}
                color={
                  !enabled
                    ? theme.colors.text.disabled
                    : selected
                      ? theme.colors.action.primary
                      : theme.colors.text.secondary
                }
              />
              <AppText
                variant="labelMd"
                color={selected ? "primary" : "secondary"}
                style={styles.label}
              >
                {PROGRESS_TAB_LABELS_FA[tab]}
              </AppText>
              {enabled && typeof count === "number" && count > 0 ? (
                <View style={styles.count}>
                  <AppText variant="captionSm">{toFa(count)}</AppText>
                </View>
              ) : null}
              {!enabled ? (
                <AppIcon name="Lock" size={12} color={theme.colors.text.disabled} />
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function toFa(value: number): string {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.primary,
    },
    scroller: {
      paddingHorizontal: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    tab: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      minHeight: 44,
      borderBottomWidth: 2,
      borderBottomColor: "transparent",
    },
    tabSelected: { borderBottomColor: theme.colors.action.primary },
    tabPressed: { opacity: theme.motion.pressed.opacity },
    tabDisabled: { opacity: 0.45 },
    label: { textAlign: "center" },
    count: {
      minWidth: 20,
      paddingHorizontal: 5,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
    },
  });
}
