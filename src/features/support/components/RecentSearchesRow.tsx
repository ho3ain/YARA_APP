/**
 * §24/A — the recent-searches row under the help SearchField.
 *
 * Shows the device-scoped recent terms as pressable chips (tap = run that
 * search again) plus a clear affordance. Renders nothing when the list is
 * empty, and nothing while a query is active — the results, not the history,
 * own the screen then.
 */
import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Chip } from "@/src/components/ui/Chip";
import { TextButton } from "@/src/components/ui/TextButton";

type RecentSearchesRowProps = {
  recent: readonly string[];
  onSelect: (term: string) => void;
  onClear: () => void;
};

export function RecentSearchesRow({ recent, onSelect, onClear }: RecentSearchesRowProps) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  if (recent.length === 0) return null;

  return (
    <View
      style={styles.wrap}
      accessibilityLabel="جستجوهای اخیر"
    >
      <View style={styles.head}>
        <AppText variant="labelMd" color="tertiary">
          جستجوهای اخیر
        </AppText>
        <TextButton label="پاک کردن" onPress={onClear} variant="secondary" />
      </View>
      <View style={styles.chips}>
        {recent.map((term) => (
          <Chip
            key={term}
            label={term}
            variant="neutral"
            icon="Clock"
            size="sm"
            onPress={() => onSelect(term)}
            accessibilityLabel={`جستجوی دوبارهٔ ${term}`}
          />
        ))}
      </View>
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    wrap: {
      gap: theme.spacing[8],
      marginTop: theme.spacing[12],
    },
    head: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    chips: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing[8],
    },
  });
