import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Chip } from "@/src/components/ui/Chip";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import type { ProCardViewModel } from "../types";

/**
 * The entitlement itself: one sentence of state, an optional badge, and only the
 * fields the billing system actually reported. Shared by the Profile card and the
 * landing page so the two can never tell different stories.
 */
export function ProStatusBlock({ model }: { model: ProCardViewModel }) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <View style={styles.headRow}>
        <AppText variant="headingSm" align="right" style={styles.headline}>
          {model.headline}
        </AppText>
        {model.badge ? (
          <Chip
            label={model.badge.label}
            variant={model.badge.variant}
            size="sm"
          />
        ) : null}
      </View>

      {model.detail ? (
        <AppText variant="bodySm" color="secondary" align="right">
          {model.detail}
        </AppText>
      ) : null}

      {model.rows.length ? (
        <View style={styles.fields}>
          {model.rows.map((entry) => (
            <View key={entry.label} style={styles.fieldRow}>
              <AppText variant="bodySm" color="tertiary">
                {entry.label}
              </AppText>
              <AppText variant="bodySm">{entry.value}</AppText>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: { gap: theme.spacing.xs },
    // RTL: headline on the right, status badge pushed to the left edge.
    headRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    headline: { flex: 1 },
    fields: { gap: theme.spacing.xs, marginTop: theme.spacing.xs },
    fieldRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },
  });
}
