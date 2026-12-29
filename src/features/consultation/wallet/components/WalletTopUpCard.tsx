import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { CONSULTATION_COPY } from "../../copy";
import { useTopUpMutation } from "../../hooks";
import { describeConsultationError } from "../../utils/consultationErrors";
import { UnavailableState } from "../../components/primitives";
import { formatMinorAsRial, formatMinorAsToman } from "../../utils/format";
import type { WalletTopUpConfig, WalletTopUpResult } from "../types";
import {
  validateWalletTopUpAmount,
  walletTopUpAmountErrorCopy,
  walletTopUpResultFromResponse,
} from "../utils";

type Props = {
  available: boolean;
  config: WalletTopUpConfig;
};

/**
 * Cash top-up only. The form never creates a payment reference or declares a
 * local success: the existing mutation sends the server-verification request
 * and invalidates the wallet/ledger reads after a confirmed response.
 */
export function WalletTopUpCard({ available, config }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const topUp = useTopUpMutation();
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");

  if (!available) {
    return (
      <View testID="wallet-topup-unavailable">
        <UnavailableState
          title={CONSULTATION_COPY.walletTopUp}
          message={CONSULTATION_COPY.walletTopUpUnavailable}
          icon="CreditCard"
        />
      </View>
    );
  }

  const validation = validateWalletTopUpAmount(amount, config);
  const amountError =
    amount.length > 0 ? walletTopUpAmountErrorCopy(validation.error) : null;
  const referenceValue = reference.trim();
  const referenceValid = referenceValue.length >= 8;
  const referenceError =
    referenceValue.length > 0 && !referenceValid
      ? CONSULTATION_COPY.walletTopUpReferenceInvalid
      : null;
  const canSubmit =
    validation.error === null &&
    validation.amountMinor !== null &&
    referenceValid &&
    !topUp.isPending;

  const result: WalletTopUpResult | null = topUp.isPending
    ? "pending"
    : topUp.isError
      ? "failed"
      : topUp.isSuccess
        ? walletTopUpResultFromResponse(topUp.data)
        : null;

  const clearResult = () => {
    if (topUp.isSuccess || topUp.isError) topUp.reset();
  };

  const submit = () => {
    if (!canSubmit || validation.amountMinor === null) return;
    topUp.mutate({
      amountMinor: validation.amountMinor,
      paymentReference: referenceValue,
    });
  };

  const resultTitle =
    result === "success"
      ? CONSULTATION_COPY.walletTopUpResultSuccess
      : result === "failed"
        ? CONSULTATION_COPY.walletTopUpResultFailed
        : result === "unknown"
          ? CONSULTATION_COPY.walletTopUpResultUnknown
          : CONSULTATION_COPY.walletTopUpResultPending;

  const resultMessage =
    result === "success"
      ? CONSULTATION_COPY.walletTopUpVerified
      : result === "failed"
        ? describeConsultationError(topUp.error)
        : result === "unknown"
          ? CONSULTATION_COPY.walletTopUpUnknown
          : CONSULTATION_COPY.walletTopUpPending;

  return (
    <Card variant="default" padding="lg" style={styles.card} testID="wallet-topup-card">
      <View style={styles.head}>
        <View style={styles.iconWrap}>
          <AppIcon
            name="CreditCard"
            size={theme.icons.md}
            color={theme.colors.action.primary}
          />
        </View>
        <View style={styles.headCopy}>
          <AppText variant="labelLg" weight="semibold" style={styles.headTitle}>
            {CONSULTATION_COPY.walletTopUpCustom}
          </AppText>
          <AppText variant="captionMd" color="secondary" style={styles.headCaption}>
            {CONSULTATION_COPY.walletTopUpCaption}
          </AppText>
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="labelMd" color="secondary" style={styles.sectionLabel}>
          {CONSULTATION_COPY.walletTopUpPresets}
        </AppText>
        <View style={styles.presetGrid}>
          {config.presets.map((preset) => {
            const presetValidation = validateWalletTopUpAmount(String(preset), config);
            const selected = validation.amountMinor === preset;
            const disabled = presetValidation.error !== null || topUp.isPending;
            return (
              <Pressable
                key={preset}
                testID={`wallet-topup-preset-${preset}`}
                accessibilityRole="button"
                accessibilityState={{ disabled, selected }}
                disabled={disabled}
                onPress={() => {
                  setAmount(String(preset));
                  clearResult();
                }}
                style={[
                  styles.preset,
                  selected && styles.presetSelected,
                  disabled && styles.presetDisabled,
                ]}
              >
                <AppText
                  variant="captionMd"
                  weight="semibold"
                  style={selected ? styles.presetTextSelected : styles.presetText}
                >
                  {formatMinorAsToman(preset)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Input
        label={CONSULTATION_COPY.walletTopUpAmount}
        value={amount}
        onChangeText={(value) => {
          setAmount(value);
          clearResult();
        }}
        editable={!topUp.isPending}
        keyboardType="number-pad"
        placeholder={CONSULTATION_COPY.walletTopUpAmountPlaceholder}
        error={amountError ?? undefined}
        hint={`${CONSULTATION_COPY.walletTopUpBounds}: ${formatMinorAsRial(config.minMinor)} — ${formatMinorAsRial(config.maxMinor)}`}
        testID="wallet-topup-amount"
      />

      {validation.error === null && validation.amountMinor !== null ? (
        <AppText variant="captionMd" color="success" style={styles.amountPreview}>
          {`${CONSULTATION_COPY.walletTopUpCustom}: ${formatMinorAsToman(validation.amountMinor)}`}
        </AppText>
      ) : null}

      <Input
        label={CONSULTATION_COPY.walletTopUpReferenceLabel}
        value={reference}
        onChangeText={(value) => {
          setReference(value);
          clearResult();
        }}
        editable={!topUp.isPending}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder={CONSULTATION_COPY.walletTopUpReferencePlaceholder}
        error={referenceError ?? undefined}
        hint={CONSULTATION_COPY.walletTopUpReferenceHint}
        testID="wallet-topup-reference"
      />

      <View style={styles.noteRow}>
        <AppIcon
          name="Lock"
          size={theme.icons.sm}
          color={theme.colors.text.tertiary}
        />
        <AppText variant="captionMd" color="tertiary" style={styles.noteText}>
          {CONSULTATION_COPY.walletTopUpSecurityNote}
        </AppText>
      </View>
      <AppText variant="captionMd" color="secondary" style={styles.noteText}>
        {CONSULTATION_COPY.walletCashUsage}
      </AppText>

      <Button
        title={CONSULTATION_COPY.walletTopUpAction}
        disabled={!canSubmit}
        loading={topUp.isPending}
        onPress={submit}
        fullWidth
        testID="wallet-topup-submit"
      />

      {result ? (
        <Card
          variant={result === "failed" ? "outlined" : "flat"}
          padding="md"
          style={styles.result}
          testID="wallet-topup-result"
        >
          <View style={styles.resultHead}>
            <AppIcon
              name={
                result === "success"
                  ? "CircleCheck"
                  : result === "failed"
                    ? "AlertCircle"
                    : "Clock"
              }
              size={theme.icons.sm}
              color={
                result === "success"
                  ? theme.colors.status.successText
                  : result === "failed"
                    ? theme.colors.status.errorText
                    : theme.colors.status.warningText
              }
            />
            <View style={styles.resultCopy}>
              <AppText variant="labelLg" weight="semibold" style={styles.noteText}>
                {resultTitle}
              </AppText>
              <AppText
                variant="bodySm"
                color={result === "failed" ? "error" : result === "success" ? "success" : "secondary"}
                style={styles.noteText}
                testID={result === "success" ? "wallet-topup-success" : result === "failed" ? "wallet-topup-error" : "wallet-topup-pending"}
              >
                {resultMessage}
              </AppText>
            </View>
          </View>
        </Card>
      ) : null}
    </Card>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    card: { gap: theme.spacing.md },
    head: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.sm },
    iconWrap: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.md,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.action.primaryFaint,
    },
    headCopy: { flex: 1, gap: theme.spacing.xxs },
    headTitle: { textAlign: "right" },
    headCaption: { textAlign: "right" },
    section: { gap: theme.spacing.sm },
    sectionLabel: { textAlign: "right" },
    presetGrid: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.sm },
    preset: {
      width: "47%",
      minHeight: 44,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.sunken,
      alignItems: "center",
      justifyContent: "center",
    },
    presetSelected: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    presetDisabled: { opacity: 0.5 },
    presetText: { color: theme.colors.text.primary, textAlign: "center" },
    presetTextSelected: { color: theme.colors.text.inverse, textAlign: "center" },
    amountPreview: { textAlign: "right", marginTop: -theme.spacing.xs },
    noteRow: { flexDirection: "row-reverse", alignItems: "flex-start", gap: theme.spacing.xs },
    noteText: { flex: 1, textAlign: "right" },
    result: { gap: theme.spacing.sm },
    resultHead: { flexDirection: "row-reverse", alignItems: "flex-start", gap: theme.spacing.sm },
    resultCopy: { flex: 1, gap: theme.spacing.xxs },
  });
