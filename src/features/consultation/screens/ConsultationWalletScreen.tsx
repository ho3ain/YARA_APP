/**
 * Wallet — four separated balances, no withdrawal, no transfer, no invented
 * ledger history (the backend has NO patient ledger GET endpoint).
 *
 * Top-up is shown only when the server's own `open_decisions` no longer
 * contains `psp_provider` / `callback_signature`. Until then it is a truthful
 * unavailable state, never a button that pretends to charge a card.
 */

import React, { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { CONSULTATION_COPY } from "../copy";
import { useConsultationWallet, useTopUpMutation } from "../hooks";
import { describeConsultationError } from "../utils/consultationErrors";
import { isTopUpAvailable } from "../utils/guards";
import { EntitlementsSummary } from "../components/EntitlementsSummary";
import { OpenDecisionsNotice } from "../components/OpenDecisionsNotice";
import { SectionHeader, UnavailableState } from "../components/primitives";

export function ConsultationWalletScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const wallet = useConsultationWallet();
  const topUp = useTopUpMutation();
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");

  const topUpAvailable = isTopUpAvailable(wallet.data);
  const parsedAmount = Number(amount);
  const amountValid = Number.isInteger(parsedAmount) && parsedAmount > 0;
  const canTopUp = topUpAvailable && amountValid && reference.trim().length > 0 && !topUp.isPending;

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <Header
        title={CONSULTATION_COPY.walletTitle}
        subtitle={CONSULTATION_COPY.walletSubtitle}
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <EntitlementsSummary
          entitlements={wallet.data}
          isLoading={wallet.isLoading}
          isError={wallet.isError}
          message={describeConsultationError(wallet.error)}
          onRetry={() => void wallet.refetch()}
        />

        <SectionHeader title={CONSULTATION_COPY.walletTopUp} />
        {!topUpAvailable ? (
          <UnavailableState
            title={CONSULTATION_COPY.walletTopUp}
            message={CONSULTATION_COPY.walletTopUpUnavailable}
            icon="CreditCard"
          />
        ) : (
          <Card variant="default" padding="lg" style={styles.card}>
            <Input
              label={CONSULTATION_COPY.walletTopUpAmount}
              value={amount}
              onChangeText={setAmount}
              keyboardType="numeric"
              placeholder="مبلغ به ریال"
              testID="wallet-topup-amount"
            />
            <Input
              label="شناسهٔ پرداخت"
              value={reference}
              onChangeText={setReference}
              placeholder="payment reference"
              testID="wallet-topup-reference"
            />
            <Button
              title={CONSULTATION_COPY.walletTopUpAction}
              disabled={!canTopUp}
              loading={topUp.isPending}
              onPress={() =>
                topUp.mutate({
                  amountMinor: parsedAmount,
                  paymentReference: reference.trim(),
                })
              }
              testID="wallet-topup-submit"
            />
            {topUp.isError ? (
              <AppText variant="bodySm" color="error" testID="wallet-topup-error">
                {describeConsultationError(topUp.error)}
              </AppText>
            ) : null}
            {topUp.data ? (
              <AppText variant="bodySm" color="success" testID="wallet-topup-success">
                {`وضعیت اعلام شده توسط سرور: ${topUp.data.status}`}
              </AppText>
            ) : null}
          </Card>
        )}

        <UnavailableState
          title="تاریخچهٔ تراکنشها"
          message={CONSULTATION_COPY.walletNoLedger}
          icon="ClipboardList"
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
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.lg,
      paddingBottom: theme.spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    headerCaption: { marginTop: theme.spacing.xs },
    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing["6xl"], gap: theme.spacing.md },
    card: { gap: theme.spacing.md },
  });
