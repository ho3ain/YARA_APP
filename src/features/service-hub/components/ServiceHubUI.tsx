/**
 * Shared, design-system-only building blocks for the Service Hub.
 * One visual language: white surfaces, hairline borders, deep-teal icon chips,
 * semantic spacing/radius/shadow tokens, explicit RTL labels, 48dp touch targets.
 * no raw colours, no ad-hoc radii, no decorative gradients.
 */
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Chip } from "@/src/components/ui/Chip";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { SkeletonCard } from "@/src/components/feedback/skeleton";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import {
  READINESS_CHIP,
  READINESS_LABELS,
  isActionable,
  type ServiceFeature,
  type ServiceReadiness,
} from "../catalog/serviceHubCatalog";

export function HubSectionTitle({
  title,
  caption,
  testID,
}: {
  title: string;
  caption?: string;
  testID?: string;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.sectionHead} testID={testID}>
      <AppText
        variant="headingSm"
        weight="bold"
        align="right"
        accessibilityRole="header"
      >
        {title}
      </AppText>
      {caption ? (
        <AppText variant="captionMd" color="secondary" align="right">
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

export function StatusChip({ status }: { status: ServiceReadiness }) {
  return (
    <Chip
      label={READINESS_LABELS[status]}
      variant={READINESS_CHIP[status]}
      size="sm"
      accessibilityLabel={`وضعیت: ${READINESS_LABELS[status]}`}
    />
  );
}

/** One settings-style row. Disabled rows are NOT pressable and say why. */
export function ServiceRow({
  feature,
  onPress,
  right,
  testID,
}: {
  feature: ServiceFeature;
  onPress?: () => void;
  right?: React.ReactNode;
  testID?: string;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const actionable = isActionable(feature.status) && Boolean(feature.destination);
  const disabled = !actionable;
  const label = [
    feature.title,
    feature.description,
    READINESS_LABELS[feature.status],
    feature.reason,
  ]
    .filter(Boolean)
    .join(". ");

  const body = (
    <View style={styles.row}>
      <View
        style={[styles.iconChip, disabled && styles.iconChipDisabled]}
      >
        <AppIcon
          name={feature.icon}
          size={theme.icons.md}
          color={
            disabled
              ? theme.colors.text.disabled
              : theme.colors.action.primary
          }
        />
      </View>
      <View style={styles.rowText}>
        <View style={styles.rowTitleLine}>
          <AppText
            variant="bodyMd"
            weight="semibold"
            align="right"
            numberOfLines={1}
            style={styles.rowTitle}
          >
            {feature.title}
          </AppText>
          <StatusChip status={feature.status} />
        </View>
        {feature.description ? (
          <AppText
            variant="captionMd"
            color="secondary"
            align="right"
            numberOfLines={2}
          >
            {feature.description}
          </AppText>
        ) : null}
        {feature.reason ? (
          <AppText variant="captionSm" color="tertiary" align="right">
            {feature.reason}
          </AppText>
        ) : null}
      </View>
      {right ??
        (actionable ? (
          <AppIcon
            name="ChevronLeft"
            size={theme.icons.sm}
            color={theme.colors.text.tertiary}
          />
        ) : null)}
    </View>
  );

  if (!actionable) {
    return (
      <View
        style={[styles.rowShell, styles.rowDisabled]}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: true }}
        testID={testID ?? `service-${feature.id}`}
      >
        {body}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.rowShell,
        pressed && { opacity: theme.motion.pressed.opacity },
      ]}
      testID={testID ?? `service-${feature.id}`}
    >
      {body}
    </Pressable>
  );
}

/** Square Quick-Action tile. Disabled tiles never look like an active CTA. */
export function ServiceTile({
  feature,
  onPress,
  priority,
  testID,
}: {
  feature: ServiceFeature;
  onPress?: () => void;
  priority?: boolean;
  testID?: string;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const actionable = isActionable(feature.status) && Boolean(feature.destination);
  const disabled = !actionable;
  const label = [
    feature.title,
    feature.description,
    READINESS_LABELS[feature.status],
    feature.reason,
  ]
    .filter(Boolean)
    .join(". ");

  return (
    <Pressable
      onPress={actionable ? onPress : undefined}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={disabled ? { disabled: true } : undefined}
      style={({ pressed }) => [
        styles.tile,
        priority && styles.tilePriority,
        disabled && styles.tileDisabled,
        pressed && actionable && { opacity: theme.motion.pressed.opacity },
      ]}
      testID={testID ?? `tile-${feature.id}`}
    >
      <View
        style={[
          styles.tileIcon,
          disabled && styles.iconChipDisabled,
        ]}
      >
        <AppIcon
          name={feature.icon}
          size={theme.icons.lg}
          color={
            disabled
              ? theme.colors.text.disabled
              : theme.colors.action.primary
          }
        />
      </View>
      <AppText
        variant="captionMd"
        weight="semibold"
        align="center"
        numberOfLines={2}
      >
        {feature.title}
      </AppText>
      <StatusChip status={feature.status} />
    </Pressable>
  );
}

/** A slim, honest quota bar — only ever fed real server numbers. */
export function QuotaBar({
  label,
  used,
  total,
  tone = "default",
}: {
  label: string;
  used: number | null;
  total: number | null;
  tone?: "default" | "accent";
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const hasData =
    used !== null &&
    total !== null &&
    total > 0 &&
    used >= 0 &&
    Number.isFinite(used) &&
    Number.isFinite(total);
  const percent = hasData
    ? Math.min(100, Math.max(0, (used / (total as number)) * 100))
    : 0;
  return (
    <View style={styles.quota}>
      <View style={styles.quotaHead}>
        <AppText variant="captionMd" color="secondary" align="right" style={tone === "accent" ? { color: theme.colors.accent.onSurface } : undefined}>
          {label}
        </AppText>
        <AppText variant="captionMd" weight="semibold" align="right" style={tone === "accent" ? { color: theme.colors.accent.onSurface } : undefined}>
          {hasData ? `${used} / ${total}` : "اعلام نشده"}
        </AppText>
      </View>
      <View style={[styles.quotaTrack, tone === "accent" && { backgroundColor: theme.colors.accent.surfaceBorder }]}>
        <View
          style={[styles.quotaFill, { width: `${percent}%` }, tone === "accent" && { backgroundColor: theme.colors.accent.onSurface }]}
          testID="quota-bar-fill"
        />
      </View>
    </View>
  );
}

export function MetricPill({
  label,
  value,
}: {
  label: string;
  value: number | string | null;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.metric}>
      <AppText variant="metricMd" weight="bold">
        {value === null ? "—" : String(value)}
      </AppText>
      <AppText variant="captionSm" color="secondary" align="center">
        {label}
      </AppText>
    </View>
  );
}

export function SkeletonBlock({ label }: { label: string }) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.stateBlock} accessibilityLabel={label}>
      <SkeletonCard />
    </View>
  );
}

export function EmptyBlock({
  icon,
  title,
  message,
  actionLabel,
  onAction,
}: {
  icon?: IconName;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.stateBlock}>
      <EmptyState
        icon={icon ?? "Inbox"}
        title={title}
        message={message}
        actionLabel={actionLabel}
        onAction={onAction}
      />
    </View>
  );
}

export function ErrorBlock({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.stateBlock}>
      <ErrorState
        message={message}
        onRetry={onRetry}
        retryLabel="تلاش مجدد"
      />
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    sectionHead: {
      gap: theme.spacing.xxs,
      marginBottom: theme.spacing.md,
    },
    rowShell: {
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      marginBottom: theme.spacing.sm,
      overflow: "hidden",
      ...theme.shadows.xs,
    },
    rowDisabled: {
      backgroundColor: theme.colors.background.tinted,
      borderColor: theme.colors.border.secondary,
    },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      minHeight: theme.accessibility.touchTarget,
    },
    iconChip: {
      width: theme.spacing.xxxl,
      height: theme.spacing.xxxl,
      borderRadius: theme.radius.pill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.action.primaryFaint,
    },
    iconChipDisabled: {
      backgroundColor: theme.colors.background.secondary,
    },
    rowText: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    rowTitleLine: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    rowTitle: {
      flexShrink: 1,
    },
    tile: {
      width: "48%",
      aspectRatio: 1,
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      minHeight: theme.accessibility.touchTarget,
      ...theme.shadows.xs,
    },
    tilePriority: {
      borderColor: theme.colors.action.primarySoft,
    },
    tileDisabled: {
      backgroundColor: theme.colors.background.tinted,
      borderColor: theme.colors.border.secondary,
    },
    tileIcon: {
      width: theme.spacing["4xl"],
      height: theme.spacing["4xl"],
      borderRadius: theme.radius.pill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.action.primaryFaint,
    },
    quota: {
      gap: theme.spacing.xs,
    },
    quotaHead: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    quotaTrack: {
      height: theme.spacing.xs,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.disabled,
      overflow: "hidden",
    },
    quotaFill: {
      height: "100%",
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.action.primary,
    },
    metric: {
      flex: 1,
      minWidth: theme.spacing["6xl"],
      alignItems: "center",
      gap: theme.spacing.xxs,
      padding: theme.spacing.sm,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.surface,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
    },
    stateBlock: {
      paddingVertical: theme.spacing.md,
    },
  });
}
