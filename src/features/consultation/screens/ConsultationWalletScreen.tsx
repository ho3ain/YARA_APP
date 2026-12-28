/**
 * YARA Wallet — Secure Four-Balance Ledger & Top-Up Surface.
 * All ecosystem service payments (Bookings, Pro Subscriptions, Consultation orders)
 * are settled directly from this wallet.
 */

import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useQuery } from "@tanstack/react-query";

import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { apiClient } from "@/src/lib/api/client";
import { haptics } from "@/src/lib/haptics";

import { CONSULTATION_COPY } from "../copy";
import { useConsultationWallet, useTopUpMutation } from "../hooks";
import { describeConsultationError } from "../utils/consultationErrors";
import { isTopUpAvailable } from "../utils/guards";
import { EntitlementsSummary } from "../components/EntitlementsSummary";
import { OpenDecisionsNotice } from "../components/OpenDecisionsNotice";
import { SectionHeader, UnavailableState } from "../components/primitives";

const TOP_UP_PRESETS = [
  { label: "۱۰۰,۰۰۰ تومان", rials: 1000000 },
  { label: "۲۵۰,۰۰۰ تومان", rials: 2500000 },
  { label: "۵۰۰,۰۰۰ تومان", rials: 5000000 },
  { label: "۱,۰۰۰,۰۰۰ تومان", rials: 10000000 },
];

function toPersianDigits(n: number | string): string {
  const f = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  return String(n).replace(/[0-9]/g, (w) => f[+w]);
}

function getReasonTitleFa(reason: string): string {
  if (reason.includes("booking")) return "پرداخت نوبت ویزیت حضوری مطب";
  if (reason.includes("pro_subscription") || reason.includes("subscription")) return "خرید اشتراک پرو یارا";
  if (reason.includes("top_up") || reason.includes("topup")) return "شارژ نقدی کیف پول";
  if (reason.includes("refund")) return "استرداد وجه نوبت لغوشده";
  return reason.replace(/_/g, " ");
}

export function ConsultationWalletScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const wallet = useConsultationWallet();
  const topUp = useTopUpMutation();
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");

  // Live Transaction History Query
  const transactionsQuery = useQuery({
    queryKey: ["consultation-wallet-transactions"],
    queryFn: async () => {
      const { data } = await apiClient.get<any>("/consultation-commerce/wallet/transactions").catch(() => ({ data: { items: [], total: 0 } }));
      return data?.items || [];
    },
  });

  const topUpAvailable = isTopUpAvailable(wallet.data);
  const parsedAmount = Number(amount);
  const amountValid = Number.isInteger(parsedAmount) && parsedAmount > 0;
  const canTopUp = topUpAvailable && amountValid && reference.trim().length > 0 && !topUp.isPending;

  const transactions = transactionsQuery.data || [];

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
            <AppText variant="captionSm" color="secondary" style={{ textAlign: "right" }}>
              انتخاب مبالغ پیشنهادی شارژ کیف پول:
            </AppText>
            <View style={styles.presetRow}>
              {TOP_UP_PRESETS.map((p) => {
                const isSelected = parsedAmount === p.rials;
                return (
                  <Pressable
                    key={p.rials}
                    onPress={() => {
                      haptics.selection();
                      setAmount(String(p.rials));
                    }}
                    style={[styles.presetPill, isSelected && styles.presetPillSelected]}
                  >
                    <AppText
                      variant="captionSm"
                      weight="bold"
                      style={{ color: isSelected ? "#FFFFFF" : theme.colors.text.primary }}
                    >
                      {p.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>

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

        <SectionHeader title="تاریخچهٔ تراکنش‌های کیف پول" />
        {transactions.length === 0 ? (
          <UnavailableState
            title="تاریخچهٔ تراکنش‌ها"
            message="هنوز تراکنشی در حساب شما ثبت نشده است."
            icon="ClipboardList"
          />
        ) : (
          <View style={styles.transactionsList}>
            {transactions.map((tx: any) => {
              const isCredit = tx.direction === "credit";
              const amountTomans = Math.floor(Number(tx.amount_minor) / 10);
              return (
                <View key={tx.entry_id} style={styles.txRow}>
                  <View style={styles.txRightCol}>
                    <View
                      style={[
                        styles.txIconWrap,
                        { backgroundColor: isCredit ? "#DCFCE7" : "#FEE2E2" },
                      ]}
                    >
                      <AppIcon
                        name={isCredit ? "ArrowDownLeft" : "ArrowUpRight"}
                        size={16}
                        color={isCredit ? "#16A34A" : "#DC2626"}
                      />
                    </View>
                    <View style={styles.txMeta}>
                      <AppText variant="bodySm" weight="bold" color="primary">
                        {getReasonTitleFa(tx.reason || "")}
                      </AppText>
                      <AppText variant="captionSm" color="tertiary">
                        {new Date(tx.created_at).toLocaleDateString("fa-IR")}
                      </AppText>
                    </View>
                  </View>

                  <AppText
                    variant="bodySm"
                    weight="bold"
                    style={{ color: isCredit ? "#16A34A" : "#DC2626" }}
                  >
                    {isCredit ? "+" : "-"} {toPersianDigits(amountTomans.toLocaleString("fa-IR"))} تومان
                  </AppText>
                </View>
              );
            })}
          </View>
        )}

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
    presetRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
    },
    presetPill: {
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.sunken,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    presetPillSelected: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    transactionsList: {
      gap: theme.spacing.sm,
    },
    txRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    txRightCol: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    txIconWrap: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    txMeta: {
      gap: 2,
    },
  });
