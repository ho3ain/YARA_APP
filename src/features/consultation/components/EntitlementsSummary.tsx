/**
 * Four SEPARATED balances (owner freeze §5 / §14).
 *
 * `cash_minor` and `compensatory_minor` are money (IRR); `free_trial` and
 * `pro_quota` are COUNTS, never shown as money. No withdrawal, no transfer,
 * no interest, and no invented price.
 */

import React from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { Entitlements } from "../types";
import { CONSULTATION_COPY } from "../copy";
import { formatCount, formatMinorAsToman } from "../utils/format";
import { ConsultationError, ConsultationLoading } from "./primitives";

type Props = {
  entitlements: Entitlements | undefined;
  isLoading: boolean;
  isError: boolean;
  message: string;
  onRetry?: () => void;
  compact?: boolean;
};

type BalanceItem = {
  key: string;
  label: string;
  value: string;
  icon: IconName;
  testID: string;
};

export function EntitlementsSummary({
  entitlements,
  isLoading,
  isError,
  message,
  onRetry,
  compact = false,
}: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  if (isLoading && !entitlements) {
    return <ConsultationLoading message={message} />;
  }
  if (isError && !entitlements) {
    return <ConsultationError message={message} onRetry={onRetry} />;
  }
  if (!entitlements) {
    return <ConsultationError message={message} onRetry={onRetry} />;
  }

  const items: BalanceItem[] = [
    {
      key: "cash",
      label: CONSULTATION_COPY.entitlementCash,
      value: formatMinorAsToman(entitlements.cash_minor),
      icon: "Wallet",
      testID: "entitlement-cash",
    },
    {
      key: "compensatory",
      label: CONSULTATION_COPY.entitlementCompensatory,
      value: formatMinorAsToman(entitlements.compensatory_minor),
      icon: "Coins",
      testID: "entitlement-compensatory",
    },
    {
      key: "trial",
      label: CONSULTATION_COPY.entitlementTrial,
      value: formatCount(entitlements.free_trial),
      icon: "Gift",
      testID: "entitlement-trial",
    },
    {
      key: "pro",
      label: CONSULTATION_COPY.entitlementProQuota,
      value: formatCount(entitlements.pro_quota),
      icon: "Sparkles",
      testID: "entitlement-pro",
    },
  ];

  return (
    <View testID="entitlements-summary">
      <View style={[styles.grid, compact && styles.gridCompact]}>
        {items.map((item) => (
          <Card key={item.key} variant="flat" padding="sm" style={styles.item} testID={item.testID}>
            <AppIcon name={item.icon} size={theme.icons.sm} color={theme.colors.action.primary} />
            <AppText variant="captionMd" color="secondary" style={styles.itemLabel}>
              {item.label}
            </AppText>
            <AppText variant="bodyMd" weight="semibold" style={styles.itemValue}>
              {item.value}
            </AppText>
          </Card>
        ))}
      </View>

      {entitlements.trial_wiped_by_pro ? (
        <AppText variant="captionMd" color="secondary" style={styles.note} testID="trial-wiped-note">
          {CONSULTATION_COPY.entitlementTrialWiped}
        </AppText>
      ) : null}
      <AppText variant="captionMd" color="secondary" style={styles.note}>
        {CONSULTATION_COPY.entitlementNoWithdrawal}
      </AppText>
    </View>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    grid: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.sm },
    gridCompact: { gap: theme.spacing.xs },
    item: {
      width: "47%",
      gap: theme.spacing.xxs,
      alignItems: "flex-start",
    },
    itemLabel: { textAlign: "right" },
    itemValue: { textAlign: "right" },
    note: { textAlign: "right", marginTop: theme.spacing.sm },
  });
