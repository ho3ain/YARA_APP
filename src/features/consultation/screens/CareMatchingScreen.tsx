import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import {
  careMatchingApi,
  consultationCommerceApi,
  type CareRequestMode,
  type PatientAgeBand,
  type ProviderCategoryScope,
} from "@/src/lib/api/endpoints";
import { newIdempotencyKey } from "@/src/lib/api/endpoints/support";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import type { ConsultationStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { describeConsultationError } from "../utils/consultationErrors";

type Props = NativeStackScreenProps<
  ConsultationStackParamList,
  typeof Routes.Consultation.CareMatching
>;

const MODE_OPTIONS: {
  key: CareRequestMode;
  label: string;
  desc: string;
}[] = [
  {
    key: "SMART_INSTANT",
    label: "تطبیق هوشمند فوری",
    desc: "ارسال نوبتی تک‌پیشنهاد (Sequential) و تأیید نهایی شما پیش از شروع جلسه",
  },
  {
    key: "SMART_SHORTLIST",
    label: "فهرست کوتاه هوشمند (تا ۵ متخصص)",
    desc: "معرفی حداکثر ۵ متخصص واجد شرایط با امتیازهای شفاف برای انتخاب شما",
  },
  {
    key: "SPECIFIC_PROVIDER",
    label: "انتخاب پزشک یا داروساز مشخص",
    desc: "بررسی صلاحیت فردی، ظرفیت و عبور کامل از ۷ لایه ایمنی",
  },
  {
    key: "GUIDED_ROUTING",
    label: "مسیریابی هدایت‌شده",
    desc: "تعیین گروه تخصصی مناسب بر اساس شرح‌حال بالینی و ایمنی",
  },
  {
    key: "CONTINUITY_OF_CARE",
    label: "استمرار مراقبت با متخصص قبلی",
    desc: "اولویت‌دهی به متخصص پرونده‌های فعال قبلی پس از عبور از گیت ایمنی",
  },
];

const PROVIDER_SCOPE_OPTIONS: {
  key: ProviderCategoryScope;
  label: string;
}[] = [
  { key: "pharmacist", label: "داروساز" },
  { key: "doctor", label: "پزشک" },
  { key: "any_eligible", label: "انتخاب خودکار ایمن" },
];

const AGE_BAND_OPTIONS: { key: PatientAgeBand; label: string }[] = [
  { key: "under_18", label: "زیر ۱۸ سال" },
  { key: "18_39", label: "۱۸ تا ۳۹ سال" },
  { key: "40_64", label: "۴۰ تا ۶۴ سال" },
  { key: "65_plus", label: "۶۵ سال به بالا" },
];

const LANGUAGE_OPTIONS: { key: string; label: string }[] = [
  { key: "fa", label: "فارسی" },
  { key: "en", label: "انگلیسی" },
  { key: "ar", label: "عربی" },
];

export function CareMatchingScreen({ route }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const queryClient = useQueryClient();

  const initialMode = route.params?.initialMode ?? "SMART_INSTANT";
  const targetProfileId = route.params?.targetProfileId;
  const intakeSessionId = route.params?.intakeSessionId;

  const [mode, setMode] = useState<CareRequestMode>(initialMode);
  const [providerScope, setProviderScope] =
    useState<ProviderCategoryScope>("pharmacist");
  const [ageBand, setAgeBand] = useState<PatientAgeBand>("18_39");
  const [requiredLanguage, setRequiredLanguage] = useState<string>("fa");
  const [preIntakeAcknowledged, setPreIntakeAcknowledged] =
    useState<boolean>(true);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(
    null,
  );
  const [bannerMessage, setBannerMessage] = useState<{
    kind: "success" | "error" | "info";
    text: string;
  } | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [checkoutMessage, setCheckoutMessage] = useState<string | null>(null);
  const netInfo = useNetInfo();
  const isOffline = netInfo.isConnected === false;

  const preIntakeQuery = useQuery({
    queryKey: ["careMatching", "preIntakeGuidance"],
    queryFn: () => careMatchingApi.getPreIntakeGuidance().catch(() => null),
  });

  const eligibilityQuery = useQuery({
    queryKey: ["careMatching", "profileEligibility", targetProfileId],
    queryFn: () =>
      careMatchingApi.checkProviderEligibilityByProfile(targetProfileId ?? ""),
    enabled: Boolean(targetProfileId) && mode === "SPECIFIC_PROVIDER",
  });

  const requestsQuery = useQuery({
    queryKey: ["careMatching", "requests"],
    queryFn: () => careMatchingApi.listCareRequests(),
  });

  const detailQuery = useQuery({
    queryKey: ["careMatching", "detail", selectedRequestId],
    queryFn: () => careMatchingApi.getCareRequest(selectedRequestId ?? ""),
    enabled: Boolean(selectedRequestId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      careMatchingApi.createCareRequest({
        request_mode: mode,
        requested_provider_type: providerScope,
        physical_country_code: "IR",
        service_modality: "text_consultation",
        required_language: requiredLanguage,
        patient_age_band: ageBand,
        pre_intake_acknowledged: preIntakeAcknowledged,
        intake_session_id: intakeSessionId,
        target_public_profile_id:
          mode === "SPECIFIC_PROVIDER" ? targetProfileId : undefined,
        preferred_slot_id:
          mode === "SPECIFIC_PROVIDER" ? selectedSlotId ?? undefined : undefined,
        idempotency_key: newIdempotencyKey(),
        auto_evaluate: true,
      }),
    onSuccess: (res) => {
      const id = res?.care_request?.care_request_id ?? null;
      if (id) setSelectedRequestId(id);
      const blocked = res?.safety_assessment?.matching_permitted === false;
      setBannerMessage({
        kind: blocked ? "error" : "success",
        text: blocked
          ? "ارزیابی ایمنی مانع ادامه تطبیق خودکار شد؛ لطفاً وضعیت ایمنی زیر را بررسی کنید."
          : "درخواست مراقبت ثبت و ارزیابی ۷ لایه ایمنی + تطبیق انجام شد.",
      });
      void queryClient.invalidateQueries({ queryKey: ["careMatching"] });
    },
    onError: (err) => {
      setBannerMessage({
        kind: "error",
        text: describeConsultationError(err),
      });
    },
  });

  const selectCandidateMutation = useMutation({
    mutationFn: (vars: {
      careRequestId: string;
      providerUserId: string;
      slotId?: string | null;
    }) =>
      careMatchingApi.selectShortlistCandidate(vars.careRequestId, {
        provider_user_id: vars.providerUserId,
        slot_id: vars.slotId ?? undefined,
      }),
    onSuccess: () => {
      setBannerMessage({
        kind: "success",
        text: "متخصص از فهرست کوتاه انتخاب و پیشنهاد تک‌نوبتی برای ایشان ارسال شد.",
      });
      void queryClient.invalidateQueries({ queryKey: ["careMatching"] });
    },
    onError: (err) => {
      setBannerMessage({
        kind: "error",
        text: describeConsultationError(err),
      });
    },
  });

  const confirmOfferMutation = useMutation({
    mutationFn: (vars: { offerId: string; confirm: boolean }) =>
      careMatchingApi.patientConfirmOffer(vars.offerId, {
        decision: vars.confirm ? "CONFIRM" : "DECLINE",
      }),
    onSuccess: (_res, vars) => {
      setBannerMessage({
        kind: vars.confirm ? "success" : "info",
        text: vars.confirm
          ? "تأیید نهایی شما ثبت شد و تخصیص مراقبت انجام گردید."
          : "پیشنهاد رد شد و سامانه در حال انتقال به متخصص بعدی است.",
      });
      void queryClient.invalidateQueries({ queryKey: ["careMatching"] });
    },
    onError: (err) => {
      setBannerMessage({
        kind: "error",
        text: describeConsultationError(err),
      });
    },
  });

  const startSessionMutation = useMutation({
    mutationFn: (assignmentId: string) =>
      careMatchingApi.startCareSession(assignmentId),
    onSuccess: (res) => {
      const caseId =
        res.service_case?.case_id ?? res.assignment?.service_case_id;
      if (caseId) {
        navigationRef.navigate(Routes.Consultation.CaseDetail, { caseId });
        return;
      }
      setBannerMessage({
        kind: "info",
        text: "پرونده مراقبت آماده شد.",
      });
      void queryClient.invalidateQueries({ queryKey: ["careMatching"] });
    },
    onError: (err) => {
      setBannerMessage({
        kind: "error",
        text: describeConsultationError(err),
      });
    },
  });

  const cancelRequestMutation = useMutation({
    mutationFn: (careRequestId: string) =>
      careMatchingApi.cancelCareRequest(careRequestId, "لغو توسط بیمار"),
    onSuccess: () => {
      setBannerMessage({
        kind: "info",
        text: "درخواست تطبیق لغو شد.",
      });
      void queryClient.invalidateQueries({ queryKey: ["careMatching"] });
    },
    onError: (err) => {
      setBannerMessage({
        kind: "error",
        text: describeConsultationError(err),
      });
    },
  });

  const cancelAssignmentMutation = useMutation({
    mutationFn: (assignmentId: string) =>
      careMatchingApi.cancelAssignment(assignmentId, "لغو توسط بیمار"),
    onSuccess: () => {
      setBannerMessage({
        kind: "info",
        text: "تخصیص مراقبت پیش از شروع جلسه لغو شد.",
      });
      void queryClient.invalidateQueries({ queryKey: ["careMatching"] });
    },
    onError: (err) => {
      setBannerMessage({
        kind: "error",
        text: describeConsultationError(err),
      });
    },
  });

  const checkoutMutation = useMutation({
    mutationFn: (vars: { caseId: string; serviceTypeKey: "pharmacist" | "doctor" }) =>
      consultationCommerceApi.createOrder({
        caseId: vars.caseId,
        method: "free_trial",
        serviceTypeKey: vars.serviceTypeKey,
        idempotencyKey: newIdempotencyKey(),
      }),
    onSuccess: () => {
      setCheckoutMessage(
        "سفارش پرداخت (آزمایشی/سهمیه) ثبت شد؛ پرداخت نهایی پس از تأیید درگاه انجام می‌شود.",
      );
    },
    onError: (err) => {
      setCheckoutMessage(describeConsultationError(err));
    },
  });

  const detail = detailQuery.data;
  const routingPath =
    detail?.safety_assessment?.routing_path ??
    detail?.care_request?.safety_routing_path;
  const activeOffer = detail?.latest_offer ?? null;
  const shortlist = detail?.shortlist ?? [];
  const assignment = detail?.assignment ?? null;

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <Header
        title="تطبیق هوشمند و غربالگری ایمنی"
        subtitle="ارزیابی قطعی ۷ لایه ایمنی و انتخاب امن متخصص (محدوده ایران)"
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {isOffline ? (
          <Card
            variant="default"
            padding="md"
            style={styles.urgentBox}
            testID="care-matching-offline-banner"
          >
            <AppText variant="bodySm" color="secondary" align="right">
              اتصال اینترنت برقرار نیست؛ درخواست‌ها پس از بازگشت اتصال ارسال
              می‌شوند. تا آن زمان از ارسال مجدد خودداری کنید.
            </AppText>
          </Card>
        ) : null}
        {bannerMessage ? (
          <Card
            variant={bannerMessage.kind === "error" ? "default" : "flat"}
            padding="md"
            style={
              bannerMessage.kind === "error" ? styles.errorBanner : undefined
            }
            testID="care-matching-banner"
          >
            <AppText
              variant="bodySm"
              color={bannerMessage.kind === "error" ? "error" : "primary"}
              align="right"
            >
              {bannerMessage.text}
            </AppText>
          </Card>
        ) : null}

        <Card variant="flat" padding="md" style={styles.urgentBox}>
          <AppText variant="labelMd" weight="bold" align="right">
            هشدار ایمنی پیش از شروع (اورژانس ۱۱۵)
          </AppText>
          <AppText variant="bodySm" color="secondary" align="right">
            {preIntakeQuery.data?.not_diagnostic_or_emergency_notice_fa ||
              "این سامانه جایگزین اورژانس یا تشخیص پزشکی حضوری نیست. در صورت بروز علائم تهدیدکننده حیات فوراً با ۱۱۵ تماس بگیرید."}
          </AppText>
          <View style={styles.chipsWrap}>
            <Chip
              label={
                preIntakeAcknowledged
                  ? "تأیید و آگاهی از محدودیت‌های ایمنی"
                  : "برای ادامه، هشدار ایمنی را تأیید کنید"
              }
              variant={preIntakeAcknowledged ? "success" : "warning"}
              onPress={() => setPreIntakeAcknowledged((v) => !v)}
            />
          </View>
        </Card>

        <Card variant="outlined" padding="lg" style={styles.sectionCard}>
          <AppText variant="headingSm" align="right">
            ۱. انتخاب روش دریافت مراقبت
          </AppText>
          <View style={styles.chipsWrap}>
            {MODE_OPTIONS.map((item) => (
              <Chip
                key={item.key}
                label={item.label}
                variant={mode === item.key ? "info" : "neutral"}
                onPress={() => setMode(item.key)}
              />
            ))}
          </View>
          <AppText variant="bodySm" color="secondary" align="right">
            {MODE_OPTIONS.find((m) => m.key === mode)?.desc}
          </AppText>

          <AppText variant="labelMd" align="right" style={styles.subLabel}>
            گروه ارائه‌دهنده در ایران (پزشک یا داروساز با سیاست مجزا):
          </AppText>
          <View style={styles.chipsWrap}>
            {PROVIDER_SCOPE_OPTIONS.map((opt) => (
              <Chip
                key={opt.key}
                label={opt.label}
                variant={providerScope === opt.key ? "info" : "neutral"}
                onPress={() => setProviderScope(opt.key)}
              />
            ))}
          </View>

          <AppText variant="labelMd" align="right" style={styles.subLabel}>
            بازه سنی بیمار (فیلتر سخت مرحله اول):
          </AppText>
          <View style={styles.chipsWrap}>
            {AGE_BAND_OPTIONS.map((opt) => (
              <Chip
                key={opt.key}
                label={opt.label}
                variant={ageBand === opt.key ? "info" : "neutral"}
                onPress={() => setAgeBand(opt.key)}
              />
            ))}
          </View>

          <AppText variant="labelMd" align="right" style={styles.subLabel}>
            زبان موردنیاز مشاوره (فیلتر سخت مرحله اول):
          </AppText>
          <View style={styles.chipsWrap}>
            {LANGUAGE_OPTIONS.map((opt) => (
              <Chip
                key={opt.key}
                label={opt.label}
                variant={requiredLanguage === opt.key ? "info" : "neutral"}
                onPress={() => setRequiredLanguage(opt.key)}
              />
            ))}
          </View>

          {mode === "SPECIFIC_PROVIDER" && targetProfileId ? (
            <Card variant="flat" padding="sm">
              {eligibilityQuery.isPending ? (
                <AppText variant="captionMd" color="secondary" align="right">
                  در حال بررسی صلاحیت زنده متخصص…
                </AppText>
              ) : eligibilityQuery.isError ? (
                <AppText variant="bodySm" color="error" align="right">
                  {describeConsultationError(eligibilityQuery.error)}
                </AppText>
              ) : eligibilityQuery.data ? (
                <View style={styles.slotPickerWrap}>
                  <AppText
                    variant="bodySm"
                    color={
                      eligibilityQuery.data.eligible_for_specific_selection
                        ? "success"
                        : "error"
                    }
                    align="right"
                  >
                    {eligibilityQuery.data.eligible_for_specific_selection
                      ? `${eligibilityQuery.data.display_name || "متخصص"} واجد شرایط بررسی است.`
                      : `انتخاب مستقیم این متخصص مجاز نیست: ${(eligibilityQuery.data.reasons ?? []).join("، ") || "سیاست انتخاب مستقیم غیرفعال است"}`}
                  </AppText>
                  {eligibilityQuery.data.eligible_for_specific_selection &&
                  (eligibilityQuery.data.available_slots ?? []).length > 0 ? (
                    <View style={styles.slotPickerWrap}>
                      <AppText variant="labelMd" align="right">
                        انتخاب نوبت (اختیاری):
                      </AppText>
                      <View style={styles.chipsWrap}>
                        {(eligibilityQuery.data.available_slots ?? []).map(
                          (slot) => (
                            <Chip
                              key={slot.slot_id}
                              label={new Date(slot.starts_at).toLocaleString(
                                "fa-IR",
                              )}
                              variant={
                                selectedSlotId === slot.slot_id
                                  ? "info"
                                  : "neutral"
                              }
                              onPress={() =>
                                setSelectedSlotId(
                                  selectedSlotId === slot.slot_id
                                    ? null
                                    : slot.slot_id,
                                )
                              }
                            />
                          ),
                        )}
                      </View>
                      {checkoutMessage ? (
                        <AppText
                          variant="captionMd"
                          color="secondary"
                          align="right"
                        >
                          {checkoutMessage}
                        </AppText>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : null}
            </Card>
          ) : null}

          <Button
            title="شروع ارزیابی ایمنی و تطبیق هوشمند"
            onPress={() => createMutation.mutate()}
            loading={createMutation.isPending}
            disabled={createMutation.isPending || isOffline}
            fullWidth
            testID="care-matching-submit-btn"
          />
        </Card>

        {detail ? (
          <Card variant="outlined" padding="lg" style={styles.sectionCard}>
            <AppText variant="headingSm" align="right">
              ۲. نتیجه ارزیابی ایمنی و وضعیت تطبیق
            </AppText>

            {routingPath === "EMERGENCY" ? (
              <Card
                variant="default"
                padding="md"
                style={styles.emergencyBox}
                testID="matching-safety-emergency"
              >
                <AppText
                  variant="labelLg"
                  color="error"
                  weight="bold"
                  align="right"
                >
                  توقف فوری — ارجاع به اورژانس (۱۱۵)
                </AppText>
                <AppText variant="bodySm" color="error" align="right">
                  {detail.emergency_notice_fa ||
                    "علائم خطرساز یا شرایط اورژانسی شناسایی شد. مشاوره آنلاین و تطبیق خودکار به طور کامل متوقف شد؛ لطفاً فوراً با اورژانس ۱۱۵ تماس بگیرید."}
                </AppText>
              </Card>
            ) : routingPath === "URGENT_CLINICAL_REVIEW" ? (
              <Card
                variant="default"
                padding="md"
                style={styles.urgentBox}
                testID="matching-safety-urgent"
              >
                <AppText variant="labelLg" weight="bold" align="right">
                  نیازمند بررسی فوری بالینی
                </AppText>
                <AppText variant="bodySm" color="secondary" align="right">
                  درخواست شما در صف ارجاع فوری تیم بالینی قرار گرفت و تا پیش از ترخیص بالینی، تخصیص خودکار فعال نمی‌شود.
                </AppText>
              </Card>
            ) : (
              <AppText variant="bodySm" color="success" align="right">
                نتیجه ایمنی: عادی و مجاز برای تطبیق (وضعیت پرونده:{" "}
                {detail.care_request.status})
              </AppText>
            )}

            {activeOffer ? (
              <Card variant="flat" padding="md" style={styles.offerCard}>
                <AppText variant="labelMd" align="right">
                  پیشنهاد تک‌نوبتی شماره {activeOffer.sequence_no} (وضعیت:{" "}
                  {activeOffer.status})
                </AppText>
                {activeOffer.provider_display_name ? (
                  <AppText variant="bodySm" align="right">
                    متخصص: {activeOffer.provider_display_name}
                    {activeOffer.provider_type === "doctor"
                      ? " (پزشک)"
                      : " (داروساز)"}
                  </AppText>
                ) : null}
                {(activeOffer.provider_verified_specialties ?? []).length > 0 ? (
                  <AppText variant="captionMd" color="success" align="right">
                    تخصص تأییدشده:{" "}
                    {(activeOffer.provider_verified_specialties ?? []).join(
                      "، ",
                    )}
                  </AppText>
                ) : null}
                {activeOffer.provider_service_pricing?.price_minor != null ? (
                  <AppText variant="captionMd" color="secondary" align="right">
                    تعرفه:{" "}
                    {activeOffer.provider_service_pricing.price_minor.toLocaleString(
                      "fa-IR",
                    )}{" "}
                    {activeOffer.provider_service_pricing.currency ?? "IRR"}
                    {activeOffer.provider_service_pricing.duration_minutes
                      ? ` — مدت ${activeOffer.provider_service_pricing.duration_minutes} دقیقه`
                      : ""}
                  </AppText>
                ) : null}
                {activeOffer.status === "PROVIDER_ACCEPTED" ? (
                  <View style={styles.rowActions}>
                    <Button
                      title="تأیید نهایی و انتخاب متخصص"
                      onPress={() =>
                        confirmOfferMutation.mutate({
                          offerId: activeOffer.offer_id,
                          confirm: true,
                        })
                      }
                      size="sm"
                      testID="patient-confirm-offer-btn"
                    />
                    <Button
                      title="انصراف و نفر بعدی"
                      variant="outline"
                      onPress={() =>
                        confirmOfferMutation.mutate({
                          offerId: activeOffer.offer_id,
                          confirm: false,
                        })
                      }
                      size="sm"
                    />
                  </View>
                ) : (
                  <AppText variant="captionMd" color="secondary" align="right">
                    انقضای پاسخ:{" "}
                    {new Date(activeOffer.expires_at).toLocaleTimeString(
                      "fa-IR",
                    )}
                  </AppText>
                )}
              </Card>
            ) : null}

            {!assignment && shortlist.length === 0 && !activeOffer ? (
              <AppText variant="captionMd" color="secondary" align="right">
                در حال جست‌وجوی متخصص واجد شرایط… فهرست کوتاه پس از تکمیل
                ارزیابی مرحله اول نمایش داده می‌شود.
              </AppText>
            ) : null}

            {shortlist.length > 0 && !assignment ? (
              <View style={styles.shortlistWrap}>
                <AppText variant="labelMd" align="right">
                  فهرست کوتاه هوشمند (حداکثر ۵ متخصص واجد شرایط):
                </AppText>
                {shortlist.map((cand) => (
                  <Card
                    key={cand.provider_user_id}
                    variant="flat"
                    padding="md"
                  >
                    <AppText variant="labelMd" align="right">
                      رتبه {cand.rank_position ?? "—"} —{" "}
                      {cand.display_name ||
                        (cand.provider_type === "doctor" ? "پزشک" : "داروساز")}{" "}
                      (امتیاز کل: {cand.total_score})
                    </AppText>
                    {(cand.verified_specialties ?? cand.specialties ?? [])
                      .length > 0 ? (
                      <AppText variant="captionMd" color="success" align="right">
                        تخصص تأییدشده:{" "}
                        {(
                          cand.verified_specialties ??
                          cand.specialties ??
                          []
                        ).join("، ")}
                      </AppText>
                    ) : null}
                    {(cand.declared_interests ?? []).length > 0 ? (
                      <AppText
                        variant="captionMd"
                        color="secondary"
                        align="right"
                      >
                        حوزه علاقه‌مندی اعلامی (غیررسمی):{" "}
                        {(cand.declared_interests ?? []).join("، ")}
                      </AppText>
                    ) : null}
                    {cand.experience_summary ? (
                      <AppText
                        variant="captionMd"
                        color="secondary"
                        align="right"
                      >
                        مدرک/سابقه: {cand.experience_summary}
                      </AppText>
                    ) : null}
                    {cand.price_minor != null ? (
                      <AppText
                        variant="captionMd"
                        color="secondary"
                        align="right"
                      >
                        تعرفه پایه: {cand.price_minor.toLocaleString("fa-IR")}{" "}
                        {cand.currency ?? "IRR"}
                      </AppText>
                    ) : null}
                    {cand.next_slot_starts_at ? (
                      <AppText
                        variant="captionMd"
                        color="secondary"
                        align="right"
                      >
                        اولین نوبت آزاد:{" "}
                        {new Date(cand.next_slot_starts_at).toLocaleString(
                          "fa-IR",
                        )}
                      </AppText>
                    ) : null}
                    {(cand.reasons_fa ?? []).length > 0 ? (
                      <AppText
                        variant="captionMd"
                        color="secondary"
                        align="right"
                      >
                        دلیل انتخاب: {(cand.reasons_fa ?? []).join("؛ ")}
                      </AppText>
                    ) : null}
                    <Button
                      title="ارسال پیشنهاد به این متخصص"
                      size="sm"
                      disabled={
                        selectCandidateMutation.isPending || isOffline
                      }
                      onPress={() =>
                        selectCandidateMutation.mutate({
                          careRequestId: detail.care_request.care_request_id,
                          providerUserId: cand.provider_user_id,
                          slotId: cand.next_slot_id,
                        })
                      }
                    />
                  </Card>
                ))}
              </View>
            ) : null}

            {assignment ? (
              <Card variant="flat" padding="md" style={styles.offerCard}>
                <AppText variant="labelMd" color="success" align="right">
                  تخصیص قطعی با وضعیت {assignment.status}
                </AppText>
                <View style={styles.rowActions}>
                  <Button
                    title={
                      assignment.service_case_id
                        ? "ورود به پرونده مراقبت"
                        : "شروع جلسه مراقبت (CareSession)"
                    }
                    onPress={() => {
                      if (assignment.service_case_id) {
                        navigationRef.navigate(Routes.Consultation.CaseDetail, {
                          caseId: assignment.service_case_id,
                        });
                      } else {
                        startSessionMutation.mutate(assignment.assignment_id);
                      }
                    }}
                    testID="start-care-session-btn"
                  />
                  {assignment.service_case_id ? (
                    <Button
                      title="ثبت سفارش پرداخت"
                      variant="outline"
                      loading={checkoutMutation.isPending}
                      onPress={() =>
                        checkoutMutation.mutate({
                          caseId: assignment.service_case_id as string,
                          serviceTypeKey:
                            assignment.provider_type === "doctor"
                              ? "doctor"
                              : "pharmacist",
                        })
                      }
                    />
                  ) : null}
                  {assignment.status !== "SESSION_STARTED" ? (
                    <Button
                      title="لغو تخصیص"
                      variant="outline"
                      loading={cancelAssignmentMutation.isPending}
                      onPress={() =>
                        cancelAssignmentMutation.mutate(
                          assignment.assignment_id,
                        )
                      }
                    />
                  ) : null}
                </View>
                {checkoutMessage ? (
                  <AppText variant="captionMd" color="secondary" align="right">
                    {checkoutMessage}
                  </AppText>
                ) : null}
              </Card>
            ) : null}

            {detail && !assignment ? (
              <Button
                title="لغو درخواست تطبیق"
                variant="outline"
                loading={cancelRequestMutation.isPending}
                onPress={() =>
                  cancelRequestMutation.mutate(
                    detail.care_request.care_request_id,
                  )
                }
              />
            ) : null}
          </Card>
        ) : null}

        <Card variant="outlined" padding="lg" style={styles.sectionCard}>
          <AppText variant="headingSm" align="right">
            ۳. درخواست‌های تطبیق من
          </AppText>
          {requestsQuery.isPending ? (
            <LoadingState message="در حال بارگذاری درخواست‌ها…" />
          ) : requestsQuery.isError ? (
            <ErrorState
              message="دریافت درخواست‌ها ناموفق بود."
              detail={describeConsultationError(requestsQuery.error)}
              onRetry={() => void requestsQuery.refetch()}
            />
          ) : (requestsQuery.data ?? []).length === 0 ? (
            <AppText variant="bodySm" color="secondary" align="right">
              هنوز درخواست تطبیقی ثبت نکرده‌اید.
            </AppText>
          ) : (
            <View style={styles.shortlistWrap}>
              {(requestsQuery.data ?? []).map((req) => (
                <Card key={req.care_request_id} variant="flat" padding="sm">
                  <View style={styles.rowBetween}>
                    <Button
                      title="مشاهده جزئیات"
                      size="sm"
                      variant="outline"
                      onPress={() => setSelectedRequestId(req.care_request_id)}
                    />
                    <View style={styles.flexOne}>
                      <AppText variant="labelMd" align="right">
                        {req.request_mode} — {req.status}
                      </AppText>
                      <AppText
                        variant="captionMd"
                        color="secondary"
                        align="right"
                      >
                        ایمنی: {req.safety_routing_path ?? "ارزیابی‌نشده"} |
                        کشور: {req.physical_country_code}
                      </AppText>
                    </View>
                  </View>
                </Card>
              ))}
            </View>
          )}
        </Card>
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    content: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["6xl"],
      gap: theme.spacing.md,
    },
    sectionCard: { gap: theme.spacing.md },
    chipsWrap: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
    },
    subLabel: { marginTop: theme.spacing.xs },
    errorBanner: {
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.status.error,
    },
    emergencyBox: {
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.status.error,
      gap: theme.spacing.xs,
    },
    urgentBox: {
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.status.warning,
      gap: theme.spacing.xs,
    },
    offerCard: { gap: theme.spacing.sm },
    shortlistWrap: { gap: theme.spacing.sm },
    slotPickerWrap: { gap: theme.spacing.sm },
    rowActions: {
      flexDirection: "row-reverse",
      gap: theme.spacing.sm,
      flexWrap: "wrap",
    },
    rowBetween: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    flexOne: { flex: 1 },
  });
