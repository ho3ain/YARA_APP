/**
 * YARA patient wallet — four separated balances, cash top-up and a read-only
 * immutable ledger. All financial values come from the server; the client
 * never invents a balance, transaction or verified payment.
 */

import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { CONSULTATION_COPY } from "../copy";
import { EntitlementsSummary } from "../components/EntitlementsSummary";
import { OpenDecisionsNotice } from "../components/OpenDecisionsNotice";
import { SectionHeader } from "../components/primitives";
import {
  useConsultationWallet,
  useConsultationWalletTransactions,
} from "../hooks";
import { describeConsultationError } from "../utils/consultationErrors";
import { isTopUpAvailable } from "../utils/guards";
import { WalletLedger, WalletTopUpCard } from "../wallet/components";
import { WALLET_TOP_UP_CONFIG } from "../wallet/config";
import type { WalletTopUpConfig } from "../wallet/types";
import { parseWalletTransactionPage } from "../wallet/utils";

export type ConsultationWalletScreenProps = {
  /** Optional UI-only override; route params remain `undefined`. */
  topUpConfig?: WalletTopUpConfig;
};

export function ConsultationWalletScreen({
  topUpConfig = WALLET_TOP_UP_CONFIG,
}: ConsultationWalletScreenProps = {}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const wallet = useConsultationWallet();
  const transactionsQuery = useConsultationWalletTransactions();

  // The parser deliberately rejects an entitlements-shaped or otherwise
  // malformed response instead of turning it into a fake empty ledger.
  const transactions = useMemo(
    () => parseWalletTransactionPage(transactionsQuery.data),
    [transactionsQuery.data],
  );
  const topUpAvailable = isTopUpAvailable(wallet.data);

  return (
    <Screen scrollable contentPadding={0} edges={["top"]}>
      <Header
        title={CONSULTATION_COPY.walletTitle}
        subtitle={CONSULTATION_COPY.walletSubtitle}
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      <View style={styles.content}>
        <SectionHeader
          title={CONSULTATION_COPY.walletBalanceHeading}
          caption={CONSULTATION_COPY.walletBalanceCaption}
        />
        <EntitlementsSummary
          entitlements={wallet.data}
          isLoading={wallet.isLoading}
          isError={wallet.isError}
          message={
            wallet.isLoading
              ? CONSULTATION_COPY.loading
              : describeConsultationError(wallet.error)
          }
          onRetry={() => void wallet.refetch()}
        />

        <Card variant="flat" padding="md" style={styles.policyCard} testID="wallet-policy-note">
          <View style={styles.policyRow}>
            <AppIcon
              name="ShieldCheck"
              size={theme.icons.sm}
              color={theme.colors.action.primary}
            />
            <AppText variant="captionMd" color="secondary" style={styles.policyText}>
              {CONSULTATION_COPY.walletCashUsage}
            </AppText>
          </View>
          <View style={styles.policyRow}>
            <AppIcon
              name="Gift"
              size={theme.icons.sm}
              color={theme.colors.action.primary}
            />
            <AppText variant="captionMd" color="secondary" style={styles.policyText}>
              {CONSULTATION_COPY.walletGiftSeparate}
            </AppText>
          </View>
        </Card>

        <SectionHeader
          title={CONSULTATION_COPY.walletTopUp}
          caption={CONSULTATION_COPY.walletTopUpCaption}
        />
        <WalletTopUpCard available={topUpAvailable} config={topUpConfig} />

        <SectionHeader
          title={CONSULTATION_COPY.walletLedgerTitle}
          caption={CONSULTATION_COPY.walletLedgerCaption}
        />
        <WalletLedger
          page={transactions}
          isLoading={transactionsQuery.isLoading}
          isError={transactionsQuery.isError}
          errorMessage={
            transactionsQuery.isError
              ? describeConsultationError(
                  transactionsQuery.error,
                  CONSULTATION_COPY.walletLedgerError,
                )
              : ""
          }
          onRetry={() => void transactionsQuery.refetch()}
        />

        {wallet.data ? <OpenDecisionsNotice entitlements={wallet.data} /> : null}

        <Button
          title={CONSULTATION_COPY.walletPlansLink}
          variant="outline"
          leftIcon="Sparkles"
          fullWidth
          onPress={() =>
            navigationRef.navigate(Routes.Consultation.Plans, undefined)
          }
          testID="wallet-open-plans"
        />
      </View>
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    content: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["6xl"],
      gap: theme.spacing.md,
    },
    policyCard: { gap: theme.spacing.sm },
    policyRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: theme.spacing.xs,
    },
    policyText: { flex: 1, textAlign: "right" },
  });
