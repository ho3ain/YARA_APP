/**
 * Consultation-bound Patient Data Sharing Consent & Immediate Revocation Panel.
 * Rendered inside `ConsultationCaseDetailScreen`:
 *  - Shows pending provider data access requests with exact scope, purpose & duration
 *  - Allows explicit APPROVE, PARTIALLY_APPROVED (granular scope toggles), or REJECT
 *  - Allows immediate REVOKE on any ACTIVE grant
 */

import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  dataSharingApi,
  type ConsentDecision,
  type DataScopeType,
} from "@/src/lib/api/endpoints";

import { consultationKeys } from "../hooks/queryKeys";
import { describeConsultationError } from "../utils/consultationErrors";
import { formatJalaliOrUndecided } from "../utils/format";
import { asString } from "../utils/records";
import { SectionHeader } from "./primitives";

function formatDataTimeRange(fromVal: unknown, toVal: unknown): string {
  const from = asString(fromVal);
  const to = asString(toVal);
  if (!from && !to) {
    return "کل سوابق موجود (بدون محدودیت تاریخ شروع/پایان)";
  }
  const fromLbl = from ? formatJalaliOrUndecided(from) : "ابتدای سوابق";
  const toLbl = to ? formatJalaliOrUndecided(to) : "اکنون";
  return `از ${fromLbl} تا ${toLbl}`;
}

const SCOPE_LABELS: Record<DataScopeType, string> = {
  MEDICATIONS: "فهرست داروهای من",
  MEDICATION_ADHERENCE: "پایبندی مصرف دارو",
  PRESCRIPTIONS: "نسخه‌های قبلی",
  LAB_RESULTS: "نتایج آزمایش‌ها",
  HEALTH_OBSERVATIONS: "مشاهدات و علائم سلامت",
  CLINICAL_HISTORY: "سوابق و پاسخ‌های بالینی",
  ATTACHMENTS: "مدارک و پیوست‌ها",
};

type Props = {
  caseId: string;
  isOnline: boolean;
};

export function CaseDataSharingSection({ caseId, isOnline }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const qc = useQueryClient();
  const [selectedScopesByReq, setSelectedScopesByReq] = useState<
    Record<string, DataScopeType[]>
  >({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const sharing = useQuery({
    queryKey: consultationKeys.caseDataSharing(caseId),
    queryFn: () => dataSharingApi.caseState(caseId),
    enabled: Boolean(caseId),
    retry: false,
  });

  const decide = useMutation({
    mutationFn: (vars: {
      requestId: string;
      decision: ConsentDecision;
      approved_data_types?: DataScopeType[];
    }) =>
      dataSharingApi.decideRequest(caseId, vars.requestId, {
        decision: vars.decision,
        approved_data_types: vars.approved_data_types,
      }),
    onSuccess: (_, vars) => {
      setErrorMessage(null);
      setStatusMessage(
        vars.decision === "REJECT"
          ? "درخواست دسترسی با ثبت رد صریح بسته شد."
          : "رضایت محدود و زمان‌دار شما ثبت شد.",
      );
      void qc.invalidateQueries({
        queryKey: consultationKeys.caseDataSharing(caseId),
      });
      void qc.invalidateQueries({ queryKey: consultationKeys.dataSharingMe });
    },
    onError: (err) => setErrorMessage(describeConsultationError(err)),
  });

  const revoke = useMutation({
    mutationFn: (grantId: string) =>
      dataSharingApi.revokeGrant(grantId, {
        reason: "Revoked by patient from consultation detail",
      }),
    onSuccess: () => {
      setErrorMessage(null);
      setStatusMessage("دسترسی متخصص فوراً لغو شد.");
      void qc.invalidateQueries({
        queryKey: consultationKeys.caseDataSharing(caseId),
      });
      void qc.invalidateQueries({ queryKey: consultationKeys.dataSharingMe });
    },
    onError: (err) => setErrorMessage(describeConsultationError(err)),
  });

  const requests = Array.isArray(sharing.data?.requests)
    ? sharing.data.requests
    : [];
  const grants = Array.isArray(sharing.data?.grants) ? sharing.data.grants : [];

  return (
    <View style={styles.section} testID="case-data-sharing-section">
      <SectionHeader
        title="رضایت اشتراک داده بالینی"
        caption="متخصص فقط با تایید صریح شما و صرفاً در دامنه مجاز به داده‌های این پرونده دسترسی دارد."
      />

      {statusMessage ? (
        <Card variant="flat" padding="md">
          <AppText variant="bodySm" color="success">
            {statusMessage}
          </AppText>
        </Card>
      ) : null}

      {errorMessage ? (
        <Card variant="flat" padding="md">
          <AppText variant="bodySm" color="error">
            {errorMessage}
          </AppText>
        </Card>
      ) : null}

      {requests.length === 0 && grants.length === 0 ? (
        <Card variant="flat" padding="md">
          <AppText variant="bodySm" color="secondary">
            درخواست اشتراک‌گذاری داده‌ای برای این پرونده ثبت نشده است.
          </AppText>
        </Card>
      ) : null}

      {requests.map((req) => {
        const reqId = asString(req.request_id) ?? "";
        const status = asString(req.status) ?? "PENDING";
        const rawTypes = req.requested_data_types ?? req.requested_scopes;
        const scopes = Array.isArray(rawTypes)
          ? (rawTypes as DataScopeType[])
          : [];
        const selected = selectedScopesByReq[reqId] ?? scopes;

        return (
          <Card
            key={reqId}
            variant="default"
            padding="md"
            style={styles.card}
            testID={`data-request-card-${reqId}`}
          >
            <View style={styles.rowHeader}>
              <Chip
                label={status === "PENDING" ? "در انتظار تایید شما" : status}
                variant={status === "PENDING" ? "warning" : "neutral"}
                size="sm"
              />
              <AppText variant="labelMd" weight="semibold">
                درخواست دسترسی متخصص
              </AppText>
            </View>
            <AppText variant="bodySm" color="secondary" style={styles.rtlText}>
              {`دلیل بالینی: ${asString(req.purpose_description) ?? asString(req.purpose_code) ?? "—"}`}
            </AppText>
            <AppText variant="captionMd" color="tertiary" style={styles.rtlText}>
              {`مدت دسترسی: ${String(req.requested_duration_hours ?? 24)} ساعت`}
            </AppText>
            <AppText variant="captionMd" color="info" style={styles.rtlText}>
              {`بازه زمانی داده‌ها: ${formatDataTimeRange(
                req.time_range_from ?? req.requested_data_from,
                req.time_range_to ?? req.requested_data_to,
              )}`}
            </AppText>

            <View style={styles.chips}>
              {scopes.map((sc) => {
                const active = selected.includes(sc);
                return (
                  <Chip
                    key={sc}
                    label={SCOPE_LABELS[sc] ?? sc}
                    variant={active ? "info" : "neutral"}
                    size="sm"
                    onPress={
                      status === "PENDING"
                        ? () =>
                            setSelectedScopesByReq((prev) => {
                              const current = prev[reqId] ?? scopes;
                              const next = current.includes(sc)
                                ? current.filter((x) => x !== sc)
                                : [...current, sc];
                              return { ...prev, [reqId]: next };
                            })
                        : undefined
                    }
                  />
                );
              })}
            </View>

            {status === "PENDING" ? (
              <View style={styles.actions}>
                <Button
                  title="موافقت با دامنه‌های انتخابی"
                  size="sm"
                  disabled={!isOnline || decide.isPending || selected.length === 0}
                  onPress={() =>
                    decide.mutate({
                      requestId: reqId,
                      decision:
                        selected.length === scopes.length
                          ? "APPROVE"
                          : "PARTIALLY_APPROVED",
                      approved_data_types: selected,
                    })
                  }
                  testID={`approve-request-${reqId}`}
                />
                <Button
                  title="رد درخواست"
                  variant="destructive"
                  size="sm"
                  disabled={!isOnline || decide.isPending}
                  onPress={() =>
                    decide.mutate({ requestId: reqId, decision: "REJECT" })
                  }
                  testID={`reject-request-${reqId}`}
                />
              </View>
            ) : null}
          </Card>
        );
      })}

      {grants.map((grant) => {
        const grantId = asString(grant.grant_id) ?? "";
        const status = asString(grant.status) ?? "";
        const rawAllowed = grant.allowed_data_types ?? grant.granted_scopes;
        const scopes = Array.isArray(rawAllowed)
          ? (rawAllowed as DataScopeType[])
          : [];
        return (
          <Card
            key={grantId}
            variant="default"
            padding="md"
            style={styles.card}
            testID={`data-grant-card-${grantId}`}
          >
            <View style={styles.rowHeader}>
              <Chip
                label={status === "ACTIVE" ? "مجوز فعال" : status}
                variant={status === "ACTIVE" ? "success" : "neutral"}
                size="sm"
              />
              <AppText variant="labelMd" weight="semibold">
                دسترسی صادرشده
              </AppText>
            </View>
            <AppText variant="bodySm" color="secondary" style={styles.rtlText}>
              {`محدوده مجاز: ${scopes.map((s) => SCOPE_LABELS[s] ?? s).join("، ")}`}
            </AppText>
            <AppText variant="captionMd" color="tertiary" style={styles.rtlText}>
              {`بازه زمانی داده‌های مجاز: ${formatDataTimeRange(
                grant.time_range_from ?? grant.data_from,
                grant.time_range_to ?? grant.data_to,
              )}`}
            </AppText>
            {status === "ACTIVE" ? (
              <Button
                title="لغو فوری دسترسی"
                variant="destructive"
                size="sm"
                disabled={!isOnline || revoke.isPending}
                onPress={() => revoke.mutate(grantId)}
                testID={`revoke-grant-${grantId}`}
              />
            ) : null}
          </Card>
        );
      })}
    </View>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    section: { gap: theme.spacing.sm },
    card: { gap: theme.spacing.xs },
    rowHeader: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    rtlText: { textAlign: "right" },
    chips: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.xs },
    actions: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },
  });
