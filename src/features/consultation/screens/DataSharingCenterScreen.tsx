/**
 * Patient Cross-Consultation Data Sharing & Immediate Revocation Center.
 * Lists all active & historical DataSharingGrants and DataAccessRequests (`GET /data-sharing/me`),
 * allowing immediate revocation (`POST /data-sharing/grants/:id/revoke`) anytime.
 */

import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { dataSharingApi } from "@/src/lib/api/endpoints";

import { consultationKeys } from "../hooks/queryKeys";
import { describeConsultationError } from "../utils/consultationErrors";
import { formatJalaliOrUndecided } from "../utils/format";
import { asString } from "../utils/records";
import { SectionHeader } from "../components/primitives";

function formatRange(fromVal: unknown, toVal: unknown): string {
  const from = asString(fromVal);
  const to = asString(toVal);
  if (!from && !to) return "کل سوابق (بدون محدودیت بازه زمانی)";
  return `از ${from ? formatJalaliOrUndecided(from) : "ابتدای سوابق"} تا ${to ? formatJalaliOrUndecided(to) : "اکنون"}`;
}

export function DataSharingCenterScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const qc = useQueryClient();
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;
  const [notice, setNotice] = useState<string | null>(null);

  const overview = useQuery({
    queryKey: consultationKeys.dataSharingMe,
    queryFn: () => dataSharingApi.myOverview(),
  });

  const revoke = useMutation({
    mutationFn: (grantId: string) =>
      dataSharingApi.revokeGrant(grantId, {
        reason: "Patient revoked grant from Data Sharing Center",
      }),
    onSuccess: () => {
      setNotice("دسترسی اشتراک داده با موفقیت لغو شد.");
      void qc.invalidateQueries({ queryKey: consultationKeys.dataSharingMe });
    },
    onError: (err) => setNotice(describeConsultationError(err)),
  });

  const grants = overview.data?.grants ?? [];
  const requests = overview.data?.requests ?? [];

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <Header
        title="مدیریت دسترسی و رضایت داده‌ها"
        subtitle="کنترل کامل اشتراک‌گذاری پرونده‌ها و لغو فوری دسترسی"
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      {overview.isLoading ? (
        <LoadingState message="در حال دریافت وضعیت مجوزها..." />
      ) : overview.isError ? (
        <ErrorState
          message="دریافت اطلاعات دسترسی ممکن نشد."
          detail={describeConsultationError(overview.error)}
          onRetry={() => void overview.refetch()}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {notice ? (
            <Card variant="flat" padding="md">
              <AppText variant="bodySm" color="info" style={styles.rtlText}>
                {notice}
              </AppText>
            </Card>
          ) : null}

          <SectionHeader title={`درخواست‌های دسترسی (${requests.length})`} />
          {requests.map((r) => {
            const reqId = asString(r.request_id) ?? "";
            const caseId = asString(r.case_id) ?? "";
            const status = asString(r.status) ?? "";
            return (
              <Card key={reqId} variant="default" padding="md" style={styles.card}>
                <View style={styles.rowHeader}>
                  <Chip label={status} variant={status === "PENDING" ? "warning" : "neutral"} size="sm" />
                  <AppText variant="labelMd">{`پرونده ${caseId}`}</AppText>
                </View>
                <AppText variant="bodySm" color="secondary" style={styles.rtlText}>
                  {asString(r.purpose_description) ?? asString(r.purpose_code) ?? "—"}
                </AppText>
                <AppText variant="captionMd" color="info" style={styles.rtlText}>
                  {`بازه زمانی داده‌ها: ${formatRange(
                    r.time_range_from ?? r.requested_data_from,
                    r.time_range_to ?? r.requested_data_to,
                  )}`}
                </AppText>
                <Button
                  title="باز کردن پرونده برای تایید/رد"
                  variant="outline"
                  size="sm"
                  onPress={() =>
                    navigationRef.navigate(Routes.Consultation.CaseDetail, { caseId })
                  }
                />
              </Card>
            );
          })}

          <SectionHeader title={`مجوزهای صادرشده (${grants.length})`} />
          {grants.map((g) => {
            const grantId = asString(g.grant_id) ?? "";
            const status = asString(g.status) ?? "";
            const allowedTypes = g.allowed_data_types ?? g.granted_scopes;
            const scopes = Array.isArray(allowedTypes)
              ? allowedTypes.join("، ")
              : "";
            return (
              <Card key={grantId} variant="default" padding="md" style={styles.card}>
                <View style={styles.rowHeader}>
                  <Chip label={status} variant={status === "ACTIVE" ? "success" : "neutral"} size="sm" />
                  <AppText variant="labelMd">{`دامنه: ${scopes}`}</AppText>
                </View>
                <AppText variant="captionMd" color="secondary" style={styles.rtlText}>
                  {`بازه زمانی مجاز: ${formatRange(
                    g.time_range_from ?? g.data_from,
                    g.time_range_to ?? g.data_to,
                  )}`}
                </AppText>
                {status === "ACTIVE" ? (
                  <Button
                    title="لغو فوری دسترسی"
                    variant="destructive"
                    size="sm"
                    disabled={!isOnline || revoke.isPending}
                    onPress={() => revoke.mutate(grantId)}
                  />
                ) : null}
              </Card>
            );
          })}
        </ScrollView>
      )}
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    content: { padding: theme.spacing.lg, gap: theme.spacing.md },
    card: { gap: theme.spacing.xs },
    rowHeader: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    rtlText: { textAlign: "right" },
  });
