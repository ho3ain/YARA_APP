/**
 * Shows the owner's OPEN decisions as a truthful "not decided yet" list.
 * It never fills a value — the 19 keys come from the server's
 * `entitlements.open_decisions` and are labelled with descriptions only.
 */

import React from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { Entitlements } from "../types";
import { OPEN_DECISION_LABELS } from "../constants";
import { CONSULTATION_COPY } from "../copy";
import { formatCount } from "../utils/format";

export function OpenDecisionsNotice({ entitlements }: { entitlements: Entitlements }) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const keys = entitlements.open_decisions ?? [];
  const visible = keys.slice(0, 6);

  return (
    <Card variant="flat" padding="md" style={styles.card} testID="open-decisions-notice">
      <View style={styles.head}>
        <AppIcon name="Info" size={theme.icons.sm} color={theme.colors.text.secondary} />
        <AppText variant="labelLg" weight="semibold" style={styles.title}>
          {CONSULTATION_COPY.homeDecisionsHeading}
        </AppText>
        <AppText variant="captionMd" color="secondary">
          {formatCount(keys.length)} مورد
        </AppText>
      </View>
      {visible.map((key) => (
        <AppText key={key} variant="captionMd" color="secondary" style={styles.line}>
          {`• ${OPEN_DECISION_LABELS[key] ?? key}`}
        </AppText>
      ))}
      {keys.length > visible.length ? (
        <AppText variant="captionMd" color="tertiary" style={styles.line}>
          {`و ${formatCount(keys.length - visible.length)} مورد دیگر`}
        </AppText>
      ) : null}
    </Card>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    card: { gap: theme.spacing.xs },
    head: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.sm },
    title: { flex: 1, textAlign: "right" },
    line: { textAlign: "right" },
  });
