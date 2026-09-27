import { AppText } from "@/src/components/ui/AppText";
import React from "react";
import { View, StyleSheet } from "react-native";

import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

/**
 * StaleIndicator (§29/A) — the honest "this is being refreshed" cue.
 *
 * Shown ONLY while a cached read is being revalidated (TanStack
 * `isFetching && !isLoading`): the user keeps seeing data (never a blank) and
 * always knows it may be about to change. Decorative-quiet by design: a
 * caption-level line, no spinner, no blocking.
 */
export function StaleIndicator({ label = "به‌روزرسانی…" }: { label?: string }) {
  const theme = useAppTheme();
  return (
    <View
      style={createStyles(theme).container}
      accessibilityLiveRegion="polite"
      accessible
      accessibilityLabel={label}
    >
      <AppText variant="captionSm" color="tertiary">
        {label}
      </AppText>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      paddingVertical: theme.spacing[4],
    },
  });
