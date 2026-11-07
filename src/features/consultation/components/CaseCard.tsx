/** One row of «پرونده‌های من» — only server-reported fields are rendered. */

import React from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { CaseRecord } from "../types";
import { asString } from "../utils/records";
import { formatJalaliOrUndecided } from "../utils/format";
import { casePriorityLabel } from "../utils/guards";
import { CaseStatusChip } from "./CaseStatusChip";

export function CaseCard({
  row,
  onPress,
}: {
  row: CaseRecord;
  onPress: () => void;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const caseId = asString(row.case_id) ?? "";
  const caseNumber = asString(row.case_number) ?? caseId;
  const status = asString(row.status);
  const priority = asString(row.priority);
  const createdAt = asString(row.created_at);

  return (
    <Card
      variant="default"
      padding="md"
      interactive
      onPress={onPress}
      testID={`case-card-${caseId}`}
      accessibilityLabel={`پرونده ${caseNumber}`}
    >
      <View style={styles.topRow}>
        <AppText variant="bodyMd" weight="semibold" style={styles.number} numberOfLines={1}>
          {caseNumber}
        </AppText>
        <CaseStatusChip status={status} />
      </View>
      <View style={styles.bottomRow}>
        <AppText variant="captionMd" color="secondary">
          {`اولویت: ${casePriorityLabel(priority)}`}
        </AppText>
        <View style={styles.date}>
          <AppIcon name="Clock" size={theme.icons.xs ?? 12} color={theme.colors.text.tertiary} />
          <AppText variant="captionMd" color="tertiary">
            {formatJalaliOrUndecided(createdAt)}
          </AppText>
        </View>
      </View>
    </Card>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    topRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    number: { flexShrink: 1, textAlign: "right" },
    bottomRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
      marginTop: theme.spacing.sm,
    },
    date: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.xxs },
  });
