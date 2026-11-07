/** «پرونده‌های من» — real list, real filters, honest states. */

import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Chip } from "@/src/components/ui/Chip";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { CONSULTATION_COPY } from "../copy";
import { CASE_STATUS_LABELS } from "../constants";
import { useConsultationCases } from "../hooks";
import { describeConsultationError } from "../utils/consultationErrors";
import { asString } from "../utils/records";
import { CaseCard } from "../components/CaseCard";

const FILTERS = [undefined, "draft", "awaiting_payment", "in_consultation", "completed"] as const;

export function ConsultationCasesScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;
  const [status, setStatus] = useState<string | undefined>(undefined);

  const query = useConsultationCases({ page: 1, limit: 50, status }, true);
  const items = query.data?.items ?? [];

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <Header
        title={CONSULTATION_COPY.casesTitle}
        subtitle={CONSULTATION_COPY.casesSubtitle}
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      {!isOnline ? (
        <View style={[styles.offlineBanner, { backgroundColor: theme.colors.status.warning }]}>
          <AppText variant="captionMd" color="inverse" align="center">
            {CONSULTATION_COPY.casesOffline}
          </AppText>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.filters}>
          {FILTERS.map((value) => (
            <Chip
              key={value ?? "all"}
              label={value ? CASE_STATUS_LABELS[value] ?? value : CONSULTATION_COPY.casesFilterAll}
              variant={status === value ? "info" : "neutral"}
              size="sm"
              onPress={() => setStatus(value)}
            />
          ))}
        </View>

        {query.isLoading && items.length === 0 ? (
          <LoadingState message={CONSULTATION_COPY.loading} />
        ) : query.isError && items.length === 0 ? (
          <ErrorState
            message={CONSULTATION_COPY.casesLoadError}
            detail={describeConsultationError(query.error)}
            onRetry={() => void query.refetch()}
            retryLabel={CONSULTATION_COPY.retry}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon="ClipboardList"
            title={CONSULTATION_COPY.casesEmpty}
            actionLabel={CONSULTATION_COPY.casesEmptyAction}
            onAction={() => navigationRef.navigate(Routes.Consultation.NewCase)}
          />
        ) : (
          <View style={styles.list} testID="consultation-cases-list">
            {items.map((row, index) => {
              const caseId = asString(row.case_id) ?? `row-${index}`;
              return (
                <CaseCard
                  key={caseId}
                  row={row}
                  onPress={() =>
                    navigationRef.navigate(Routes.Consultation.CaseDetail, { caseId })
                  }
                />
              );
            })}
          </View>
        )}

        <Button
          title={CONSULTATION_COPY.casesEmptyAction}
          variant="outline"
          leftIcon="Plus"
          fullWidth
          disabled={!isOnline}
          onPress={() => navigationRef.navigate(Routes.Consultation.NewCase)}
          testID="consultation-cases-new-cta"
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
    offlineBanner: { paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.lg },
    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing["6xl"], gap: theme.spacing.md },
    filters: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.xs },
    list: { gap: theme.spacing.sm },
  });
