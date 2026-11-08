/**
 * Patient-side consolidated consultation lifecycle panel.
 *
 * All timing numbers come from the ACTIVE server policy (`/policy`); none is
 * hardcoded in UI copy. The 72-hour access verdict comes from the server.
 * End-request confirmation, appeal, four-axis survey and behaviour report are
 * real API mutations. No simulated success, no invented notification, no
 * medical/legal wording and no doctor flow is rendered.
 */

import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Dialog } from "@/src/components/ui/Dialog";
import { Input } from "@/src/components/ui/Input";
import { SectionHeader, UnavailableState } from "./primitives";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import {
  APPEAL_REASON_CODES,
  REPORT_REASON_CODES,
  consultationLifecycleApi,
  type AppealReasonCode,
  type CreateReportBody,
  type CreateSurveyBody,
  type LifecyclePolicy,
  type ReportReasonCode,
} from "@/src/lib/api/endpoints";
import { CONSULTATION_COPY } from "../copy";
import {
  APPEAL_REASON_LABELS,
  END_REASON_LABELS,
  REPORT_REASON_LABELS,
} from "../constants";
import { consultationKeys } from "../hooks/queryKeys";
import { describeConsultationError } from "../utils/consultationErrors";
import { formatCount, formatJalaliOrUndecided } from "../utils/format";
import { asBoolean, asNumber, asString } from "../utils/records";

type DialogKind = "appeal" | "survey" | "report" | null;

type Props = {
  caseId: string;
  reportedUserId?: string | null;
  caseStatus?: string | null;
};

function minutes(value: unknown): string {
  const n = asNumber(value);
  return n === null ? CONSULTATION_COPY.undecidedValue : `${formatCount(n)} دقیقه`;
}

function hours(value: unknown): string {
  const n = asNumber(value);
  return n === null ? CONSULTATION_COPY.undecidedValue : `${formatCount(n)} ساعت`;
}

function calendarDays(policy: LifecyclePolicy | undefined): string {
  if (!Array.isArray(policy?.settlement_calendar_days)) {
    return CONSULTATION_COPY.undecidedValue;
  }
  return policy.settlement_calendar_days
    .map((day) => formatCount(asNumber(day)))
    .join(" / ");
}

export function ConsultationLifecyclePanel({
  caseId,
  reportedUserId = null,
  caseStatus = null,
}: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const qc = useQueryClient();
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;

  const [dialog, setDialog] = useState<DialogKind>(null);
  const [appealReason, setAppealReason] = useState<AppealReasonCode>("NO_RESPONSE_IN_TIME");
  const [appealNote, setAppealNote] = useState("");
  const [reportReason, setReportReason] = useState<ReportReasonCode>("INSULT_OR_DISRESPECT");
  const [reportNote, setReportNote] = useState("");
  const [survey, setSurvey] = useState({
    overallRating: 5,
    responseSpeedRating: 5,
    behaviorRating: 5,
    usefulnessRating: 5,
    comment: "",
  });
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const policy = useQuery({
    queryKey: consultationKeys.lifecyclePolicy,
    queryFn: () => consultationLifecycleApi.policy(),
  });
  const access = useQuery({
    queryKey: consultationKeys.lifecycleAccess(caseId),
    queryFn: () => consultationLifecycleApi.access(caseId),
  });
  const endRequest = useQuery({
    queryKey: consultationKeys.caseEndRequest(caseId),
    queryFn: () => consultationLifecycleApi.endRequest(caseId),
  });

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: consultationKeys.all });
    void qc.invalidateQueries({ queryKey: consultationKeys.caseDetail(caseId) });
  };
  const onSuccess = () => {
    setActionError(null);
    setActionSuccess(CONSULTATION_COPY.lifecycleActionSuccess);
    setDialog(null);
    invalidate();
  };
  const onError = (error: unknown) => {
    setActionSuccess(null);
    setActionError(describeConsultationError(error, CONSULTATION_COPY.lifecycleActionError));
  };

  const respond = useMutation({
    mutationFn: (body: { endRequestId: string; response: "confirm" | "appeal"; appealReasonCode?: AppealReasonCode; note?: string }) =>
      consultationLifecycleApi.respondEnd(body.endRequestId, {
        response: body.response,
        appealReasonCode: body.appealReasonCode,
        note: body.note,
      }),
    onSuccess,
    onError,
  });

  const appeal = useMutation({
    mutationFn: (body: { caseId: string; reasonCode: AppealReasonCode; freeText?: string }) =>
      consultationLifecycleApi.createAppeal(body),
    onSuccess,
    onError,
  });

  const submitSurvey = useMutation({
    mutationFn: (body: CreateSurveyBody) => consultationLifecycleApi.createSurvey(body),
    onSuccess,
    onError,
  });

  const submitReport = useMutation({
    mutationFn: (body: CreateReportBody) => consultationLifecycleApi.createReport(body),
    onSuccess,
    onError,
  });

  const pendingEndId = asString(endRequest.data?.end_request_id);
  const pendingEndStatus = asString(endRequest.data?.status);
  const hasPendingEnd = Boolean(pendingEndId) && pendingEndStatus === "pending";
  const endReasonCode = asString(endRequest.data?.reason_code);
  const accessible = asBoolean(access.data?.accessible);
  const accessExpiresAt = asString(access.data?.access_expires_at);
  const doctorEnabled = asBoolean(policy.data?.doctor_enabled);
  const shareOpen = policy.data?.provider_platform_share === null || policy.data?.provider_platform_share === undefined;

  const busy =
    respond.isPending || appeal.isPending || submitSurvey.isPending || submitReport.isPending;

  return (
    <View testID="consultation-lifecycle-panel">
      <SectionHeader title={CONSULTATION_COPY.lifecycleHeading} />

      <Card variant="flat" padding="md" style={styles.card} testID="lifecycle-policy-card">
        <AppText variant="bodySm" color="secondary">
          {CONSULTATION_COPY.lifecycleServerTime}
        </AppText>
        {policy.isLoading ? (
          <AppText variant="bodySm" color="secondary">
            {CONSULTATION_COPY.loading}
          </AppText>
        ) : policy.isError ? (
          <UnavailableState
            title={CONSULTATION_COPY.errorTitle}
            message={describeConsultationError(policy.error)}
            icon="Clock"
          />
        ) : (
          <View style={styles.rows}>
            <KeyValue label={CONSULTATION_COPY.lifecycleAcceptanceWindow} value={minutes(policy.data?.acceptance_due_minutes)} />
            <KeyValue label={CONSULTATION_COPY.lifecycleResponseWindow} value={minutes(policy.data?.response_due_minutes)} />
            <KeyValue label={CONSULTATION_COPY.lifecycleChatWindow} value={hours(policy.data?.chat_duration_hours)} />
            <KeyValue label={CONSULTATION_COPY.lifecycleWarningWindow} value={minutes(policy.data?.chat_warning_minutes)} />
            <KeyValue label={CONSULTATION_COPY.lifecycleAccessWindow} value={hours(policy.data?.record_access_hours)} />
            <KeyValue label={CONSULTATION_COPY.lifecycleAppealWindow} value={hours(policy.data?.appeal_window_hours)} />
            <KeyValue label={CONSULTATION_COPY.lifecycleSettlementCalendar} value={calendarDays(policy.data)} />
          </View>
        )}
        <AppText variant="bodySm" color="secondary">
          {`${CONSULTATION_COPY.homeDoctorDisabled} ${CONSULTATION_COPY.lifecycleDoctorDisabled}`}
        </AppText>
        {shareOpen ? (
          <AppText variant="bodySm" color="secondary">
            {CONSULTATION_COPY.lifecycleShareOpen}
          </AppText>
        ) : null}
        {doctorEnabled === true ? (
          <AppText variant="bodySm" color="error">
            {CONSULTATION_COPY.errorUnavailable}
          </AppText>
        ) : null}
      </Card>

      <Card variant="flat" padding="md" style={styles.card} testID="lifecycle-access-card">
        <AppText variant="bodySm" color="secondary">
          {CONSULTATION_COPY.caseDetailTitle}
        </AppText>
        {access.isLoading ? (
          <AppText variant="bodySm" color="secondary">
            {CONSULTATION_COPY.loading}
          </AppText>
        ) : access.isError ? (
          <UnavailableState
            title={CONSULTATION_COPY.errorTitle}
            message={describeConsultationError(access.error)}
            icon="Eye"
          />
        ) : (
          <>
            <AppText variant="bodySm" color={accessible === false ? "error" : "primary"}>
              {accessible === null
                ? CONSULTATION_COPY.lifecycleAccessPending
                : accessible === true
                  ? CONSULTATION_COPY.lifecycleAccessOpen
                  : CONSULTATION_COPY.lifecycleAccessExpired}
            </AppText>
            <AppText variant="bodySm" color="secondary">
              {`${CONSULTATION_COPY.fileViewerTitle}: ${formatJalaliOrUndecided(accessExpiresAt)}`}
            </AppText>
            <AppText variant="bodySm" color="secondary">
              {`${CONSULTATION_COPY.caseStatus}: ${caseStatus ?? CONSULTATION_COPY.undecidedValue}`}
            </AppText>
          </>
        )}
      </Card>

      {hasPendingEnd && pendingEndId ? (
        <Card variant="flat" padding="md" style={styles.card} testID="lifecycle-end-request-card">
          <AppText variant="bodySm">{CONSULTATION_COPY.lifecycleEndRequestTitle}</AppText>
          <AppText variant="bodySm" color="secondary">
            {endReasonCode ? END_REASON_LABELS[endReasonCode] ?? endReasonCode : CONSULTATION_COPY.undecidedValue}
          </AppText>
          <View style={styles.actionRow}>
            <Button
              title={CONSULTATION_COPY.lifecycleEndRequestConfirm}
              variant="primary"
              size="sm"
              disabled={!isOnline || busy}
              loading={respond.isPending}
              onPress={() => respond.mutate({ endRequestId: pendingEndId, response: "confirm" })}
              testID="lifecycle-confirm-end"
            />
            <Button
              title={CONSULTATION_COPY.lifecycleEndRequestAppeal}
              variant="outline"
              size="sm"
              disabled={!isOnline || busy}
              onPress={() => setDialog("appeal")}
              testID="lifecycle-appeal-end"
            />
          </View>
        </Card>
      ) : null}

      <View style={styles.actionRow}>
        <Button
          title={CONSULTATION_COPY.lifecycleAppealTitle}
          variant="outline"
          size="sm"
          disabled={!isOnline || busy}
          onPress={() => setDialog("appeal")}
          testID="lifecycle-open-appeal"
        />
        <Button
          title={CONSULTATION_COPY.lifecycleSurveyTitle}
          variant="outline"
          size="sm"
          disabled={!isOnline || busy}
          onPress={() => setDialog("survey")}
          testID="lifecycle-open-survey"
        />
        <Button
          title={CONSULTATION_COPY.lifecycleReportTitle}
          variant="outline"
          size="sm"
          disabled={!isOnline || busy}
          onPress={() => setDialog("report")}
          testID="lifecycle-open-report"
        />
      </View>

      {actionError ? (
        <Card variant="flat" padding="md" style={styles.errorCard} testID="lifecycle-action-error">
          <AppText variant="bodySm" color="error">{actionError}</AppText>
        </Card>
      ) : null}
      {actionSuccess ? (
        <Card variant="flat" padding="md" style={styles.card} testID="lifecycle-action-success">
          <AppText variant="bodySm" color="success">{actionSuccess}</AppText>
        </Card>
      ) : null}

      <Dialog visible={dialog === "appeal"} onClose={() => setDialog(null)} title={CONSULTATION_COPY.lifecycleAppealTitle}>
        <View style={styles.dialogBody}>
          <AppText variant="bodySm" color="secondary">{CONSULTATION_COPY.lifecycleAppealReason}</AppText>
          <View style={styles.reasonRow}>
            {APPEAL_REASON_CODES.map((code) => (
              <Button
                key={code}
                title={APPEAL_REASON_LABELS[code] ?? code}
                variant={appealReason === code ? "primary" : "outline"}
                size="sm"
                onPress={() => setAppealReason(code)}
                testID={`lifecycle-appeal-reason-${code}`}
              />
            ))}
          </View>
          <Input
            label={CONSULTATION_COPY.lifecycleAppealNote}
            value={appealNote}
            onChangeText={setAppealNote}
            multiline
            testID="lifecycle-appeal-note"
          />
          <Button
            title={CONSULTATION_COPY.lifecycleAppealSubmit}
            variant="primary"
            disabled={!isOnline || busy}
            loading={appeal.isPending || respond.isPending}
            onPress={() => {
              if (hasPendingEnd && pendingEndId) {
                respond.mutate({
                  endRequestId: pendingEndId,
                  response: "appeal",
                  appealReasonCode: appealReason,
                  note: appealNote.trim() || undefined,
                });
              } else {
                appeal.mutate({
                  caseId,
                  reasonCode: appealReason,
                  freeText: appealNote.trim() || undefined,
                });
              }
            }}
            testID="lifecycle-submit-appeal"
          />
          <Button title={CONSULTATION_COPY.back} variant="ghost" onPress={() => setDialog(null)} />
        </View>
      </Dialog>

      <Dialog visible={dialog === "survey"} onClose={() => setDialog(null)} title={CONSULTATION_COPY.lifecycleSurveyTitle}>
        <View style={styles.dialogBody}>
          <RatingInput label={CONSULTATION_COPY.lifecycleSurveyOverall} value={survey.overallRating} onChange={(v) => setSurvey((s) => ({ ...s, overallRating: v }))} testID="lifecycle-survey-overall" />
          <RatingInput label={CONSULTATION_COPY.lifecycleSurveySpeed} value={survey.responseSpeedRating} onChange={(v) => setSurvey((s) => ({ ...s, responseSpeedRating: v }))} testID="lifecycle-survey-speed" />
          <RatingInput label={CONSULTATION_COPY.lifecycleSurveyBehavior} value={survey.behaviorRating} onChange={(v) => setSurvey((s) => ({ ...s, behaviorRating: v }))} testID="lifecycle-survey-behavior" />
          <RatingInput label={CONSULTATION_COPY.lifecycleSurveyUsefulness} value={survey.usefulnessRating} onChange={(v) => setSurvey((s) => ({ ...s, usefulnessRating: v }))} testID="lifecycle-survey-usefulness" />
          <Input
            label={CONSULTATION_COPY.lifecycleSurveyComment}
            value={survey.comment}
            onChangeText={(v) => setSurvey((s) => ({ ...s, comment: v }))}
            multiline
            testID="lifecycle-survey-comment"
          />
          <Button
            title={CONSULTATION_COPY.lifecycleSurveySubmit}
            variant="primary"
            disabled={!isOnline || busy}
            loading={submitSurvey.isPending}
            onPress={() =>
              submitSurvey.mutate({
                caseId,
                overallRating: survey.overallRating,
                responseSpeedRating: survey.responseSpeedRating,
                behaviorRating: survey.behaviorRating,
                usefulnessRating: survey.usefulnessRating,
                comment: survey.comment.trim() || undefined,
              })
            }
            testID="lifecycle-submit-survey"
          />
          <Button title={CONSULTATION_COPY.back} variant="ghost" onPress={() => setDialog(null)} />
        </View>
      </Dialog>

      <Dialog visible={dialog === "report"} onClose={() => setDialog(null)} title={CONSULTATION_COPY.lifecycleReportTitle}>
        <View style={styles.dialogBody}>
          <AppText variant="bodySm" color="secondary">{CONSULTATION_COPY.lifecycleReportReason}</AppText>
          <View style={styles.reasonRow}>
            {REPORT_REASON_CODES.map((code) => (
              <Button
                key={code}
                title={REPORT_REASON_LABELS[code] ?? code}
                variant={reportReason === code ? "primary" : "outline"}
                size="sm"
                onPress={() => setReportReason(code)}
                testID={`lifecycle-report-reason-${code}`}
              />
            ))}
          </View>
          <Input
            label={CONSULTATION_COPY.lifecycleReportNote}
            value={reportNote}
            onChangeText={setReportNote}
            multiline
            testID="lifecycle-report-note"
          />
          {!reportedUserId ? (
            <AppText variant="bodySm" color="error">{CONSULTATION_COPY.assignmentMissing}</AppText>
          ) : null}
          <Button
            title={CONSULTATION_COPY.lifecycleReportSubmit}
            variant="primary"
            disabled={!isOnline || busy || !reportedUserId}
            loading={submitReport.isPending}
            onPress={() =>
              reportedUserId &&
              submitReport.mutate({
                caseId,
                reportedUserId,
                reasonCode: reportReason,
                freeText: reportNote.trim() || undefined,
              })
            }
            testID="lifecycle-submit-report"
          />
          <Button title={CONSULTATION_COPY.back} variant="ghost" onPress={() => setDialog(null)} />
        </View>
      </Dialog>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: { marginBottom: theme.spacing[12] },
    errorCard: { marginBottom: theme.spacing[12], borderColor: theme.colors.border.error },
    rows: { gap: theme.spacing[8], marginVertical: theme.spacing[8] },
    keyValueRow: { flexDirection: "row-reverse", justifyContent: "space-between", gap: theme.spacing[8] },
    actionRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing[8], marginBottom: theme.spacing[12] },
    dialogBody: { gap: theme.spacing[12] },
    reasonRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing[8] },
  });
}

function KeyValue({ label, value }: { label: string; value: string }) {
  const styles = makeStyles(useAppTheme());
  return (
    <View style={styles.keyValueRow}>
      <AppText variant="bodySm" color="secondary">{label}</AppText>
      <AppText variant="bodySm">{value}</AppText>
    </View>
  );
}

function RatingInput({
  label,
  value,
  onChange,
  testID,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  testID: string;
}) {
  return (
    <Input
      label={label}
      value={String(value)}
      onChangeText={(text) => {
        const parsed = Number(text);
        if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 5) onChange(parsed);
      }}
      keyboardType="numeric"
      testID={testID}
    />
  );
}

