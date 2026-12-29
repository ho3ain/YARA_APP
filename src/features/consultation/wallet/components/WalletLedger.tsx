import React, { useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { CONSULTATION_COPY } from "../../copy";
import {
  ConsultationError,
  ConsultationLoading,
  KeyValueRow,
  UnavailableState,
} from "../../components/primitives";
import {
  formatJalaliOrUndecided,
  formatMinorAsToman,
} from "../../utils/format";
import type { WalletLedgerEntry, WalletTransactionPage } from "../types";
import { walletTransactionTitle } from "../utils";

type Props = {
  page: WalletTransactionPage | null;
  isLoading: boolean;
  isError: boolean;
  errorMessage: string;
  onRetry: () => void;
};

function balanceLabel(entry: WalletLedgerEntry): string {
  if (entry.balance_type === "cash") return CONSULTATION_COPY.walletTransactionCash;
  if (entry.balance_type === "compensatory") {
    return CONSULTATION_COPY.walletTransactionCompensatory;
  }
  // Do not silently classify an unknown server balance as cash or gift.
  return entry.balance_type || CONSULTATION_COPY.undecidedValue;
}

function directionLabel(entry: WalletLedgerEntry): string {
  return entry.direction === "credit"
    ? CONSULTATION_COPY.walletTransactionCredit
    : CONSULTATION_COPY.walletTransactionDebit;
}

/** Read-only ledger list + an inline, non-editable transaction detail card. */
export function WalletLedger({
  page,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const [selected, setSelected] = useState<WalletLedgerEntry | null>(null);

  if (isLoading && !page) {
    return <ConsultationLoading message={CONSULTATION_COPY.walletLedgerLoading} />;
  }
  if (isError) {
    return (
      <ConsultationError
        message={errorMessage || CONSULTATION_COPY.walletLedgerError}
        onRetry={onRetry}
      />
    );
  }
  if (!page) {
    return (
      <View testID="wallet-ledger-unavailable">
        <UnavailableState
          title={CONSULTATION_COPY.walletLedgerTitle}
          message={CONSULTATION_COPY.walletNoLedger}
          icon="ClipboardList"
        />
      </View>
    );
  }
  if (page.items.length === 0) {
    return (
      <View testID="wallet-ledger-empty">
        <UnavailableState
          title={CONSULTATION_COPY.walletLedgerTitle}
          message={CONSULTATION_COPY.walletLedgerEmpty}
          icon="ClipboardList"
        />
      </View>
    );
  }

  return (
    <View style={styles.wrapper} testID="wallet-ledger">
      <View style={styles.list}>
        {page.items.map((entry) => {
          const isCredit = entry.direction === "credit";
          const isCompensatory = entry.balance_type === "compensatory";
          return (
            <Card
              key={entry.entry_id}
              interactive
              onPress={() => setSelected(entry)}
              variant="flat"
              padding="md"
              style={styles.transaction}
              testID={`wallet-transaction-${entry.entry_id}`}
            >
              <View style={styles.transactionRow}>
                <View style={styles.transactionMain}>
                  <View
                    style={[
                      styles.transactionIcon,
                      {
                        backgroundColor: isCredit
                          ? theme.colors.status.successSoft
                          : theme.colors.status.errorSoft,
                      },
                    ]}
                  >
                    <AppIcon
                      name={isCredit ? "ArrowDownLeft" : "ArrowUpRight"}
                      size={theme.icons.sm}
                      color={isCredit ? theme.colors.status.successText : theme.colors.status.errorText}
                    />
                  </View>
                  <View style={styles.transactionCopy}>
                    <AppText variant="bodySm" weight="semibold" style={styles.transactionTitle}>
                      {walletTransactionTitle(entry.reason)}
                    </AppText>
                    <AppText variant="captionMd" color="secondary" style={styles.transactionMeta}>
                      {`${balanceLabel(entry)} · ${formatJalaliOrUndecided(entry.created_at)}`}
                    </AppText>
                  </View>
                </View>
                <AppText
                  variant="bodySm"
                  weight="bold"
                  numeric="tabular"
                  style={{ color: isCredit ? theme.colors.status.successText : theme.colors.status.errorText }}
                >
                  {`${isCredit ? "+" : "−"} ${formatMinorAsToman(entry.amount_minor)}`}
                </AppText>
              </View>
              {isCompensatory ? (
                <AppText variant="captionSm" color="tertiary" style={styles.giftNote}>
                  {CONSULTATION_COPY.walletGiftSeparate}
                </AppText>
              ) : null}
            </Card>
          );
        })}
      </View>

      {selected ? (
        <Card variant="default" padding="lg" style={styles.detail} testID="wallet-transaction-detail">
          <View style={styles.detailHead}>
            <AppText variant="headingSm" weight="semibold" style={styles.detailTitle}>
              {CONSULTATION_COPY.walletTransactionDetails}
            </AppText>
            <Button
              title={CONSULTATION_COPY.walletTransactionClose}
              variant="ghost"
              size="sm"
              onPress={() => setSelected(null)}
              testID="wallet-transaction-close"
            />
          </View>
          <KeyValueRow
            label={CONSULTATION_COPY.walletTransactionAmount}
            value={formatMinorAsToman(selected.amount_minor)}
          />
          <KeyValueRow
            label={CONSULTATION_COPY.walletTransactionBalance}
            value={balanceLabel(selected)}
          />
          <KeyValueRow
            label={CONSULTATION_COPY.walletTransactionDirection}
            value={directionLabel(selected)}
          />
          <KeyValueRow
            label={CONSULTATION_COPY.walletTransactionDate}
            value={formatJalaliOrUndecided(selected.created_at)}
          />
          <KeyValueRow
            label={CONSULTATION_COPY.walletTransactionReason}
            value={selected.reason || CONSULTATION_COPY.undecidedValue}
          />
          <KeyValueRow
            label={CONSULTATION_COPY.walletTransactionReference}
            value={selected.reference_id ?? selected.reference_type ?? CONSULTATION_COPY.undecidedValue}
          />
          <KeyValueRow
            label={CONSULTATION_COPY.walletTransactionEntryId}
            value={selected.entry_id}
          />
          <View style={styles.finalNote}>
            <AppIcon
              name="Lock"
              size={theme.icons.sm}
              color={theme.colors.text.tertiary}
            />
            <AppText variant="captionMd" color="tertiary" style={styles.finalText}>
              {CONSULTATION_COPY.walletTransactionFinal}
            </AppText>
          </View>
        </Card>
      ) : null}
    </View>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    wrapper: { gap: theme.spacing.md },
    list: { gap: theme.spacing.sm },
    transaction: { gap: theme.spacing.xs },
    transactionRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    transactionMain: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    transactionIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
    },
    transactionCopy: { flex: 1, gap: theme.spacing.xxs },
    transactionTitle: { textAlign: "right" },
    transactionMeta: { textAlign: "right" },
    giftNote: { textAlign: "right" },
    detail: { gap: theme.spacing.xs },
    detailHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.sm,
    },
    detailTitle: { flex: 1, textAlign: "right" },
    finalNote: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: theme.spacing.xs,
      marginTop: theme.spacing.sm,
    },
    finalText: { flex: 1, textAlign: "right" },
  });
