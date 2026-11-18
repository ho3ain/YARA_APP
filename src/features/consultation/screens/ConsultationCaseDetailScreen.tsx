/**
 * Case detail — the single place where all patient-side case operations live.
 *
 * Reads are server-confirmed only. Writes are explicit user actions with a
 * fresh Idempotency-Key. Terminal cases cannot send messages. The secure
 * file viewer explains its own blocked state instead of pretending to work.
 * No health-record / realtime / voice / video affordance exists.
 */

import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";
import { useAuthStore } from "@/src/app/state/authStore";
import { newIdempotencyKey } from "@/src/lib/api/endpoints/support";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Dialog } from "@/src/components/ui/Dialog";
import { Input } from "@/src/components/ui/Input";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { consultationLifecycleApi } from "@/src/lib/api/endpoints";
import type { PaymentMethod } from "@/src/lib/api/endpoints";

import { CONSULTATION_COPY } from "../copy";
import {
  useCancelCaseMutation,
  useCaseAssignment,
  useCaseFeedbackMutation,
  useCaseMessages,
  useCasePayment,
  useCaseQuota,
  useCaseRefund,
  useCaseTimeline,
  useConsultationCaseDetail,
  useConsultationEntitlements,
  useConsumeCaseQuotaMutation,
  useCreateOrderMutation,
  useUpdateCaseMutation,
  useFollowUpReplyMutation,
  useSendCaseMessageMutation,
  useServicePricing,
  useSubmitCaseMutation,
} from "../hooks";
import {
  casePriorityLabel,
  isMessageWritable,
  isTerminalCaseStatus,
  buildPaymentMethodOptions,
} from "../utils/guards";
import { describeConsultationError } from "../utils/consultationErrors";
import { asNumber, asRecord, asString, asRecords } from "../utils/records";
import { formatCount, formatJalaliOrUndecided, formatMinorAsToman } from "../utils/format";
import { CaseStatusChip } from "../components/CaseStatusChip";
import { KeyValueRow, SectionHeader, UnavailableState } from "../components/primitives";
import { PaymentMethodSelector } from "../components/PaymentMethodSelector";
import { ConsultationSyncStatusChip } from "../components/ConsultationSyncStatusChip";
import { ConsultationLifecyclePanel } from "../components/ConsultationLifecyclePanel";
import { CaseDataSharingSection } from "../components/CaseDataSharingSection";
import { CaseAttachmentUploadCard } from "../components/CaseAttachmentUploadCard";
import { CaseSafetyFollowupSection } from "../components/CaseSafetyFollowupSection";

type Props = { route: { params: { caseId: string } } };

export function ConsultationCaseDetailScreen({ route }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;
  const caseId = route.params.caseId;
  const ownerUserId = useAuthStore((state) => state.user?.user_id) ?? null;

  const [message, setMessage] = useState("");
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);
  const [rating, setRating] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const detail = useConsultationCaseDetail(caseId);
  const messages = useCaseMessages(caseId);
  const timeline = useCaseTimeline(caseId);
  const assignment = useCaseAssignment(caseId);
  const payment = useCasePayment(caseId);
  const refund = useCaseRefund(caseId);
  const quota = useCaseQuota(caseId);
  const entitlements = useConsultationEntitlements();
  const pricing = useServicePricing();

  const sendMessage = useSendCaseMessageMutation(caseId);
  const followUp = useFollowUpReplyMutation(caseId);
  const feedback = useCaseFeedbackMutation(caseId);
  const cancel = useCancelCaseMutation(caseId);
  const submit = useSubmitCaseMutation();
  const createOrder = useCreateOrderMutation();
  const updateCase = useUpdateCaseMutation(caseId);
  const consumeQuota = useConsumeCaseQuotaMutation(caseId);
  const [draftQuestion, setDraftQuestion] = useState("");

  const priceMinor = asNumber(asRecord(pricing.data)?.amount_minor);
  const methodOptions = buildPaymentMethodOptions(entitlements.data, priceMinor);
  const row = asRecord(detail.data);
  const status = asString(row?.status);
  const terminal = isTerminalCaseStatus(status);
  const writable = isMessageWritable(status);
  const canWrite = isOnline && !terminal && writable;
  const canQueueMessage =
    !isOnline && !terminal && writable && message.trim().length > 0;

  const queueMessage = () => {
    if (!ownerUserId || !canQueueMessage) return;
    useOfflineQueue.getState().addOperation({
      ownerUserId,
      action: "SEND_CONSULTATION_MESSAGE",
      payload: { caseId, content: message.trim(), kind: "message" },
      idempotencyKey: newIdempotencyKey(),
    });
    setMessage("");
    setActionError(null);
  };

  const run = (fn: () => Promise<unknown>) => {
    setActionError(null);
    void fn().catch((error: unknown) => setActionError(describeConsultationError(error)));
  };

  const messageRows = asRecords(messages.data?.items);
  const timelineRows = asRecords(timeline.data?.items);

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <Header
        title={CONSULTATION_COPY.caseDetailTitle}
        subtitle={`${CONSULTATION_COPY.caseNumber}: ${asString(row?.case_number) ?? caseId}`}
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      {detail.isLoading && !row ? (
        <LoadingState message={CONSULTATION_COPY.loading} />
      ) : detail.isError && !row ? (
        <ErrorState
          message={CONSULTATION_COPY.casesLoadError}
          detail={describeConsultationError(detail.error)}
          onRetry={() => void detail.refetch()}
          retryLabel={CONSULTATION_COPY.retry}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Card variant="default" padding="lg" style={styles.card}>
            <View style={styles.statusRow}>
              <CaseStatusChip status={status} />
              <AppText variant="bodySm" color="secondary">
                {`اولویت: ${casePriorityLabel(asString(row?.priority))}`}
              </AppText>
            </View>
            <KeyValueRow label="تاریخ ایجاد" value={formatJalaliOrUndecided(asString(row?.created_at))} />
            <KeyValueRow
              label={CONSULTATION_COPY.caseAssignment}
              value={asString(asRecord(assignment.data)?.status) ?? CONSULTATION_COPY.undecidedValue}
            />
            <KeyValueRow
              label={CONSULTATION_COPY.casePayment}
              value={asString(asRecord(payment.data)?.status) ?? CONSULTATION_COPY.undecidedValue}
            />
            <KeyValueRow
              label={CONSULTATION_COPY.caseRefund}
              value={asString(asRecord(refund.data)?.status) ?? CONSULTATION_COPY.undecidedValue}
            />
            {quota.data ? (
              <KeyValueRow
                label={CONSULTATION_COPY.entitlementProQuota}
                value={formatCount(quota.data.remaining_quota)}
              />
            ) : null}
          </Card>

          {status === "draft" ? (
            <Card variant="default" padding="lg" style={styles.card}>
              <AppText variant="labelLg" weight="semibold" style={styles.hint}>
                ویرایش پرسش پیشنویس
              </AppText>
              <Input
                label="پرسش"
                value={draftQuestion}
                onChangeText={setDraftQuestion}
                placeholder={CONSULTATION_COPY.questionPlaceholder}
                multiline
                numberOfLines={3}
                maxLength={8000}
                testID="case-edit-question-input"
              />
              <Button
                title="ذخیره تغییرات"
                variant="outline"
                size="sm"
                disabled={draftQuestion.trim().length === 0 || updateCase.isPending}
                onPress={() =>
                  run(() => updateCase.mutateAsync({ question: draftQuestion.trim() }))
                }
                testID="case-edit-question-save"
              />
            </Card>
          ) : null}

          {quota.data?.eligible ? (
            <Button
              title="استفاده از یک واحد سهمیهٔ Pro"
              variant="outline"
              size="sm"
              disabled={!isOnline || consumeQuota.isPending}
              onPress={() => run(() => consumeQuota.mutateAsync())}
              testID="case-consume-quota"
            />
          ) : null}

          <SectionHeader title="مسیر پرداخت قدیمی" />
          <UnavailableState
            title="غیرفعال تا تأمین درگاه پرداخت"
            message="مسیرهای قدیمی پرداخت و تأیید آن به امضای درگاه نیاز دارند؛ پرداخت کانونی از مسیر «ثبت سفارش» انجام میشود تا سهمیهای دوبار مصرف نشود."
            icon="CreditCard"
          />

          {terminal ? (
            <UnavailableState
              title={CONSULTATION_COPY.caseTerminalNote}
              message="دسترسی داروساز به فایلهای این پرونده نیز قطع شده است."
              icon="Lock"
            />
          ) : null}

          {status === "draft" || status === "awaiting_payment" ? (
            <>
              <SectionHeader title={CONSULTATION_COPY.paymentHeading} />
              <PaymentMethodSelector
                options={methodOptions}
                selected={method}
                onSelect={setMethod}
                disabled={!isOnline || createOrder.isPending}
              />
              <View style={styles.actionRow}>
                <Button
                  title="ثبت سفارش"
                  variant="outline"
                  size="sm"
                  disabled={!isOnline || !method || createOrder.isPending}
                  onPress={() =>
                    run(() =>
                      createOrder.mutateAsync({
                        caseId,
                        method: method as PaymentMethod,
                        serviceTypeKey: "pharmacist",
                      }),
                    )
                  }
                  testID="case-create-order"
                />
                <Button
                  title="ارسال پرونده"
                  size="sm"
                  disabled={!isOnline || submit.isPending}
                  onPress={() => run(() => submit.mutateAsync(caseId))}
                  testID="case-submit"
                />
              </View>
              <AppText variant="captionMd" color="tertiary" style={styles.hint}>
                {`${CONSULTATION_COPY.priceLabel}: ${formatMinorAsToman(priceMinor)}`}
              </AppText>
            </>
          ) : null}

          <SectionHeader title={CONSULTATION_COPY.caseMessages} />
          {messages.isLoading && messageRows.length === 0 ? (
            <LoadingState message={CONSULTATION_COPY.loading} />
          ) : messages.isError && messageRows.length === 0 ? (
            <ErrorState
              message="دریافت پیامها ناموفق بود"
              detail={describeConsultationError(messages.error)}
              onRetry={() => void messages.refetch()}
            />
          ) : messageRows.length === 0 ? (
            <EmptyState icon="MessageCircle" title={CONSULTATION_COPY.caseNoMessages} />
          ) : (
            <View style={styles.messages} testID="case-messages-list">
              {messageRows.map((item, index) => {
                const content = asString(item.content);
                const role = asString(item.sender_role);
                return (
                  <Card key={asString(item.message_id) ?? `m-${index}`} variant="flat" padding="sm" style={styles.message}>
                    <AppText variant="captionMd" color="secondary">
                      {role ?? "—"}
                    </AppText>
                    {content ? (
                      <AppText variant="bodyMd" style={styles.messageBody}>
                        {content}
                      </AppText>
                    ) : (
                      <AppText variant="bodySm" color="tertiary">
                        {CONSULTATION_COPY.undecidedValue}
                      </AppText>
                    )}
                  </Card>
                );
              })}
            </View>
          )}

          <Input
            label={CONSULTATION_COPY.caseMessages}
            value={message}
            onChangeText={setMessage}
            placeholder={CONSULTATION_COPY.caseMessagePlaceholder}
            multiline
            numberOfLines={3}
            maxLength={8000}
            editable={canWrite}
            testID="case-message-input"
          />
          <View style={styles.actionRow}>
            <Button
              title={CONSULTATION_COPY.caseSend}
              size="sm"
              disabled={!canWrite || message.trim().length === 0 || sendMessage.isPending}
              onPress={() =>
                run(async () => {
                  await sendMessage.mutateAsync(message.trim());
                  setMessage("");
                })
              }
              testID="case-send-message"
            />
            <Button
              title={CONSULTATION_COPY.caseReplyFollowUp}
              variant="outline"
              size="sm"
              disabled={!canWrite || message.trim().length === 0 || followUp.isPending}
              onPress={() =>
                run(async () => {
                  await followUp.mutateAsync(message.trim());
                  setMessage("");
                })
              }
              testID="case-reply-followup"
            />
          </View>
          <ConsultationSyncStatusChip action="SEND_CONSULTATION_MESSAGE" />
          {!isOnline && canQueueMessage ? (
            <Button
              title={CONSULTATION_COPY.queueMessageOfflineAction}
              variant="outline"
              size="sm"
              onPress={queueMessage}
              testID="case-queue-message"
            />
          ) : null}
          {!canWrite ? (
            <AppText variant="captionMd" color="secondary" style={styles.hint}>
              {isOnline ? CONSULTATION_COPY.caseTerminalNote : CONSULTATION_COPY.caseReadOnlyOffline}
            </AppText>
          ) : null}

          <SectionHeader title={CONSULTATION_COPY.caseTimeline} />
          {timelineRows.length === 0 ? (
            <AppText variant="bodySm" color="secondary">
              {CONSULTATION_COPY.undecidedValue}
            </AppText>
          ) : (
            <View style={styles.timeline}>
              {timelineRows.map((item, index) => (
                <View key={asString(item.event_id) ?? `t-${index}`} style={styles.timelineRow}>
                  <AppIcon name="Clock" size={theme.icons.xs} color={theme.colors.text.tertiary} />
                  <AppText variant="captionMd" color="secondary" style={styles.timelineText}>
                    {asString(item.event_type) ?? asString(item.event) ?? "—"}
                  </AppText>
                </View>
              ))}
            </View>
          )}

          {/* Consultation Room & Clinical Actions Suite */}
          <SectionHeader title="اتاق مشاوره و ارتباط بالینی" />
          <Card variant="default" padding="md" style={{ gap: theme.spacing.sm }}>
            <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.xs }}>
              <Button
                title="ورود به گفتگوی متنی (چت)"
                size="sm"
                variant="primary"
                leftIcon="MessageSquare"
                onPress={() =>
                  navigationRef.navigate(Routes.Consultation.Chat, {
                    conversationId: caseId,
                    caseId,
                    isClosed: isTerminalCaseStatus(status),
                  })
                }
              />
              <Button
                title="تماس صوتی امن"
                size="sm"
                variant="outline"
                leftIcon="Phone"
                onPress={() =>
                  navigationRef.navigate(Routes.Consultation.Call, {
                    serviceCaseId: caseId,
                    callType: "AUDIO",
                  })
                }
              />
              <Button
                title="تماس تصویری"
                size="sm"
                variant="outline"
                leftIcon="Video"
                onPress={() =>
                  navigationRef.navigate(Routes.Consultation.Call, {
                    serviceCaseId: caseId,
                    callType: "VIDEO",
                  })
                }
              />
            </View>
            <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.border.secondary, paddingTop: theme.spacing.xs }}>
              <Button
                title="پرونده بالینی و تشخیص"
                size="sm"
                variant="ghost"
                leftIcon="FileText"
                onPress={() =>
                  navigationRef.navigate(Routes.Consultation.ClinicalRecord, {
                    recordId: caseId,
                    isProvider: false,
                  })
                }
              />
              <Button
                title="مدارک و پیوست‌ها"
                size="sm"
                variant="ghost"
                leftIcon="Paperclip"
                onPress={() =>
                  navigationRef.navigate(Routes.Consultation.Attachment, {
                    caseId,
                  })
                }
              />
              <Button
                title="ارجاع به متخصص"
                size="sm"
                variant="ghost"
                leftIcon="Share2"
                onPress={() =>
                  navigationRef.navigate(Routes.Consultation.Referral, {
                    caseId,
                  })
                }
              />
              <Button
                title="برنامه پیگیری"
                size="sm"
                variant="ghost"
                leftIcon="Calendar"
                onPress={() =>
                  navigationRef.navigate(Routes.Consultation.FollowUp, {
                    serviceCaseId: caseId,
                  })
                }
              />
            </View>
          </Card>

          <SectionHeader title={CONSULTATION_COPY.fileViewerTitle} />
          <UnavailableState
            title={CONSULTATION_COPY.fileViewerTtlMissing}
            message={`${CONSULTATION_COPY.fileViewerNote} ${CONSULTATION_COPY.fileViewerNoDownload} ${CONSULTATION_COPY.fileViewerNoScreenshotClaim}`}
            icon="Eye"
          />
          <Button
            title={CONSULTATION_COPY.fileViewerTitle}
            variant="outline"
            size="sm"
            leftIcon="Eye"
            onPress={() =>
              navigationRef.navigate(Routes.Consultation.SecureViewer, {
                caseId,
                attachmentId: undefined,
                mimeType: undefined,
              })
            }
            testID="case-open-secure-viewer"
          />

          <CaseAttachmentUploadCard caseId={caseId} isOnline={isOnline} />

          <CaseDataSharingSection caseId={caseId} isOnline={isOnline} />

          <ConsultationLifecyclePanel
            caseId={caseId}
            reportedUserId={asString(row?.assigned_provider_user_id)}
            caseStatus={status}
          />

          <CaseSafetyFollowupSection caseId={caseId} isOnline={isOnline} />

          <SectionHeader title={CONSULTATION_COPY.caseFeedback} />
          <View style={styles.actionRow}>
            <Button
              title={CONSULTATION_COPY.caseRateTitle}
              variant="outline"
              size="sm"
              leftIcon="Star"
              disabled={!isOnline || feedback.isPending}
              onPress={() => setRateOpen(true)}
              testID="case-open-rate"
            />
            <Button
              title={CONSULTATION_COPY.caseCancel}
              variant="destructive"
              size="sm"
              disabled={!isOnline || cancel.isPending}
              onPress={() => setCancelOpen(true)}
              testID="case-open-cancel"
            />
          </View>

          {actionError ? (
            <Card variant="flat" padding="md" style={styles.errorCard} testID="case-action-error">
              <AppText variant="bodySm" color="error">
                {actionError}
              </AppText>
            </Card>
          ) : null}
        </ScrollView>
      )}

      <Dialog visible={cancelOpen} onClose={() => setCancelOpen(false)} title={CONSULTATION_COPY.caseCancelConfirmTitle}>
        <View style={styles.dialogBody}>
          <AppText variant="bodySm" color="secondary">
            {CONSULTATION_COPY.caseCancelConfirmBody}
          </AppText>
          <Button
            title={CONSULTATION_COPY.caseCancelConfirmAction}
            variant="destructive"
            onPress={() => {
              setCancelOpen(false);
              run(() =>
                status === "awaiting_assignment"
                  ? consultationLifecycleApi.cancelBeforeAcceptance(caseId)
                  : cancel.mutateAsync(undefined),
              );
            }}
            testID="case-confirm-cancel"
          />
          <Button title={CONSULTATION_COPY.back} variant="ghost" onPress={() => setCancelOpen(false)} />
        </View>
      </Dialog>

      <Dialog visible={rateOpen} onClose={() => setRateOpen(false)} title={CONSULTATION_COPY.caseRateTitle}>
        <View style={styles.dialogBody}>
          <View style={styles.ratingRow}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Button
                key={value}
                title={formatCount(value)}
                variant={rating === value ? "primary" : "outline"}
                size="sm"
                onPress={() => setRating(value)}
                testID={`case-rate-${value}`}
              />
            ))}
          </View>
          <Button
            title={CONSULTATION_COPY.caseRateAction}
            disabled={rating === null || feedback.isPending}
            onPress={() => {
              if (rating === null) return;
              setRateOpen(false);
              run(() => feedback.mutateAsync({ rating }));
            }}
            testID="case-submit-rate"
          />
          <Button title={CONSULTATION_COPY.back} variant="ghost" onPress={() => setRateOpen(false)} />
        </View>
      </Dialog>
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
    card: { gap: theme.spacing.xs },
    statusRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.sm,
    },
    actionRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.sm },
    hint: { textAlign: "right" },
    messages: { gap: theme.spacing.sm },
    message: { gap: theme.spacing.xxs },
    messageBody: { textAlign: "right" },
    timeline: { gap: theme.spacing.xs },
    timelineRow: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.sm },
    timelineText: { flex: 1, textAlign: "right" },
    errorCard: { gap: theme.spacing.xs },
    dialogBody: { padding: theme.spacing.lg, gap: theme.spacing.md },
    ratingRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.xs },
  });
