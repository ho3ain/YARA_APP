import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

type Props = {
  lead: string | null;
  items: string[];
};

/**
 * The value axes Pro is designed on, as a plain list.
 *
 * Deliberately quiet: no numbered "plans", no price typography, no checkmark
 * badges that look like an entitlement receipt. A small mark per line is enough
 * to read it as a list, and the lead line is what keeps it honest — these are
 * design axes, not a description of what this account owns.
 */
export function ProBenefits({ lead, items }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  if (!items.length) return null;

  return (
    <View style={styles.container}>
      {lead ? (
        <AppText variant="captionMd" color="tertiary" align="right">
          {lead}
        </AppText>
      ) : null}

      {items.map((item) => (
        <View key={item} style={styles.row}>
          <AppIcon
            name="Check"
            size={theme.icons.sm}
            color={theme.colors.action.primary}
          />
          <AppText variant="bodySm" align="right" style={styles.text}>
            {item}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: { gap: theme.spacing.xs },
    row: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: theme.spacing.sm,
    },
    // Trailing text only: the icon column stays fixed so the lines align.
    text: { flex: 1 },
  });
}
