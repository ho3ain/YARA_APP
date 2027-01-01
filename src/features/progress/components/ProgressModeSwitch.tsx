import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import type { ProgressViewMode } from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

type Props = {
  mode: ProgressViewMode;
  onChange: (mode: ProgressViewMode) => void;
  saving?: boolean;
  /**
   * `false` drops the surface/border chrome when the switch is embedded in
   * a toolbar that owns the background (the owning row draws the divider).
   */
  chrome?: boolean;
};

const TABS: { value: ProgressViewMode; label: string }[] = [
  { value: "charts", label: "نمودار و روندها" },
  { value: "list", label: "فهرست ثبت‌ها" },
];

/**
 * Top Segmented Tab Header: Charts vs List matching Yara Design System & RTL
 */
export function ProgressModeSwitch({ mode, onChange, saving, chrome = true }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={chrome ? styles.container : styles.bareContainer} accessibilityRole="tablist">
      <View style={styles.tabsRow}>
        {TABS.map((tab) => {
          const selected = tab.value === mode;
          return (
            <Pressable
              key={tab.value}
              onPress={() => !saving && onChange(tab.value)}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected, disabled: Boolean(saving) }}
              style={[styles.tabItem, selected && styles.tabItemSelected]}
            >
              <AppText
                variant="labelLg"
                weight={selected ? "bold" : "medium"}
                style={[styles.tabLabel, selected && styles.tabLabelSelected]}
              >
                {tab.label}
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
    bareContainer: {
      flex: 1,
    },
    container: {
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    tabsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-around",
    },
    tabItem: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing.md,
      borderBottomWidth: 2.5,
      borderBottomColor: "transparent",
    },
    tabItemSelected: {
      borderBottomColor: theme.colors.action.primary,
    },
    tabLabel: {
      color: theme.colors.text.tertiary,
    },
    tabLabelSelected: {
      color: theme.colors.action.primary,
    },
  });
}
