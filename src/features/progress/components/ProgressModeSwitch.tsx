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
};

const TABS: { value: ProgressViewMode; label: string }[] = [
  { value: "charts", label: "CHARTS" },
  { value: "list", label: "LIST" },
];

/**
 * Top Segmented Tab Header: CHARTS | LIST matching Screenshot 1
 */
export function ProgressModeSwitch({ mode, onChange, saving }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={styles.container} accessibilityRole="tablist">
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
    container: {
      backgroundColor: theme.colors.background.primary,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    tabsRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-around",
    },
    tabItem: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing.md,
      borderBottomWidth: 2,
      borderBottomColor: "transparent",
    },
    tabItemSelected: {
      borderBottomColor: "#4A3B32", // Dark Espresso bottom indicator matching Screenshot 1
    },
    tabLabel: {
      color: theme.colors.text.tertiary,
      letterSpacing: 1,
    },
    tabLabelSelected: {
      color: theme.colors.text.primary,
    },
  });
}
