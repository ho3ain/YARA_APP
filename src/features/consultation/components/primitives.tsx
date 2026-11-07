/** Shared, design-system-only primitives for the consultation module. */

import React from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

export function SectionHeader({
  title,
  caption,
}: {
  title: string;
  caption?: string;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.header}>
      <AppText variant="headingSm" weight="bold">
        {title}
      </AppText>
      {caption ? (
        <AppText variant="bodySm" color="secondary" style={styles.caption}>
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

export function KeyValueRow({
  label,
  value,
  testID,
}: {
  label: string;
  value: string;
  testID?: string;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.row} testID={testID}>
      <AppText variant="bodySm" color="secondary" style={styles.rowLabel}>
        {label}
      </AppText>
      <AppText variant="bodyMd" weight="medium" style={styles.rowValue}>
        {value}
      </AppText>
    </View>
  );
}

/**
 * A truthful "not available" state, NOT a dead button. Used wherever the
 * backend or an owner decision has not supplied a working capability.
 */
export function UnavailableState({
  title,
  message,
  icon = "Info",
}: {
  title: string;
  message: string;
  icon?: IconName;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <Card variant="flat" padding="md" style={styles.unavailable}>
      <View style={styles.unavailableHead}>
        <AppIcon name={icon} size={theme.icons.sm} color={theme.colors.text.secondary} />
        <AppText variant="labelLg" weight="semibold" style={styles.unavailableTitle}>
          {title}
        </AppText>
      </View>
      <AppText variant="bodySm" color="secondary">
        {message}
      </AppText>
    </Card>
  );
}

export function ConsultationLoading({ message }: { message: string }) {
  return <LoadingState message={message} />;
}

export function ConsultationError({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <Card variant="flat" padding="lg" style={styles.errorCard}>
      <AppIcon name="AlertCircle" size={theme.icons.md} color={theme.colors.status.error} />
      <AppText variant="bodyMd" color="error" align="center" style={styles.errorText}>
        {message}
      </AppText>
      {onRetry ? (
        <Button title="تلاش مجدد" variant="outline" size="sm" onPress={onRetry} />
      ) : null}
    </Card>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: { gap: theme.spacing.xxs, marginBottom: theme.spacing.md },
    caption: { textAlign: "right" },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    rowLabel: { flexShrink: 1, textAlign: "right" },
    rowValue: { textAlign: "left", flexShrink: 1 },
    unavailable: { gap: theme.spacing.sm },
    unavailableHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    unavailableTitle: { flexShrink: 1, textAlign: "right" },
    errorCard: { alignItems: "center", gap: theme.spacing.md },
    errorText: { textAlign: "center" },
  });
