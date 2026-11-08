/**
 * Step 1 of the consultation flow: create a real case draft, then submit it
 * and create the commerce order with an EXPLICIT payment method.
 *
 * Ordering is deliberate and fail-safe:
 *   1. `POST /service-cases`            → draft (no entitlement consumed)
 *   2. `POST /service-cases/{id}/submit` → awaiting_payment (still no consumption)
 *   3. `POST /consultation-lifecycle/patient/checkout-intents` → creates a
 *      PENDING order and queues the case. NO entitlement is consumed until a
 *      provider accepts; policy/price snapshots are attached server-side.
 * If step 2 or 3 fails, the already-created case is NOT lost: the user is
 * taken to its detail page with the real server error, never a fake success.
 *
 * Consent and attachments are intentionally NOT posted: the owner left
 * consent wording/scopes/TTL to legal approval, and no secure document
 * picker or malware scanner is configured. Both are shown as honest,
 * non-interactive states instead of dead buttons.
 */

import React, { useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";
import { useAuthStore } from "@/src/app/state/authStore";
import { newIdempotencyKey } from "@/src/lib/api/endpoints/support";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { Input } from "@/src/components/ui/Input";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { PaymentMethod, PendingOrderMethod } from "@/src/lib/api/endpoints";

import { CONSULTATION_COPY } from "../copy";
import { CASE_PRIORITY_LABELS } from "../constants";
import {
  useConsultationEntitlements,
  useCreateCaseMutation,
  useEmergencyNotice,
  useServiceIntents,
  useServicePricing,
  useServiceTopics,
  useServiceSubtopics,
  useCatalogItem,
  useSubmitCaseMutation,
} from "../hooks";
import { consultationLifecycleApi } from "@/src/lib/api/endpoints";
import { buildPaymentMethodOptions, canQueueConsultationDraft, validateDraft, mimeLabel } from "../utils/guards";
import { describeConsultationError } from "../utils/consultationErrors";
import { asNumber, asRecord, asRecords, asString } from "../utils/records";
import { formatMinorAsToman } from "../utils/format";
import { ConsultationLoading, SectionHeader, UnavailableState } from "../components/primitives";
import { EmergencyNoticeBanner } from "../components/EmergencyNoticeBanner";
import { PaymentMethodSelector } from "../components/PaymentMethodSelector";
import { ConsultationSyncStatusChip } from "../components/ConsultationSyncStatusChip";

type Draft = {
  question: string;
  topicId: string | null;
  intentId: string | null;
  priority: "standard" | "priority" | "guaranteed";
  method: PaymentMethod | null;
};

const INITIAL_DRAFT: Draft = {
  question: "",
  topicId: null,
  intentId: null,
  priority: "standard",
  method: null,
};

function CatalogItemCard({ data }: { data: Record<string, unknown> }) {
  const theme = useAppTheme();
  const record = asRecord(data);
  const label =
    asString(record?.name_fa) ??
    asString(record?.key) ??
    CONSULTATION_COPY.undecidedValue;
  return (
    <Card
      variant="flat"
      padding="sm"
      testID="catalog-item-detail"
      style={{ gap: theme.spacing.xs }}
    >
      <AppText variant="captionMd" color="secondary">
        {label}
      </AppText>
    </Card>
  );
}

export function NewConsultationScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;

  const [draft, setDraft] = useState<Draft>(INITIAL_DRAFT);
  const [flowError, setFlowError] = useState<string | null>(null);
  const [detailTopicId, setDetailTopicId] = useState<string | null>(null);

  const entitlements = useConsultationEntitlements();
  const pricing = useServicePricing();
  const topics = useServiceTopics();
  const intents = useServiceIntents();
  const notice = useEmergencyNotice();
  const subtopics = useServiceSubtopics(draft.topicId, isOnline);
  const catalogItem = useCatalogItem(detailTopicId, isOnline);

  const createCase = useCreateCaseMutation();
  const submitCase = useSubmitCaseMutation();

  const priceMinor = asNumber(asRecord(pricing.data)?.amount_minor);
  const options = useMemo(
    () => buildPaymentMethodOptions(entitlements.data, priceMinor),
    [entitlements.data, priceMinor],
  );

  const topicRows = asRecords(topics.data).map((row) => ({
    id: asString(row.id) ?? "",
    name: asString(row.name_fa) ?? asString(row.key) ?? "",
  }));
  const subtopicRows = asRecords(subtopics.data).map((row) => ({
    id: asString(row.id) ?? "",
    name: asString(row.name_fa) ?? asString(row.key) ?? "",
  }));
  const intentRows = asRecords(intents.data).map((row) => ({
    id: asString(row.id) ?? "",
    name: asString(row.name_fa) ?? asString(row.key) ?? "",
  }));

  const ownerUserId = useAuthStore((state) => state.user?.user_id) ?? null;
  const validation = validateDraft({ ...draft, answers: {} }, isOnline);
  const canQueue =
    !isOnline && canQueueConsultationDraft({ ...draft, answers: {} });
  const canSubmit = validation.ok || canQueue;
  const isBusy =
    createCase.isPending || submitCase.isPending;

  const queueDraft = () => {
    if (!ownerUserId || !draft.method || !canQueue) return;
    useOfflineQueue.getState().addOperation({
      ownerUserId,
      action: "CREATE_CONSULTATION_CASE",
      payload: {
        body: {
          question: draft.question.trim(),
          topicId: draft.topicId ?? undefined,
          intentId: draft.intentId ?? undefined,
          priority: draft.priority,
        },
        method: draft.method,
        serviceTypeKey: "pharmacist",
      },
      idempotencyKey: newIdempotencyKey(),
    });
    setFlowError(null);
    setDraft(INITIAL_DRAFT);
  };

  const onSubmit = async () => {
    if (!validation.ok || isBusy) return;
    setFlowError(null);
    try {
      const created = await createCase.mutateAsync({
        question: draft.question.trim(),
        topicId: draft.topicId ?? undefined,
        intentId: draft.intentId ?? undefined,
        priority: draft.priority,
      });
      const caseId = asString((created as Record<string, unknown>).case_id);
      if (!caseId) {
        setFlowError("شناسهٔ پرونده از سرور دریافت نشد.");
        return;
      }
      try {
        await submitCase.mutateAsync(caseId);
        await consultationLifecycleApi.createPendingOrder({
          caseId,
          method: draft.method as PendingOrderMethod,
          serviceTypeKey: "pharmacist",
        });
      } catch (error) {
        // The case exists; surface the real reason and let the user retry
        // from the detail page. Never claim success.
        setFlowError(describeConsultationError(error));
      }
      navigationRef.navigate(Routes.Consultation.CaseDetail, { caseId });
    } catch (error) {
      setFlowError(describeConsultationError(error));
    }
  };

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <Header
        title={CONSULTATION_COPY.newCaseTitle}
        subtitle={CONSULTATION_COPY.newCaseSubtitle}
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <EmergencyNoticeBanner notice={notice.data} />

        <SectionHeader title={CONSULTATION_COPY.questionLabel} />
        <Input
          label={CONSULTATION_COPY.questionLabel}
          value={draft.question}
          onChangeText={(text) => setDraft((d) => ({ ...d, question: text }))}
          placeholder={CONSULTATION_COPY.questionPlaceholder}
          multiline
          numberOfLines={5}
          maxLength={8000}
          textAlignVertical="top"
          inputStyle={styles.questionInput}
          testID="consultation-question-input"
          accessibilityLabel={CONSULTATION_COPY.questionLabel}
        />
        <AppText variant="captionMd" color="tertiary" style={styles.hint}>
          {`${draft.question.length} / ۸۰۰۰ نویسه`}
        </AppText>

        <SectionHeader title={CONSULTATION_COPY.topicLabel} />
        <View style={styles.chips}>
          {topicRows.length === 0 ? (
            <AppText variant="bodySm" color="secondary">
              {CONSULTATION_COPY.notSelected}
            </AppText>
          ) : (
            topicRows.map((row) => (
              <Chip
                key={row.id}
                label={row.name}
                variant={draft.topicId === row.id ? "info" : "neutral"}
                size="sm"
                onPress={() => {
                  const next = draft.topicId === row.id ? null : row.id;
                  setDraft((d) => ({ ...d, topicId: next }));
                  setDetailTopicId(next);
                }}
              />
            ))
          )}
        </View>

        {draft.topicId ? (
          <View style={styles.chips}>
            <AppText variant="captionMd" color="tertiary">
              {`زیرموضوعها: ${subtopicRows.length}`}
            </AppText>
            {subtopicRows.map((row) => (
              <Chip key={row.id} label={row.name} variant="neutral" size="sm" />
            ))}
          </View>
        ) : null}

        {detailTopicId && catalogItem.data ? (
          <CatalogItemCard data={catalogItem.data} />
        ) : null}

        <SectionHeader title={CONSULTATION_COPY.intentLabel} />
        <View style={styles.chips}>
          {intentRows.length === 0 ? (
            <AppText variant="bodySm" color="secondary">
              {CONSULTATION_COPY.notSelected}
            </AppText>
          ) : (
            intentRows.map((row) => (
              <Chip
                key={row.id}
                label={row.name}
                variant={draft.intentId === row.id ? "info" : "neutral"}
                size="sm"
                onPress={() =>
                  setDraft((d) => ({ ...d, intentId: d.intentId === row.id ? null : row.id }))
                }
              />
            ))
          )}
        </View>

        <SectionHeader title={CONSULTATION_COPY.priorityLabel} />
        <View style={styles.chips}>
          {(["standard", "priority", "guaranteed"] as const).map((value) => (
            <Chip
              key={value}
              label={CASE_PRIORITY_LABELS[value]}
              variant={draft.priority === value ? "info" : "neutral"}
              size="sm"
              onPress={() => setDraft((d) => ({ ...d, priority: value }))}
            />
          ))}
        </View>

        <SectionHeader title={CONSULTATION_COPY.attachmentHeading} />
        <UnavailableState
          title={CONSULTATION_COPY.attachmentHeading}
          message={CONSULTATION_COPY.attachmentNote}
          icon="FileText"
        />
        <AppText variant="captionMd" color="tertiary" style={styles.hint}>
          {`${CONSULTATION_COPY.attachmentAllowedTypes}: ${(entitlements.data?.allowed_file_mime_types ?? []).map(mimeLabel).join("، ") || CONSULTATION_COPY.undecidedValue}`}
        </AppText>

        <SectionHeader title={CONSULTATION_COPY.consentHeading} />
        <UnavailableState
          title={CONSULTATION_COPY.consentHeading}
          message={CONSULTATION_COPY.consentNote}
          icon="ShieldCheck"
        />

        <SectionHeader
          title={CONSULTATION_COPY.paymentHeading}
          caption={`${CONSULTATION_COPY.priceLabel}: ${formatMinorAsToman(priceMinor)}`}
        />
        {entitlements.isLoading && !entitlements.data ? (
          <ConsultationLoading message={CONSULTATION_COPY.loading} />
        ) : (
          <PaymentMethodSelector
            options={options}
            selected={draft.method}
            onSelect={(method) => setDraft((d) => ({ ...d, method }))}
            disabled={isBusy}
          />
        )}

        <ConsultationSyncStatusChip action="CREATE_CONSULTATION_CASE" />
        {canQueue ? (
          <AppText variant="captionMd" color="secondary" style={styles.hint} testID="offline-queue-notice">
            {CONSULTATION_COPY.queueSavedNotice}
          </AppText>
        ) : null}
        {!canSubmit && validation.reason ? (
          <AppText variant="captionMd" color="warning" style={styles.hint} testID="draft-validation-reason">
            {validation.reason}
          </AppText>
        ) : null}
        {flowError ? (
          <Card variant="flat" padding="md" style={styles.errorCard} testID="consultation-flow-error">
            <AppText variant="bodySm" color="error">
              {flowError}
            </AppText>
          </Card>
        ) : null}

        <Button
          title={isOnline ? CONSULTATION_COPY.reviewConfirm : CONSULTATION_COPY.queueOfflineAction}
          fullWidth
          loading={isBusy}
          disabled={!canSubmit}
          onPress={() => (isOnline ? void onSubmit() : queueDraft())}
          testID="consultation-submit"
        />
        <Button
          title={CONSULTATION_COPY.back}
          variant="ghost"
          onPress={() => navigationRef.goBack()}
          testID="consultation-back"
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
    questionInput: { minHeight: 120, textAlign: "right" },
    hint: { textAlign: "right" },
    chips: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.xs },
    detailCard: { gap: theme.spacing.xs },
    errorCard: { gap: theme.spacing.xs },
  });
