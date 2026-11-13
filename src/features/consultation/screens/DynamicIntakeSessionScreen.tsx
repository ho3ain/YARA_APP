/**
 * Phase 2 Dynamic Clinical Questionnaire Runtime (`IntakeSession`):
 *  - Renders pinned questionnaire snapshot (`pinned_schema` / `items`) dynamically
 *  - Deterministic AST visibility filtering via `evaluateVisibilityRule`
 *  - Distinct answer states: ANSWERED, NONE_OF_THE_ABOVE, UNKNOWN, NOT_ANSWERED, DECLINED
 *  - Supports Answer Revision History (GET /revisions) + change_reason
 *  - Idempotent submission creating canonical `ServiceCase` OR showing EMERGENCY_REDIRECT
 */

import React, { useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { newIdempotencyKey } from "@/src/lib/api/endpoints/support";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { Input } from "@/src/components/ui/Input";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  intakeApi,
  type AnswerStatus,
  type ClientEditableAnswerStatus,
  type IntakeAnswerItemBody,
  type IntakeAttachmentRecord,
  type IntakePinnedQuestion,
} from "@/src/lib/api/endpoints";

import { consultationKeys } from "../hooks/queryKeys";
import { describeConsultationError } from "../utils/consultationErrors";
import { evaluateVisibilityRule, type LocalAnswerState } from "../utils/intakeRuleEvaluator";
import { asString } from "../utils/records";
import {
  CaseAttachmentUploadCard,
  type DocumentRequirementPrompt,
} from "../components/CaseAttachmentUploadCard";
import { SectionHeader } from "../components/primitives";

type Props = { route: { params: { sessionId: string } } };

export function DynamicIntakeSessionScreen({ route }: Props) {
  const { sessionId } = route.params;
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const qc = useQueryClient();
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;

  const [draftOverridesById, setDraftOverridesById] = useState<
    Record<string, LocalAnswerState>
  >({});
  const [changeReason, setChangeReason] = useState("");
  const [confirmAccuracy, setConfirmAccuracy] = useState(false);
  const [consentGranted, setConsentGranted] = useState(false);
  const [showRevisions, setShowRevisions] = useState(false);
  const [emergencyStop, setEmergencyStop] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [focusedUploadTarget, setFocusedUploadTarget] = useState<{
    questionId?: string;
    documentType?: string;
    seq: number;
  }>({ seq: 0 });
  const submitKeyRef = useRef<string>(newIdempotencyKey());

  const sessionQuery = useQuery({
    queryKey: consultationKeys.intakeSession(sessionId),
    queryFn: () => intakeApi.getSession(sessionId),
    enabled: Boolean(sessionId),
  });

  const revisionsQuery = useQuery({
    queryKey: consultationKeys.intakeRevisions(sessionId),
    queryFn: () => intakeApi.getRevisions(sessionId),
    enabled: Boolean(sessionId) && showRevisions,
  });

  const pinnedSchema = (sessionQuery.data?.pinned_schema ??
    sessionQuery.data?.pinned_schema_snapshot) as
    | {
        title_fa?: string;
        questionnaire_key?: string;
        questionnaire_version?: number;
        version?: number;
        items?: IntakePinnedQuestion[];
      }
    | undefined;

  const questions: IntakePinnedQuestion[] = useMemo(() => {
    const raw = sessionQuery.data?.items ?? pinnedSchema?.items;
    return Array.isArray(raw)
      ? [...(raw as IntakePinnedQuestion[])].sort(
          (a, b) => a.sort_order - b.sort_order,
        )
      : [];
  }, [sessionQuery.data, pinnedSchema]);

  const answerMetaById = useMemo(() => {
    const meta: Record<
      string,
      {
        prior_value?: unknown;
        invalidated_reason?: string | null;
        invalidated_by_question_key?: string | null;
      }
    > = {};
    const serverAnswers = sessionQuery.data?.answers;
    if (Array.isArray(serverAnswers)) {
      for (const ans of serverAnswers as {
        question_id: string;
        prior_value?: unknown;
        invalidation_reason?: string | null;
        invalidated_reason?: string | null;
        invalidated_by_question_key?: string | null;
      }[]) {
        meta[ans.question_id] = {
          prior_value: ans.prior_value,
          invalidated_reason:
            ans.invalidation_reason ?? ans.invalidated_reason ?? null,
          invalidated_by_question_key: ans.invalidated_by_question_key,
        };
      }
    }
    return meta;
  }, [sessionQuery.data]);

  const answersById = useMemo(() => {
    const base: Record<string, LocalAnswerState> = {};
    const serverAnswers = sessionQuery.data?.answers;
    if (Array.isArray(serverAnswers)) {
      for (const ans of serverAnswers as {
        question_id: string;
        answer_status: AnswerStatus;
        value: unknown;
      }[]) {
        base[ans.question_id] = {
          answer_status: ans.answer_status,
          value: ans.value,
        };
      }
    }
    return { ...base, ...draftOverridesById };
  }, [sessionQuery.data, draftOverridesById]);

  const answersByKey = useMemo(() => {
    const out: Record<string, LocalAnswerState> = {};
    for (const q of questions) {
      out[q.question_key] = answersById[q.question_id] ?? {
        answer_status: "NOT_ANSWERED",
      };
    }
    return out;
  }, [questions, answersById]);

  const ruleContext = useMemo(
    () =>
      (sessionQuery.data?.blind_matching_features as Record<string, unknown>) ??
      {},
    [sessionQuery.data],
  );

  const visibleQuestions = useMemo(
    () =>
      questions.filter((q) =>
        evaluateVisibilityRule(
          q.visibility_rule ?? null,
          answersByKey,
          ruleContext,
        ),
      ),
    [questions, answersByKey, ruleContext],
  );

  const hasVisibleInvalidated = visibleQuestions.some(
    (q) => answersById[q.question_id]?.answer_status === "INVALIDATED",
  );

  const documentRequirements = useMemo<DocumentRequirementPrompt[]>(() => {
    const reqs: DocumentRequirementPrompt[] = [];
    const evalObj = (sessionQuery.data?.evaluation ?? {}) as {
      document_requirements?: { document_type: string; required?: boolean }[];
    };
    const rawEvalDocs = Array.isArray(sessionQuery.data?.document_requirements)
      ? (sessionQuery.data.document_requirements as {
          document_type: string;
          required?: boolean;
        }[])
      : Array.isArray(evalObj.document_requirements)
        ? evalObj.document_requirements
        : [];
    for (const r of rawEvalDocs) {
      if (r.document_type) {
        reqs.push({
          document_type: r.document_type,
          required: Boolean(r.required),
        });
      }
    }
    for (const q of visibleQuestions) {
      const docType = asString(q.validation_rules?.document_type);
      if (!docType) continue;
      const existingWithoutQuestion = reqs.find(
        (r) => r.document_type === docType && !r.question_id,
      );
      if (existingWithoutQuestion) {
        existingWithoutQuestion.question_id = q.question_id;
        existingWithoutQuestion.question_label = q.label_fa;
        existingWithoutQuestion.required =
          Boolean(existingWithoutQuestion.required) ||
          Boolean(q.effective_required ?? q.required);
      } else if (
        !reqs.some(
          (r) => r.document_type === docType && r.question_id === q.question_id,
        )
      ) {
        reqs.push({
          document_type: docType,
          required: Boolean(q.effective_required ?? q.required),
          question_id: q.question_id,
          question_label: q.label_fa,
        });
      }
    }
    return reqs;
  }, [sessionQuery.data, visibleQuestions]);

  const buildEditableAnswerPayload = (): IntakeAnswerItemBody[] => {
    const payload: IntakeAnswerItemBody[] = [];
    for (const q of visibleQuestions) {
      const current = answersById[q.question_id] ?? {
        answer_status: "NOT_ANSWERED" as AnswerStatus,
      };
      if (current.answer_status === "INVALIDATED") {
        // Keep server-side INVALIDATED status intact until user explicitly re-answers or reconfirms
        continue;
      }
      payload.push({
        question_id: q.question_id,
        answer_status: current.answer_status as ClientEditableAnswerStatus,
        value: current.answer_status === "ANSWERED" ? current.value : undefined,
        change_reason: changeReason.trim() || undefined,
      });
    }
    return payload;
  };

  const saveAnswers = useMutation({
    mutationFn: () => {
      const payload = buildEditableAnswerPayload();
      return intakeApi.saveAnswers(sessionId, payload, newIdempotencyKey());
    },
    onSuccess: () => {
      setErrorText(null);
      setStatusMessage("پاسخ‌ها و تاریخچه تغییرات با موفقیت در سرور ذخیره شد.");
      void qc.invalidateQueries({
        queryKey: consultationKeys.intakeSession(sessionId),
      });
      void qc.invalidateQueries({
        queryKey: consultationKeys.intakeRevisions(sessionId),
      });
    },
    onError: (err) => setErrorText(describeConsultationError(err)),
  });

  const submitSession = useMutation({
    mutationFn: async () => {
      const payload = buildEditableAnswerPayload();
      if (payload.length > 0) {
        await intakeApi.saveAnswers(sessionId, payload, newIdempotencyKey());
      }
      return intakeApi.submitSession(
        sessionId,
        {
          confirm_accuracy: confirmAccuracy,
          consent_granted: consentGranted,
        },
        submitKeyRef.current,
      );
    },
    onSuccess: (res) => {
      setErrorText(null);
      const evalObj =
        res.evaluation && typeof res.evaluation === "object"
          ? (res.evaluation as Record<string, unknown>)
          : null;
      const emgObj =
        evalObj?.emergency_redirect &&
        typeof evalObj.emergency_redirect === "object"
          ? (evalObj.emergency_redirect as Record<string, unknown>)
          : null;
      if (
        res.emergency_stopped ||
        res.status === "EMERGENCY_STOPPED" ||
        res.safety_disposition === "EMERGENCY_REDIRECT" ||
        res.blocked ||
        emgObj?.triggered === true
      ) {
        setEmergencyStop(
          asString(emgObj?.notice_fa) ??
            asString(res.notice_fa) ??
            "علائم اورژانسی شناسایی شد. ادامه مشاوره آنلاین متوقف شد؛ با ۱۱۵ تماس بگیرید.",
        );
        return;
      }
      const caseId = asString(res.case_id);
      if (caseId) {
        navigationRef.navigate(Routes.Consultation.CaseDetail, { caseId });
      }
    },
    onError: (err) => setErrorText(describeConsultationError(err)),
  });

  const sessionAttachments = useMemo(
    () =>
      Array.isArray(sessionQuery.data?.attachments)
        ? (sessionQuery.data.attachments as IntakeAttachmentRecord[])
        : [],
    [sessionQuery.data],
  );

  const setAnswer = (questionId: string, next: LocalAnswerState) => {
    setDraftOverridesById((prev) => ({ ...prev, [questionId]: next }));
  };

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <Header
        title={pinnedSchema?.title_fa ?? "پرسشنامه بالینی اختصاصی"}
        subtitle={`نسخه قفل‌شده v${String(sessionQuery.data?.pinned_questionnaire_version ?? pinnedSchema?.questionnaire_version ?? pinnedSchema?.version ?? 1)}`}
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      {sessionQuery.isLoading ? (
        <LoadingState message="در حال دریافت پرسشنامه از سرور..." />
      ) : sessionQuery.isError ? (
        <ErrorState
          message="دریافت پرسشنامه ممکن نشد."
          detail={describeConsultationError(sessionQuery.error)}
          onRetry={() => void sessionQuery.refetch()}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {emergencyStop ? (
            <Card variant="default" padding="lg" style={styles.emergencyCard} testID="session-emergency-stop">
              <AppText variant="labelLg" color="error" weight="bold" style={styles.rtlText}>
                هشدار ایمنی و توقف فوری
              </AppText>
              <AppText variant="bodySm" color="error" style={styles.rtlText}>
                {emergencyStop}
              </AppText>
            </Card>
          ) : null}

          {statusMessage ? (
            <Card variant="flat" padding="md">
              <AppText variant="bodySm" color="success" style={styles.rtlText}>
                {statusMessage}
              </AppText>
            </Card>
          ) : null}

          {errorText ? (
            <Card variant="flat" padding="md">
              <AppText variant="bodySm" color="error" style={styles.rtlText}>
                {errorText}
              </AppText>
            </Card>
          ) : null}

          {visibleQuestions.map((q) => {
            const state = answersById[q.question_id] ?? {
              answer_status: "NOT_ANSWERED" as AnswerStatus,
            };
            const meta = answerMetaById[q.question_id];
            const isInvalidated = state.answer_status === "INVALIDATED";
            const options = Array.isArray(q.options) ? q.options : [];
            const activeMulti = Array.isArray(state.value)
              ? (state.value as string[])
              : [];
            const isRequired = q.effective_required ?? q.required;
            const showNone = q.special_options?.none_of_the_above === true;
            const showUnknown = q.special_options?.unknown === true;
            const showDecline = q.special_options?.declined === true;

            return (
              <Card
                key={q.question_id}
                variant="default"
                padding="md"
                style={styles.card}
                testID={`question-card-${q.question_key}`}
              >
                <AppText variant="labelLg" weight="semibold" style={styles.rtlText}>
                  {`${q.label_fa}${isRequired ? " *" : ""}`}
                </AppText>
                {isInvalidated ? (
                  <Card variant="flat" padding="sm" testID={`invalidated-banner-${q.question_key}`}>
                    <AppText variant="captionMd" color="warning" style={styles.rtlText}>
                      {`این پاسخ به علت تغییر سوال قبلی${
                        meta?.invalidated_by_question_key ? ` (${meta.invalidated_by_question_key})` : ""
                      } نامعتبر شده است؛ لطفاً پاسخ را بازبینی یا تایید مجدد کنید.`}
                    </AppText>
                    {meta?.prior_value !== undefined && meta.prior_value !== null ? (
                      <Button
                        title={`تایید مجدد پاسخ قبلی (${String(meta.prior_value)})`}
                        size="sm"
                        variant="outline"
                        onPress={() =>
                          setAnswer(q.question_id, {
                            answer_status: "ANSWERED",
                            value: meta.prior_value,
                          })
                        }
                        testID={`reconfirm-btn-${q.question_key}`}
                      />
                    ) : null}
                  </Card>
                ) : null}
                {q.help_text_fa ? (
                  <AppText variant="captionMd" color="secondary" style={styles.rtlText}>
                    {q.help_text_fa}
                  </AppText>
                ) : null}

                {q.question_type === "BOOLEAN" ? (
                  <View style={styles.chips}>
                    <Chip
                      label="بله"
                      variant={state.answer_status === "ANSWERED" && state.value === true ? "info" : "neutral"}
                      onPress={() => setAnswer(q.question_id, { answer_status: "ANSWERED", value: true })}
                    />
                    <Chip
                      label="خیر"
                      variant={state.answer_status === "ANSWERED" && state.value === false ? "info" : "neutral"}
                      onPress={() => setAnswer(q.question_id, { answer_status: "ANSWERED", value: false })}
                    />
                  </View>
                ) : q.question_type === "SINGLE_SELECT" ? (
                  <View style={styles.chips}>
                    {options.map((opt, idx) => {
                      const k = opt.key ?? opt.value ?? String(idx);
                      const lbl = opt.label_fa ?? opt.label_en ?? k;
                      return (
                        <Chip
                          key={k}
                          label={lbl}
                          variant={state.answer_status === "ANSWERED" && state.value === k ? "info" : "neutral"}
                          onPress={() => setAnswer(q.question_id, { answer_status: "ANSWERED", value: k })}
                        />
                      );
                    })}
                  </View>
                ) : q.question_type === "MULTI_SELECT" ? (
                  <View style={styles.chips}>
                    {options.map((opt, idx) => {
                      const k = opt.key ?? opt.value ?? String(idx);
                      const lbl = opt.label_fa ?? opt.label_en ?? k;
                      const picked = state.answer_status === "ANSWERED" && activeMulti.includes(k);
                      return (
                        <Chip
                          key={k}
                          label={lbl}
                          variant={picked ? "info" : "neutral"}
                          onPress={() => {
                            const next = activeMulti.includes(k)
                              ? activeMulti.filter((x) => x !== k)
                              : [...activeMulti, k];
                            setAnswer(q.question_id, {
                              answer_status: next.length > 0 ? "ANSWERED" : "NOT_ANSWERED",
                              value: next,
                            });
                          }}
                        />
                      );
                    })}
                  </View>
                ) : q.question_type === "NUMBER" || q.question_type === "SCALE" ? (
                  <Input
                    label="مقدار عددی"
                    keyboardType="numeric"
                    value={state.answer_status === "ANSWERED" && state.value !== undefined ? String(state.value) : ""}
                    onChangeText={(txt) =>
                      setAnswer(q.question_id, {
                        answer_status: txt.trim() ? "ANSWERED" : "NOT_ANSWERED",
                        value: txt.trim() ? Number(txt) : undefined,
                      })
                    }
                  />
                ) : q.question_type === "DATETIME" ? (
                  <View style={styles.fieldStack} testID={`datetime-input-group-${q.question_key}`}>
                    <Input
                      label="تاریخ و ساعت دقیق (ISO)"
                      placeholder="2026-11-09T14:30:00Z"
                      value={
                        state.answer_status === "ANSWERED" && typeof state.value === "string"
                          ? state.value
                          : ""
                      }
                      onChangeText={(txt) =>
                        setAnswer(q.question_id, {
                          answer_status: txt.trim() ? "ANSWERED" : "NOT_ANSWERED",
                          value: txt.trim(),
                        })
                      }
                      testID={`datetime-input-${q.question_key}`}
                    />
                    <View style={styles.chips}>
                      <Chip
                        label="ثبت زمان اکنون"
                        size="sm"
                        variant="info"
                        onPress={() =>
                          setAnswer(q.question_id, {
                            answer_status: "ANSWERED",
                            value: new Date().toISOString().slice(0, 19) + "Z",
                          })
                        }
                        testID={`datetime-now-chip-${q.question_key}`}
                      />
                    </View>
                  </View>
                ) : q.question_type === "DURATION" ? (
                  (() => {
                    const durObj =
                      state.answer_status === "ANSWERED" &&
                      state.value &&
                      typeof state.value === "object" &&
                      !Array.isArray(state.value)
                        ? (state.value as { value?: unknown; unit?: unknown })
                        : null;
                    const durVal =
                      durObj?.value !== undefined
                        ? String(durObj.value)
                        : state.answer_status === "ANSWERED" &&
                            typeof state.value === "number"
                          ? String(state.value)
                          : "";
                    const durUnit =
                      typeof durObj?.unit === "string" ? durObj.unit : "d";
                    const DURATION_UNITS = [
                      { key: "m", label: "دقیقه" },
                      { key: "h", label: "ساعت" },
                      { key: "d", label: "روز" },
                      { key: "w", label: "هفته" },
                      { key: "mo", label: "ماه" },
                      { key: "y", label: "سال" },
                    ];
                    return (
                      <View style={styles.fieldStack} testID={`duration-input-group-${q.question_key}`}>
                        <Input
                          label="مدت زمان (مقدار عددی)"
                          keyboardType="numeric"
                          placeholder="مثلاً 3"
                          value={durVal}
                          onChangeText={(txt) => {
                            const num = Number(txt.trim());
                            setAnswer(q.question_id, {
                              answer_status:
                                txt.trim() && Number.isFinite(num) && num > 0
                                  ? "ANSWERED"
                                  : "NOT_ANSWERED",
                              value:
                                txt.trim() && Number.isFinite(num) && num > 0
                                  ? { value: num, unit: durUnit }
                                  : undefined,
                            });
                          }}
                          testID={`duration-value-input-${q.question_key}`}
                        />
                        <View style={styles.chips}>
                          {DURATION_UNITS.map((u) => (
                            <Chip
                              key={u.key}
                              label={u.label}
                              size="sm"
                              variant={durUnit === u.key ? "info" : "neutral"}
                              onPress={() => {
                                const parsed = Number(durVal);
                                setAnswer(q.question_id, {
                                  answer_status:
                                    durVal && Number.isFinite(parsed) && parsed > 0
                                      ? "ANSWERED"
                                      : "NOT_ANSWERED",
                                  value:
                                    durVal && Number.isFinite(parsed) && parsed > 0
                                      ? { value: parsed, unit: u.key }
                                      : undefined,
                                });
                              }}
                              testID={`duration-unit-${q.question_key}-${u.key}`}
                            />
                          ))}
                        </View>
                      </View>
                    );
                  })()
                ) : q.question_type === "FILE_DOCUMENT_REFERENCE" ? (
                  (() => {
                    const docType =
                      asString(q.validation_rules?.document_type) ??
                      "clinical_document";
                    const refObj =
                      state.answer_status === "ANSWERED" &&
                      state.value &&
                      typeof state.value === "object" &&
                      !Array.isArray(state.value)
                        ? (state.value as {
                            attachment_id?: unknown;
                            document_type?: unknown;
                            file_name?: unknown;
                          })
                        : null;
                    const currentAttId =
                      asString(refObj?.attachment_id) ??
                      (state.answer_status === "ANSWERED" &&
                      typeof state.value === "string"
                        ? state.value
                        : "");
                    return (
                      <View
                        style={styles.fieldStack}
                        testID={`file-ref-group-${q.question_key}`}
                      >
                        {sessionAttachments.length > 0 ? (
                          <View style={styles.chips}>
                            {sessionAttachments.map((att) => (
                              <Chip
                                key={att.attachment_id}
                                label={
                                  att.file_name ??
                                  `فایل ${att.attachment_id.slice(0, 8)}`
                                }
                                size="sm"
                                variant={
                                  currentAttId === att.attachment_id
                                    ? "info"
                                    : "neutral"
                                }
                                onPress={() =>
                                  setAnswer(q.question_id, {
                                    answer_status: "ANSWERED",
                                    value: {
                                      attachment_id: att.attachment_id,
                                      document_type:
                                        att.document_type ?? docType,
                                      ...(att.file_name
                                        ? { file_name: att.file_name }
                                        : {}),
                                    },
                                  })
                                }
                                testID={`file-ref-chip-${q.question_key}-${att.attachment_id}`}
                              />
                            ))}
                          </View>
                        ) : null}
                        <Button
                          title="انتخاب نوع مدرک برای آپلود در کارت مدارک"
                          variant="outline"
                          size="sm"
                          onPress={() =>
                            setFocusedUploadTarget((prev) => ({
                              questionId: q.question_id,
                              documentType: docType,
                              seq: prev.seq + 1,
                            }))
                          }
                          testID={`file-ref-focus-upload-${q.question_key}`}
                        />
                        <Input
                          label="شناسه مدرک پیوست‌شده"
                          placeholder="پس از بارگذاری مدرک به‌طور خودکار پر می‌شود"
                          value={currentAttId}
                          onChangeText={(txt) =>
                            setAnswer(q.question_id, {
                              answer_status: txt.trim()
                                ? "ANSWERED"
                                : "NOT_ANSWERED",
                              value: txt.trim()
                                ? {
                                    attachment_id: txt.trim(),
                                    document_type: docType,
                                  }
                                : undefined,
                            })
                          }
                          testID={`file-ref-input-${q.question_key}`}
                        />
                      </View>
                    );
                  })()
                ) : (
                  <Input
                    label={
                      q.question_type === "DATE"
                        ? "تاریخ (YYYY-MM-DD)"
                        : q.question_type === "STRUCTURED_GROUP"
                          ? "اطلاعات ساختاریافته"
                          : "پاسخ"
                    }
                    placeholder={q.question_type === "DATE" ? "2026-11-09" : undefined}
                    multiline={
                      q.question_type === "LONG_TEXT" ||
                      q.question_type === "STRUCTURED_GROUP"
                    }
                    value={
                      state.answer_status === "ANSWERED"
                        ? typeof state.value === "string"
                          ? state.value
                          : state.value !== undefined && state.value !== null
                            ? JSON.stringify(state.value)
                            : ""
                        : ""
                    }
                    onChangeText={(txt) =>
                      setAnswer(q.question_id, {
                        answer_status: txt.trim() ? "ANSWERED" : "NOT_ANSWERED",
                        value: txt,
                      })
                    }
                  />
                )}

                <View style={styles.chips}>
                  {showNone ? (
                    <Chip
                      label="هیچ‌کدام"
                      variant={state.answer_status === "NONE_OF_THE_ABOVE" ? "warning" : "neutral"}
                      size="sm"
                      onPress={() => setAnswer(q.question_id, { answer_status: "NONE_OF_THE_ABOVE" })}
                    />
                  ) : null}
                  {showUnknown ? (
                    <Chip
                      label="نمی‌دانم"
                      variant={state.answer_status === "UNKNOWN" ? "warning" : "neutral"}
                      size="sm"
                      onPress={() => setAnswer(q.question_id, { answer_status: "UNKNOWN" })}
                    />
                  ) : null}
                  {showDecline ? (
                    <Chip
                      label="ترجیح می‌دهم پاسخ ندهم"
                      variant={state.answer_status === "DECLINED" ? "warning" : "neutral"}
                      size="sm"
                      onPress={() => setAnswer(q.question_id, { answer_status: "DECLINED" })}
                    />
                  ) : null}
                </View>
              </Card>
            );
          })}

          <CaseAttachmentUploadCard
            sessionId={sessionId}
            caseId={asString(sessionQuery.data?.case_id)}
            isOnline={isOnline}
            documentRequirements={documentRequirements}
            allowedDocumentTypes={
              Array.isArray(sessionQuery.data?.allowed_document_types)
                ? (sessionQuery.data.allowed_document_types as string[])
                : []
            }
            focusedDocType={focusedUploadTarget.documentType ?? null}
            focusedQuestionId={focusedUploadTarget.questionId ?? null}
            focusSeq={focusedUploadTarget.seq}
            onUploadedAttachment={(att) => {
              const targetQ =
                visibleQuestions.find(
                  (q) =>
                    q.question_type === "FILE_DOCUMENT_REFERENCE" &&
                    (att.question_id
                      ? q.question_id === att.question_id
                      : asString(q.validation_rules?.document_type) ===
                        att.document_type),
                ) ??
                visibleQuestions.find(
                  (q) => q.question_type === "FILE_DOCUMENT_REFERENCE",
                );
              if (targetQ) {
                setAnswer(targetQ.question_id, {
                  answer_status: "ANSWERED",
                  value: {
                    attachment_id: att.attachment_id,
                    document_type: att.document_type ?? "clinical_document",
                    file_name: att.file_name,
                  },
                });
              }
            }}
          />

          <Input
            label="دلیل ویرایش یا تغییر پاسخ (اختیاری برای ثبت در تاریخچه)"
            value={changeReason}
            onChangeText={setChangeReason}
          />

          <Button
            title="ذخیره پیش‌نویس پاسخ‌ها"
            variant="outline"
            loading={saveAnswers.isPending}
            disabled={!isOnline}
            onPress={() => saveAnswers.mutate()}
            testID="intake-save-answers-btn"
          />

          <Button
            title={showRevisions ? "بستن تاریخچه تغییرات پاسخ" : "نمایش تاریخچه تغییرات پاسخ (Revisions)"}
            variant="ghost"
            onPress={() => setShowRevisions((v) => !v)}
          />

          {showRevisions ? (
            <Card variant="flat" padding="md" style={styles.card}>
              <SectionHeader title="تاریخچه نسخه‌های پاسخ ثبت‌شده" />
              {(revisionsQuery.data ?? []).map((rev) => (
                <AppText key={asString(rev.revision_id)} variant="captionMd" color="secondary" style={styles.rtlText}>
                  {`نسخه #${String(rev.revision_no)} — وضعیت: ${asString(rev.answer_status)} | دلیل: ${asString(rev.change_reason) ?? "ثبت اولیه"}`}
                </AppText>
              ))}
            </Card>
          ) : null}

          {hasVisibleInvalidated ? (
            <Card variant="flat" padding="md" testID="session-invalidated-warning">
              <AppText variant="bodySm" color="warning" style={styles.rtlText}>
                حداقل یک پاسخ نامعتبرشده هنوز بازبینی نشده است؛ لطفاً پیش از ارسال نهایی پاسخ جدید ثبت یا مقدار قبلی را تایید مجدد کنید.
              </AppText>
            </Card>
          ) : null}

          <Chip
            label={confirmAccuracy ? "صحت اطلاعات ثبت‌شده را تایید می‌کنم ✓" : "تایید صحت اطلاعات پیش از ارسال (کلیک کنید)"}
            variant={confirmAccuracy ? "success" : "warning"}
            onPress={() => setConfirmAccuracy((v) => !v)}
          />

          <Chip
            label={consentGranted ? "رضایت آگاهانه استفاده در پرونده مشاوره تایید شد ✓" : "ثبت رضایت آگاهانه ارسال به متخصص (کلیک کنید)"}
            variant={consentGranted ? "success" : "warning"}
            onPress={() => setConsentGranted((v) => !v)}
          />

          <Button
            title="ارسال نهایی و ثبت پرونده مشاوره"
            loading={submitSession.isPending}
            disabled={!isOnline || !confirmAccuracy || !consentGranted || hasVisibleInvalidated}
            onPress={() => submitSession.mutate()}
            testID="intake-submit-session-btn"
          />
        </ScrollView>
      )}
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    content: { padding: theme.spacing.lg, gap: theme.spacing.md, paddingBottom: theme.spacing["6xl"] },
    card: { gap: theme.spacing.xs },
    fieldStack: { gap: theme.spacing.xs },
    emergencyCard: { gap: theme.spacing.xs, borderWidth: 1, borderColor: theme.colors.status.error },
    chips: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.xs },
    rtlText: { textAlign: "right" },
  });
