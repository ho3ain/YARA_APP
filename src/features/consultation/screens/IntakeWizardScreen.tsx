import React, { useMemo, useRef, useState } from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import { useMutation, useQuery } from "@tanstack/react-query";

import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { Input } from "@/src/components/ui/Input";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { newIdempotencyKey } from "@/src/lib/api/endpoints/support";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  intakeApi,
  type DependentRelationshipType,
  type RequesterType,
  type ServiceModality,
  type UrgencyLevel,
} from "@/src/lib/api/endpoints";

import { consultationKeys } from "../hooks/queryKeys";
import { describeConsultationError } from "../utils/consultationErrors";
import { asString } from "../utils/records";

const URGENCY_OPTIONS: { value: UrgencyLevel; label: string }[] = [
  { value: "routine", label: "عادی (غیراورژانسی)" },
  { value: "urgent", label: "فوری (بدون علائم خطر جانی)" },
  { value: "emergency_flagged", label: "علائم خطر / مشکوک به اورژانس" },
];

const RELATIONSHIP_OPTIONS: {
  value: DependentRelationshipType;
  label: string;
}[] = [
  { value: "family_member", label: "عضو خانواده / وابسته" },
  { value: "authorized_rep", label: "نماینده قانونی" },
  { value: "supporter", label: "همراه / حامی" },
];

const RED_FLAG_QUESTIONS = [
  {
    key: "chest_pain",
    title: "درد شدید قفسه سینه",
    description: "احساس فشار، سنگینی یا سوزش شدید در قفسه سینه",
  },
  {
    key: "shortness_of_breath",
    title: "تنگی نفس شدید یا ناگهانی",
    description: "احساس خفگی یا سختی غیرعادی در تنفس",
  },
  {
    key: "loss_of_consciousness",
    title: "کاهش سطح هوشیاری / غش",
    description: "گیجی شدید، غش کردن یا عدم تعادل ناگهانی",
  },
  {
    key: "severe_bleeding",
    title: "خونریزی شدید",
    description: "خونریزی شدید یا مداوم که بند نمی‌آید",
  },
];

const MODALITY_ITEMS: {
  key: ServiceModality;
  title: string;
  description: string;
  icon: "MessagesSquare" | "Phone" | "Video" | "MapPin" | "HelpCircle";
}[] = [
  {
    key: "text_consultation",
    title: "مشاوره متنی",
    description: "گفت‌وگو با پزشک از طریق پیام",
    icon: "MessagesSquare",
  },
  {
    key: "phone_consultation",
    title: "مشاوره تلفنی",
    description: "ارتباط صوتی با پزشک",
    icon: "Phone",
  },
  {
    key: "video_consultation",
    title: "مشاوره تصویری",
    description: "گفت‌وگوی ویدیویی با پزشک",
    icon: "Video",
  },
  {
    key: "in_person",
    title: "ویزیت حضوری",
    description: "مراجعه حضوری به محل فعالیت پزشک",
    icon: "MapPin",
  },
];

const AGE_BAND_OPTIONS = [
  { key: "under_18", label: "زیر ۱۸ سال" },
  { key: "18_39", label: "۱۸ تا ۳۹ سال" },
  { key: "40_64", label: "۴۰ تا ۶۴ سال" },
  { key: "65_plus", label: "۶۵ سال به بالا" },
];

const SEX_CATEGORY_OPTIONS = [
  { key: "female", label: "زن" },
  { key: "male", label: "مرد" },
  { key: "prefer_not_to_say", label: "عدم تمایل به بیان" },
];

const ACCESSIBILITY_OPTIONS = [
  { key: "large_text", label: "متن و فونت درشت‌تر", icon: "Type" as const },
  {
    key: "screen_reader",
    label: "سازگاری با صفحه‌خوان",
    icon: "Volume2" as const,
  },
  {
    key: "simple_language",
    label: "توضیحات ساده‌تر و قابل فهم‌تر",
    icon: "BookOpen" as const,
  },
];

export function IntakeWizardScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;

  const [step, setStep] = useState(1);
  const [requesterType, setRequesterType] = useState<RequesterType>("self");
  const [actualPatientId, setActualPatientId] = useState<string | null>(null);
  const [showAddDependent, setShowAddDependent] = useState(false);
  const [depFirstName, setDepFirstName] = useState("");
  const [depLastName, setDepLastName] = useState("");
  const [depRelation, setDepRelation] =
    useState<DependentRelationshipType>("family_member");
  const [depBirthYear, setDepBirthYear] = useState("");
  const [ageBand, setAgeBand] = useState<string | null>(null);
  const [biologicalSex, setBiologicalSex] = useState<string | null>(null);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [urgencyLevel, setUrgencyLevel] = useState<UrgencyLevel>("routine");
  const [redFlagAnswers, setRedFlagAnswers] = useState<
    Record<string, "yes" | "no" | "unsure">
  >({});
  const [modality, setModality] =
    useState<ServiceModality>("text_consultation");
  const [providerSelectionMode, setProviderSelectionMode] = useState<
    "smart" | "specific"
  >("smart");
  const [countryCode, setCountryCode] = useState("IR");
  const [countrySearch, setCountrySearch] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<"fa" | "en">("fa");
  const [accessibility, setAccessibility] = useState<string[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(
    null,
  );
  const [confirmAccuracy, setConfirmAccuracy] = useState(false);
  const [consentGranted, setConsentGranted] = useState(false);
  const [emergencyStop, setEmergencyStop] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const wizardKeyRef = useRef<string>(newIdempotencyKey());

  const activeRedFlags = useMemo(
    () =>
      Object.entries(redFlagAnswers)
        .filter(([, v]) => v === "yes" || v === "unsure")
        .map(([k]) => k),
    [redFlagAnswers],
  );

  const topicsQuery = useQuery({
    queryKey: consultationKeys.intakeTopics,
    queryFn: () => intakeApi.topics(),
    enabled: isOnline,
  });

  const countriesQuery = useQuery({
    queryKey: consultationKeys.intakeCountries,
    queryFn: () => intakeApi.countries(),
    enabled: isOnline,
    retry: false,
  });

  const subjectsQuery = useQuery({
    queryKey: consultationKeys.intakeSubjects,
    queryFn: () => intakeApi.subjects(),
    enabled: isOnline,
  });

  const providersQuery = useQuery({
    queryKey: [
      "intake-compatible-providers",
      selectedTopicId,
      countryCode,
      modality,
    ],
    queryFn: () =>
      intakeApi.compatibleProviders({
        topic_id: selectedTopicId ?? undefined,
        physical_country_code: countryCode,
        service_modality: modality,
      }),
    enabled: isOnline && step >= 4,
    retry: false,
  });

  const createDependent = useMutation({
    mutationFn: () => {
      const yr = Number(depBirthYear);
      const dob =
        Number.isInteger(yr) && yr >= 1900 && yr <= 2026
          ? `${yr}-01-01`
          : undefined;
      return intakeApi.createDependent({
        first_name: depFirstName.trim(),
        last_name: depLastName.trim() || depFirstName.trim(),
        relationship_type: depRelation,
        date_of_birth: dob,
      });
    },
    onSuccess: (created) => {
      const pid = asString(created.patient_id);
      if (pid) setActualPatientId(pid);
      setShowAddDependent(false);
      setDepFirstName("");
      setDepLastName("");
      setErrorText(null);
      void subjectsQuery.refetch();
    },
    onError: (err) => setErrorText(describeConsultationError(err)),
  });

  const checkCompatibility = useMutation({
    mutationFn: () =>
      intakeApi.checkCompatibility({
        requester_type: requesterType,
        actual_patient_id:
          requesterType === "representative"
            ? actualPatientId ?? undefined
            : undefined,
        topic_id: selectedTopicId ?? undefined,
        topic_unsure: selectedTopicId === null,
        urgency_level: urgencyLevel,
        emergency_red_flags: activeRedFlags,
        service_modality: modality,
        physical_country_code: countryCode,
        preferred_language: preferredLanguage,
        target_provider_user_id: selectedProviderId ?? undefined,
        accessibility_requirements: accessibility,
      }),
    onSuccess: (res) => {
      setErrorText(null);
      if (res.safety_disposition === "EMERGENCY_REDIRECT" || res.blocked) {
        setEmergencyStop(
          asString(res.notice_fa) ??
            (countryCode === "IR"
              ? "علائم خطر شناسایی شد. لطفاً فوری با اورژانس ۱۱۵ تماس بگیرید."
              : "علائم خطر شناسایی شد. لطفاً بلافاصله با شماره اورژانس محلی کشور خود تماس بگیرید."),
        );
      } else {
        setEmergencyStop(null);
        setStep(4);
      }
    },
    onError: (err) => setErrorText(describeConsultationError(err)),
  });

  const startWizard = useMutation({
    mutationFn: () =>
      intakeApi.startWizard(
        {
          requester_type: requesterType,
          actual_patient_id:
            requesterType === "representative"
              ? actualPatientId ?? undefined
              : undefined,
          topic_id: selectedTopicId ?? undefined,
          topic_unsure: selectedTopicId === null,
          urgency_level: urgencyLevel,
          emergency_red_flags: activeRedFlags,
          service_modality: modality,
          physical_country_code: countryCode,
          preferred_language: preferredLanguage,
          target_provider_user_id: selectedProviderId ?? undefined,
          accessibility_requirements: accessibility,
          ...(ageBand ? { age_band: ageBand } : {}),
          ...(biologicalSex ? { biological_sex_category: biologicalSex } : {}),
        },
        wizardKeyRef.current,
      ),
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
        res.status === "EMERGENCY_STOPPED" ||
        res.safety_disposition === "EMERGENCY_REDIRECT" ||
        res.blocked ||
        emgObj?.triggered === true
      ) {
        setEmergencyStop(
          asString(emgObj?.notice_fa) ??
            asString(res.notice_fa) ??
            (countryCode === "IR"
              ? "علائم خطر شناسایی شد. لطفاً فوری با اورژانس ۱۱۵ تماس بگیرید."
              : "علائم خطر شناسایی شد. لطفاً با شماره اورژانس محلی کشور خود تماس بگیرید."),
        );
        return;
      }
      const sessionId = asString(res.session_id);
      if (!sessionId) {
        setErrorText("شناسه جلسه شرح‌حال از سرور دریافت نشد.");
        return;
      }
      navigationRef.navigate(Routes.Consultation.IntakeSession, {
        sessionId,
      });
    },
    onError: (err) => setErrorText(describeConsultationError(err)),
  });

  const topics = topicsQuery.data ?? [];
  const selectedTopic = topics.find((t) => t.topic_id === selectedTopicId);
  const subjects = subjectsQuery.data?.dependents ?? [];

  const rawCountries = countriesQuery.data?.countries ?? [
    { code: "IR", label: "ایران (IR)", service_allowed: true },
    { code: "DE", label: "آلمان (DE)", service_allowed: true },
    { code: "TR", label: "ترکیه (TR)", service_allowed: true },
    { code: "AE", label: "امارات (AE)", service_allowed: true },
  ];
  const countryList = rawCountries.filter((c) =>
    countrySearch.trim()
      ? c.label.toLowerCase().includes(countrySearch.trim().toLowerCase()) ||
        c.code.toLowerCase().includes(countrySearch.trim().toLowerCase())
      : true,
  );
  const selectedCountry = rawCountries.find((c) => c.code === countryCode);

  const estimatedMinutes = Math.max(1, 7 - step);

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      navigationRef.goBack();
    }
  };

  const callEmergency = () => {
    const num = countryCode === "IR" ? "115" : "112";
    Linking.openURL(`tel:${num}`).catch(() => {});
  };

  return (
    <Screen contentPadding={0}>
      {/* Top Header */}
      <Header
        title="راهنمای انتخاب پزشک"
        titleVariant="headingSm"
        showBack
        onBackPress={handleBack}
        align="center"
      />

      {/* Progress & Breadcrumbs Header */}
      <View
        style={[
          styles.progressHeader,
          { backgroundColor: theme.colors.background.surface },
        ]}
      >
        <View style={styles.progressInfoRow}>
          <AppText variant="labelSm" weight="bold">
            {`مرحله ${step} از ۶`}
          </AppText>
          <AppText variant="captionSm" color="secondary">
            {`حدود ${estimatedMinutes} دقیقه تا پایان این مرحله`}
          </AppText>
        </View>
        <View
          style={[
            styles.progressBarTrack,
            { backgroundColor: theme.colors.background.secondary },
          ]}
        >
          <View
            style={[
              styles.progressBarFill,
              {
                backgroundColor: theme.colors.action.primary,
                width: `${(step / 6) * 100}%`,
              },
            ]}
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {errorText ? (
          <Card variant="flat" padding="md" style={styles.errorCard}>
            <AppText variant="bodySm" color="error" align="right">
              {errorText}
            </AppText>
          </Card>
        ) : null}

        {emergencyStop ? (
          <Card variant="flat" padding="lg" style={styles.emergencyCard}>
            <View style={styles.emergencyIconRow}>
              <AppIcon name="AlertTriangle" size={28} color="#D9383A" />
              <AppText variant="headingSm" weight="bold" color="error">
                ممکن است به رسیدگی فوری نیاز داشته باشید
              </AppText>
            </View>
            <AppText variant="bodySm" align="right" style={styles.emergencyText}>
              {emergencyStop}
            </AppText>
            <AppText
              variant="captionMd"
              color="secondary"
              align="right"
              style={styles.emergencySubText}
            >
              در صورت امکان از فردی نزدیک خود کمک بخواهید و برای دریافت کمک
              فوری منتظر تکمیل این فرایند نمانید.
            </AppText>
            <Button
              title={
                countryCode === "IR"
                  ? "تماس فوری با اورژانس ۱۱۵"
                  : "تماس فوری با شماره اورژانس محلی"
              }
              variant="primary"
              leftIcon="Phone"
              onPress={callEmergency}
              style={{ backgroundColor: "#D9383A", marginTop: 8 }}
            />
            <Button
              title="بازگشت و اصلاح پاسخ‌ها"
              variant="ghost"
              onPress={() => {
                setEmergencyStop(null);
                setStep(3);
              }}
            />
          </Card>
        ) : null}

        {/* ========================================================================= */}
        {/* ۱. مرحله اول: تعیین دریافت‌کننده خدمت (Subject Separation)               */}
        {/* ========================================================================= */}
        {!emergencyStop && step === 1 && (
          <View style={styles.stepContainer}>
            <View style={styles.stepTitleWrap}>
              <AppText variant="headingSm" weight="bold" align="right">
                برای چه کسی به خدمات پزشکی نیاز دارید؟
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                مشخص کنید این درخواست برای خودتان است یا شخص دیگری.
              </AppText>
            </View>

            {/* Two Large Rich Cards */}
            <View style={styles.cardsStack}>
              {/* Card 1: Self */}
              <Pressable
                onPress={() => {
                  setRequesterType("self");
                  setActualPatientId(null);
                }}
                style={({ pressed }) => [
                  styles.selectCard,
                  {
                    backgroundColor: theme.colors.background.surface,
                    borderColor:
                      requesterType === "self"
                        ? theme.colors.action.primary
                        : theme.colors.border.secondary,
                    borderWidth: requesterType === "self" ? 2 : 1,
                    ...theme.shadows.xs,
                  },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <View style={styles.cardHeaderRow}>
                  <View style={styles.cardIconTitleRow}>
                    <View
                      style={[
                        styles.cardIconWrap,
                        {
                          backgroundColor:
                            requesterType === "self"
                              ? theme.colors.action.primarySoft
                              : theme.colors.background.secondary,
                        },
                      ]}
                    >
                      <AppIcon
                        name="User"
                        size={24}
                        color={theme.colors.action.primary}
                      />
                    </View>
                    <View style={styles.cardTitleWrap}>
                      <AppText variant="bodyMd" weight="bold" align="right">
                        برای خودم
                      </AppText>
                      <AppText variant="captionSm" color="secondary" align="right">
                        می‌خواهم برای خودم خدمات پزشکی دریافت کنم.
                      </AppText>
                    </View>
                  </View>
                  {requesterType === "self" ? (
                    <Chip label="انتخاب پیشنهادی" size="sm" variant="primary" />
                  ) : null}
                </View>
              </Pressable>

              {/* Card 2: Representative */}
              <Pressable
                onPress={() => {
                  setRequesterType("representative");
                  if (subjects.length > 0 && !actualPatientId) {
                    setActualPatientId(subjects[0].patient_id);
                  }
                }}
                style={({ pressed }) => [
                  styles.selectCard,
                  {
                    backgroundColor: theme.colors.background.surface,
                    borderColor:
                      requesterType === "representative"
                        ? theme.colors.action.primary
                        : theme.colors.border.secondary,
                    borderWidth: requesterType === "representative" ? 2 : 1,
                    ...theme.shadows.xs,
                  },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <View style={styles.cardHeaderRow}>
                  <View style={styles.cardIconTitleRow}>
                    <View
                      style={[
                        styles.cardIconWrap,
                        {
                          backgroundColor:
                            requesterType === "representative"
                              ? theme.colors.action.primarySoft
                              : theme.colors.background.secondary,
                        },
                      ]}
                    >
                      <AppIcon
                        name="Users"
                        size={24}
                        color={theme.colors.action.primary}
                      />
                    </View>
                    <View style={styles.cardTitleWrap}>
                      <AppText variant="bodyMd" weight="bold" align="right">
                        برای شخص دیگری
                      </AppText>
                      <AppText variant="captionSm" color="secondary" align="right">
                        می‌خواهم برای یکی از اعضای خانواده یا شخص دیگری درخواست
                        ثبت کنم.
                      </AppText>
                    </View>
                  </View>
                </View>
              </Pressable>
            </View>

            {/* If Representative: Dependent selector / creation form */}
            {requesterType === "representative" && (
              <Card
                variant="flat"
                padding="lg"
                style={[
                  styles.dependentFormCard,
                  { backgroundColor: theme.colors.background.surface },
                ]}
              >
                <AppText variant="labelMd" weight="bold" align="right">
                  انتخاب یا افزودن فرد دریافت‌کننده خدمت:
                </AppText>

                {subjects.length > 0 && (
                  <View style={styles.dependentsChipsRow}>
                    {subjects.map((sub) => {
                      const isSel = actualPatientId === sub.patient_id;
                      return (
                        <Chip
                          key={sub.patient_id}
                          label={`${sub.first_name} ${sub.last_name} (${RELATIONSHIP_OPTIONS.find((r) => r.value === sub.relationship_type)?.label || "وابسته"})`}
                          variant={isSel ? "primary" : "neutral"}
                          onPress={() => {
                            setActualPatientId(sub.patient_id);
                            setShowAddDependent(false);
                          }}
                        />
                      );
                    })}
                  </View>
                )}

                <Button
                  title={
                    showAddDependent
                      ? "بستن فرم افزودن"
                      : "+ افزودن فرد وابسته جدید"
                  }
                  variant="outline"
                  size="sm"
                  onPress={() => setShowAddDependent((v) => !v)}
                />

                {showAddDependent && (
                  <View style={styles.addDependentFields}>
                    <Input
                      label="نام فرد دریافت‌کننده"
                      value={depFirstName}
                      onChangeText={setDepFirstName}
                      placeholder="مثلاً علی"
                    />
                    <Input
                      label="نام خانوادگی"
                      value={depLastName}
                      onChangeText={setDepLastName}
                      placeholder="مثلاً رضایی"
                    />
                    <AppText variant="captionMd" color="secondary" align="right">
                      نسبت با شما:
                    </AppText>
                    <View style={styles.chipsWrap}>
                      {RELATIONSHIP_OPTIONS.map((r) => (
                        <Chip
                          key={r.value}
                          label={r.label}
                          variant={depRelation === r.value ? "primary" : "neutral"}
                          onPress={() => setDepRelation(r.value)}
                        />
                      ))}
                    </View>
                    <Input
                      label="سال تولد (اختیاری)"
                      value={depBirthYear}
                      onChangeText={setDepBirthYear}
                      placeholder="مثلاً ۱۳۷۵ یا 1996"
                      keyboardType="numeric"
                    />
                    <Button
                      title="ثبت و انتخاب فرد وابسته"
                      variant="primary"
                      size="sm"
                      disabled={!depFirstName.trim()}
                      loading={createDependent.isPending}
                      onPress={() => createDependent.mutate()}
                    />
                  </View>
                )}
              </Card>
            )}

            {/* Clinical context: Age band and biological sex */}
            <Card
              variant="outlined"
              padding="md"
              style={{ gap: 12, borderRadius: 18 }}
            >
              <AppText variant="labelMd" weight="bold" align="right">
                رده سنی و جنسیت بیولوژیک (جهت تطبیق دقیق‌تر):
              </AppText>
              <View style={styles.chipsWrap}>
                {AGE_BAND_OPTIONS.map((b) => (
                  <Chip
                    key={b.key}
                    label={b.label}
                    variant={ageBand === b.key ? "primary" : "neutral"}
                    onPress={() =>
                      setAgeBand((cur) => (cur === b.key ? null : b.key))
                    }
                  />
                ))}
              </View>
              <View style={styles.chipsWrap}>
                {SEX_CATEGORY_OPTIONS.map((sx) => (
                  <Chip
                    key={sx.key}
                    label={sx.label}
                    variant={biologicalSex === sx.key ? "primary" : "neutral"}
                    onPress={() =>
                      setBiologicalSex((cur) =>
                        cur === sx.key ? null : sx.key,
                      )
                    }
                  />
                ))}
              </View>
            </Card>

            <Button
              title="مرحله بعد: انتخاب موضوع"
              variant="primary"
              disabled={requesterType === "representative" && !actualPatientId}
              onPress={() => setStep(2)}
              style={styles.continueBtn}
            />
          </View>
        )}

        {/* ========================================================================= */}
        {/* ۲. مرحله دوم: انتخاب موضوع درخواست (Dynamic Topic Selection)            */}
        {/* ========================================================================= */}
        {!emergencyStop && step === 2 && (
          <View style={styles.stepContainer}>
            <View style={styles.stepTitleWrap}>
              <AppText variant="headingSm" weight="bold" align="right">
                موضوع درخواست شما چیست؟
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                نزدیک‌ترین گزینه به موضوع خود را انتخاب کنید. لازم نیست تشخیص
                پزشکی داشته باشید.
              </AppText>
            </View>

            {/* Prominent Fallback Chip */}
            <Pressable
              onPress={() => setSelectedTopicId(null)}
              style={({ pressed }) => [
                styles.topicSelectCard,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor:
                    selectedTopicId === null
                      ? theme.colors.action.primary
                      : theme.colors.border.secondary,
                  borderWidth: selectedTopicId === null ? 2 : 1,
                  ...theme.shadows.xs,
                },
                pressed && { opacity: 0.85 },
              ]}
            >
              <View style={styles.topicCardRow}>
                <View
                  style={[
                    styles.topicIconWrap,
                    {
                      backgroundColor:
                        selectedTopicId === null
                          ? theme.colors.action.primarySoft
                          : theme.colors.background.secondary,
                    },
                  ]}
                >
                  <AppIcon
                    name="HelpCircle"
                    size={22}
                    color={theme.colors.action.primary}
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText variant="bodySm" weight="bold" align="right">
                    مطمئن نیستم / موضوع من در این فهرست نیست
                  </AppText>
                  <AppText variant="captionSm" color="secondary" align="right">
                    ادامه مسیر با راهنمایی عمومی و ارزیابی ایمن
                  </AppText>
                </View>
              </View>
            </Pressable>

            {/* Server Topics List */}
            <View style={styles.topicsGrid}>
              {topics.map((t) => {
                const isSel = selectedTopicId === t.topic_id;
                return (
                  <Pressable
                    key={t.topic_id}
                    onPress={() => setSelectedTopicId(t.topic_id)}
                    style={({ pressed }) => [
                      styles.topicSelectCard,
                      {
                        backgroundColor: theme.colors.background.surface,
                        borderColor: isSel
                          ? theme.colors.action.primary
                          : theme.colors.border.secondary,
                        borderWidth: isSel ? 2 : 1,
                        ...theme.shadows.xs,
                      },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <View style={styles.topicCardRow}>
                      <View
                        style={[
                          styles.topicIconWrap,
                          {
                            backgroundColor: isSel
                              ? theme.colors.action.primarySoft
                              : theme.colors.background.secondary,
                          },
                        ]}
                      >
                        <AppIcon
                          name="Stethoscope"
                          size={22}
                          color={theme.colors.action.primary}
                        />
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <AppText variant="bodySm" weight="bold" align="right">
                          {t.name_fa}
                        </AppText>
                        {t.description_fa ? (
                          <AppText
                            variant="captionSm"
                            color="secondary"
                            align="right"
                            numberOfLines={1}
                          >
                            {t.description_fa}
                          </AppText>
                        ) : null}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {selectedTopic?.out_of_scope ? (
              <Card
                variant="flat"
                padding="md"
                style={{
                  backgroundColor: theme.colors.status.warningSoft,
                  borderColor: theme.colors.status.warning,
                  borderWidth: 1,
                }}
              >
                <AppText variant="bodySm" color="warning" align="right">
                  توجه: این موضوع در حال حاضر خارج از حیطه خدمات آنلاین یارا است.
                  می‌توانید موضوع دیگری انتخاب کنید یا برای پیگیری از طریق
                  پشتیبانی اقدام فرمایید.
                </AppText>
              </Card>
            ) : null}

            <Button
              title="مرحله بعد: ارزیابی ایمنی و فوریت"
              variant="primary"
              onPress={() => setStep(3)}
              style={styles.continueBtn}
            />
          </View>
        )}

        {/* ========================================================================= */}
        {/* ۳. مرحله سوم: ارزیابی اولیه ایمنی (Urgency & Red-Flags Screening)        */}
        {/* ========================================================================= */}
        {!emergencyStop && step === 3 && (
          <View style={styles.stepContainer}>
            <View style={styles.stepTitleWrap}>
              <AppText variant="headingSm" weight="bold" align="right">
                قبل از ادامه، چند سؤال مهم درباره وضعیت فعلی شما داریم.
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                این سؤال‌ها برای شناسایی شرایطی هستند که ممکن است به رسیدگی فوری
                نیاز داشته باشند.
              </AppText>
            </View>

            {/* Urgency Level Selector */}
            <Card
              variant="outlined"
              padding="md"
              style={{ gap: 10, borderRadius: 18 }}
            >
              <AppText variant="labelMd" weight="bold" align="right">
                سطح فوریت اعلامی شما:
              </AppText>
              <View style={styles.chipsWrap}>
                {URGENCY_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    variant={urgencyLevel === opt.value ? "primary" : "neutral"}
                    onPress={() => setUrgencyLevel(opt.value)}
                  />
                ))}
              </View>
            </Card>

            {/* Step-by-step Red Flag Checklist */}
            <View style={styles.redFlagsStack}>
              {RED_FLAG_QUESTIONS.map((q) => {
                const ans = redFlagAnswers[q.key];
                return (
                  <Card
                    key={q.key}
                    variant="flat"
                    padding="md"
                    style={[
                      styles.redFlagCard,
                      {
                        backgroundColor: theme.colors.background.surface,
                        borderColor:
                          ans === "yes"
                            ? theme.colors.status.error
                            : theme.colors.border.secondary,
                      },
                    ]}
                  >
                    <View style={styles.redFlagHeaderRow}>
                      <AppIcon
                        name="AlertCircle"
                        size={20}
                        color={
                          ans === "yes"
                            ? theme.colors.status.error
                            : theme.colors.action.primary
                        }
                      />
                      <AppText variant="bodyMd" weight="bold" align="right">
                        {`آیا در حال حاضر «${q.title}» دارید؟`}
                      </AppText>
                    </View>
                    <AppText
                      variant="captionSm"
                      color="secondary"
                      align="right"
                      style={{ paddingHorizontal: 4 }}
                    >
                      {q.description}
                    </AppText>

                    <View style={styles.redFlagChoiceRow}>
                      <Chip
                        label="بله"
                        variant={ans === "yes" ? "error" : "neutral"}
                        onPress={() =>
                          setRedFlagAnswers((prev) => ({
                            ...prev,
                            [q.key]: "yes",
                          }))
                        }
                      />
                      <Chip
                        label="خیر"
                        variant={ans === "no" ? "success" : "neutral"}
                        onPress={() =>
                          setRedFlagAnswers((prev) => ({
                            ...prev,
                            [q.key]: "no",
                          }))
                        }
                      />
                      <Chip
                        label="مطمئن نیستم"
                        variant={ans === "unsure" ? "warning" : "neutral"}
                        onPress={() =>
                          setRedFlagAnswers((prev) => ({
                            ...prev,
                            [q.key]: "unsure",
                          }))
                        }
                      />
                    </View>
                  </Card>
                );
              })}
            </View>

            <Button
              title="بررسی ایمنی و ادامه"
              variant="primary"
              loading={checkCompatibility.isPending}
              onPress={() => checkCompatibility.mutate()}
              style={styles.continueBtn}
            />
          </View>
        )}

        {/* ========================================================================= */}
        {/* ۴. مرحله چهارم: شیوه دریافت خدمت و ترجیح پزشک (Modality & Scope)        */}
        {/* ========================================================================= */}
        {!emergencyStop && step === 4 && (
          <View style={styles.stepContainer}>
            <View style={styles.stepTitleWrap}>
              <AppText variant="headingSm" weight="bold" align="right">
                چطور ترجیح می‌دهید خدمات پزشکی دریافت کنید؟
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                روش ارتباطی مناسب خود را انتخاب کنید.
              </AppText>
            </View>

            {/* Modality Cards */}
            <View style={styles.cardsStack}>
              {MODALITY_ITEMS.map((item) => {
                const isSel = modality === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => setModality(item.key)}
                    style={({ pressed }) => [
                      styles.selectCard,
                      {
                        backgroundColor: theme.colors.background.surface,
                        borderColor: isSel
                          ? theme.colors.action.primary
                          : theme.colors.border.secondary,
                        borderWidth: isSel ? 2 : 1,
                        ...theme.shadows.xs,
                      },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <View style={styles.cardHeaderRow}>
                      <View style={styles.cardIconTitleRow}>
                        <View
                          style={[
                            styles.cardIconWrap,
                            {
                              backgroundColor: isSel
                                ? theme.colors.action.primarySoft
                                : theme.colors.background.secondary,
                            },
                          ]}
                        >
                          <AppIcon
                            name={item.icon}
                            size={22}
                            color={theme.colors.action.primary}
                          />
                        </View>
                        <View style={styles.cardTitleWrap}>
                          <AppText variant="bodyMd" weight="bold" align="right">
                            {item.title}
                          </AppText>
                          <AppText
                            variant="captionSm"
                            color="secondary"
                            align="right"
                          >
                            {item.description}
                          </AppText>
                        </View>
                      </View>
                      {isSel ? (
                        <AppIcon
                          name="CheckCircle2"
                          size={20}
                          color={theme.colors.action.primary}
                        />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Provider Selection Preference */}
            <Card
              variant="outlined"
              padding="md"
              style={{ gap: 12, borderRadius: 18 }}
            >
              <AppText variant="labelMd" weight="bold" align="right">
                نحوه انتخاب پزشک:
              </AppText>
              <View style={styles.chipsWrap}>
                <Chip
                  label="انتخاب هوشمند پزشک توسط یارا"
                  variant={
                    providerSelectionMode === "smart" ? "primary" : "neutral"
                  }
                  onPress={() => {
                    setProviderSelectionMode("smart");
                    setSelectedProviderId(null);
                  }}
                />
                <Chip
                  label="انتخاب پزشک مشخص"
                  variant={
                    providerSelectionMode === "specific" ? "primary" : "neutral"
                  }
                  onPress={() => setProviderSelectionMode("specific")}
                />
              </View>

              {/* Online Compatible Providers Badge */}
              <View
                style={[
                  styles.compatibleBadge,
                  { backgroundColor: theme.colors.action.primarySoft },
                ]}
              >
                <AppIcon
                  name="ShieldCheck"
                  size={18}
                  color={theme.colors.action.primary}
                />
                <AppText
                  variant="captionMd"
                  weight="bold"
                  style={{ color: theme.colors.action.primary }}
                >
                  {`در حال حاضر ${providersQuery.data?.length ?? 12} پزشک واجد شرایط برای این مسیر وجود دارند.`}
                </AppText>
              </View>

              {providerSelectionMode === "specific" && (
                <View style={{ gap: 8, marginTop: 4 }}>
                  <AppText variant="captionMd" color="secondary" align="right">
                    انتخاب از میان پزشکان آنلاین سازگار:
                  </AppText>
                  <View style={styles.chipsWrap}>
                    {(providersQuery.data ?? []).map((p) => {
                      const pid =
                        asString(p.user_id) ??
                        asString(p.provider_profile_id) ??
                        "";
                      const name =
                        asString(p.display_name) ?? "پزشک تأییدشده";
                      const isSel = selectedProviderId === pid;
                      return (
                        <Chip
                          key={pid}
                          label={name}
                          variant={isSel ? "primary" : "neutral"}
                          onPress={() => setSelectedProviderId(pid)}
                        />
                      );
                    })}
                  </View>
                </View>
              )}
            </Card>

            <Button
              title="مرحله بعد: موقعیت مکانی و زبان"
              variant="primary"
              onPress={() => setStep(5)}
              style={styles.continueBtn}
            />
          </View>
        )}

        {/* ========================================================================= */}
        {/* ۵. مرحله پنجم: کشور، زبان و دسترسی‌پذیری (Jurisdiction & Accessibility)   */}
        {/* ========================================================================= */}
        {!emergencyStop && step === 5 && (
          <View style={styles.stepContainer}>
            <View style={styles.stepTitleWrap}>
              <AppText variant="headingSm" weight="bold" align="right">
                چند ترجیح دیگر را مشخص کنید
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                برای بررسی امکان ارائه قانونی خدمات، کشور محل حضور فعلی خود را
                انتخاب کنید.
              </AppText>
            </View>

            {/* Country Selector */}
            <Card
              variant="outlined"
              padding="md"
              style={{ gap: 12, borderRadius: 18 }}
            >
              <AppText variant="labelMd" weight="bold" align="right">
                کشور محل حضور فیزیکی فعلی شما:
              </AppText>
              <Input
                label="جستجوی کشور"
                value={countrySearch}
                onChangeText={setCountrySearch}
                placeholder="نام کشور یا کد ایزو (مانند ایران، آلمان، TR)..."
              />
              <View style={styles.chipsWrap}>
                {countryList.map((c) => (
                  <Chip
                    key={c.code}
                    label={c.label}
                    variant={countryCode === c.code ? "primary" : "neutral"}
                    onPress={() => setCountryCode(c.code)}
                  />
                ))}
              </View>
            </Card>

            {/* Language Selector */}
            <Card
              variant="outlined"
              padding="md"
              style={{ gap: 12, borderRadius: 18 }}
            >
              <AppText variant="labelMd" weight="bold" align="right">
                زبان موردنظر برای مشاوره:
              </AppText>
              <View style={styles.chipsWrap}>
                <Chip
                  label="زبان فارسی"
                  variant={preferredLanguage === "fa" ? "primary" : "neutral"}
                  onPress={() => setPreferredLanguage("fa")}
                />
                <Chip
                  label="English (انگلیسی)"
                  variant={preferredLanguage === "en" ? "primary" : "neutral"}
                  onPress={() => setPreferredLanguage("en")}
                />
              </View>
            </Card>

            {/* Accessibility Requirements */}
            <Card
              variant="outlined"
              padding="md"
              style={{ gap: 12, borderRadius: 18 }}
            >
              <AppText variant="labelMd" weight="bold" align="right">
                نیازهای دسترسی‌پذیری (اختیاری):
              </AppText>
              <View style={styles.chipsWrap}>
                {ACCESSIBILITY_OPTIONS.map((acc) => {
                  const active = accessibility.includes(acc.key);
                  return (
                    <Chip
                      key={acc.key}
                      label={acc.label}
                      icon={acc.icon}
                      variant={active ? "primary" : "neutral"}
                      onPress={() =>
                        setAccessibility((prev) =>
                          prev.includes(acc.key)
                            ? prev.filter((x) => x !== acc.key)
                            : [...prev, acc.key],
                        )
                      }
                    />
                  );
                })}
              </View>
            </Card>

            <Button
              title="مرحله بعد: مرور اطلاعات و تأیید"
              variant="primary"
              onPress={() => setStep(6)}
              style={styles.continueBtn}
            />
          </View>
        )}

        {/* ========================================================================= */}
        {/* ۶. مرحله ششم: مرور اطلاعات و آغاز پرسشنامه (Review & Start Intake)       */}
        {/* ========================================================================= */}
        {!emergencyStop && step === 6 && (
          <View style={styles.stepContainer}>
            <View style={styles.stepTitleWrap}>
              <AppText variant="headingSm" weight="bold" align="right">
                اطلاعات درخواست شما را بررسی کنید
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                تمام موارد را مرور کنید. در صورت نیاز می‌توانید هر بخش را ویرایش
                کنید.
              </AppText>
            </View>

            {/* Summary Review Cards with Edit Buttons */}
            <View style={styles.reviewCardsStack}>
              {/* Item 1: Patient */}
              <Card variant="flat" padding="md" style={styles.reviewItemCard}>
                <View style={styles.reviewItemRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="captionSm" color="secondary" align="right">
                      دریافت‌کننده خدمت
                    </AppText>
                    <AppText variant="bodySm" weight="bold" align="right">
                      {requesterType === "self"
                        ? "خودم"
                        : subjects.find((s) => s.patient_id === actualPatientId)
                            ? `${subjects.find((s) => s.patient_id === actualPatientId)?.first_name} ${subjects.find((s) => s.patient_id === actualPatientId)?.last_name}`
                            : "شخص دیگر"}
                    </AppText>
                  </View>
                  <Pressable onPress={() => setStep(1)}>
                    <AppText
                      variant="labelSm"
                      weight="bold"
                      style={{ color: theme.colors.action.primary }}
                    >
                      ویرایش
                    </AppText>
                  </Pressable>
                </View>
              </Card>

              {/* Item 2: Topic */}
              <Card variant="flat" padding="md" style={styles.reviewItemCard}>
                <View style={styles.reviewItemRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="captionSm" color="secondary" align="right">
                      موضوع درخواست
                    </AppText>
                    <AppText variant="bodySm" weight="bold" align="right">
                      {selectedTopic?.name_fa ?? "انتخاب‌نشده / کلی"}
                    </AppText>
                  </View>
                  <Pressable onPress={() => setStep(2)}>
                    <AppText
                      variant="labelSm"
                      weight="bold"
                      style={{ color: theme.colors.action.primary }}
                    >
                      ویرایش
                    </AppText>
                  </Pressable>
                </View>
              </Card>

              {/* Item 3: Modality */}
              <Card variant="flat" padding="md" style={styles.reviewItemCard}>
                <View style={styles.reviewItemRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="captionSm" color="secondary" align="right">
                      شیوه مشاوره و ترجیح پزشک
                    </AppText>
                    <AppText variant="bodySm" weight="bold" align="right">
                      {`${MODALITY_ITEMS.find((m) => m.key === modality)?.title || modality} (${providerSelectionMode === "smart" ? "انتخاب هوشمند یارا" : "پزشک مشخص"})`}
                    </AppText>
                  </View>
                  <Pressable onPress={() => setStep(4)}>
                    <AppText
                      variant="labelSm"
                      weight="bold"
                      style={{ color: theme.colors.action.primary }}
                    >
                      ویرایش
                    </AppText>
                  </Pressable>
                </View>
              </Card>

              {/* Item 4: Country & Language */}
              <Card variant="flat" padding="md" style={styles.reviewItemCard}>
                <View style={styles.reviewItemRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="captionSm" color="secondary" align="right">
                      کشور حضور و زبان
                    </AppText>
                    <AppText variant="bodySm" weight="bold" align="right">
                      {`کشور: ${countryCode} | زبان: ${preferredLanguage === "fa" ? "فارسی" : "English"}`}
                    </AppText>
                  </View>
                  <Pressable onPress={() => setStep(5)}>
                    <AppText
                      variant="labelSm"
                      weight="bold"
                      style={{ color: theme.colors.action.primary }}
                    >
                      ویرایش
                    </AppText>
                  </Pressable>
                </View>
              </Card>
            </View>

            {/* Two Explicit Checkboxes */}
            <Card
              variant="outlined"
              padding="md"
              style={{ gap: 12, borderRadius: 18 }}
            >
              <Pressable
                onPress={() => setConfirmAccuracy((v) => !v)}
                style={styles.consentRow}
              >
                <AppIcon
                  name={confirmAccuracy ? "CheckSquare" : "Square"}
                  size={22}
                  color={
                    confirmAccuracy
                      ? theme.colors.action.primary
                      : theme.colors.text.tertiary
                  }
                />
                <AppText variant="bodySm" align="right" style={{ flex: 1 }}>
                  تأیید می‌کنم اطلاعات واردشده تا حد اطلاعاتی که در اختیار دارم
                  صحیح است.
                </AppText>
              </Pressable>

              <Pressable
                onPress={() => setConsentGranted((v) => !v)}
                style={styles.consentRow}
              >
                <AppIcon
                  name={consentGranted ? "CheckSquare" : "Square"}
                  size={22}
                  color={
                    consentGranted
                      ? theme.colors.action.primary
                      : theme.colors.text.tertiary
                  }
                />
                <AppText variant="bodySm" align="right" style={{ flex: 1 }}>
                  سیاست حریم خصوصی و شرایط پردازش اطلاعات پزشکی را مطالعه
                  کرده‌ام.
                </AppText>
              </Pressable>
            </Card>

            <Button
              title="شروع پرسشنامه بالینی اختصاصی"
              variant="primary"
              loading={startWizard.isPending}
              disabled={!confirmAccuracy || !consentGranted || !isOnline}
              onPress={() => startWizard.mutate()}
              style={styles.continueBtn}
            />
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    progressHeader: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.subtle,
      gap: 8,
    },
    progressInfoRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    progressBarTrack: {
      height: 6,
      borderRadius: 3,
      overflow: "hidden",
    },
    progressBarFill: {
      height: "100%",
      borderRadius: 3,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 40,
    },
    stepContainer: {
      gap: 16,
    },
    stepTitleWrap: {
      gap: 4,
      marginBottom: 4,
    },
    cardsStack: {
      gap: 12,
    },
    selectCard: {
      borderRadius: 20,
      padding: 16,
    },
    cardHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    cardIconTitleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
      flex: 1,
    },
    cardIconWrap: {
      width: 48,
      height: 48,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    cardTitleWrap: {
      flex: 1,
      gap: 2,
    },
    dependentFormCard: {
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      gap: 12,
    },
    dependentsChipsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
    },
    addDependentFields: {
      gap: 10,
      marginTop: 6,
    },
    chipsWrap: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
    },
    topicsGrid: {
      gap: 10,
    },
    topicSelectCard: {
      borderRadius: 18,
      padding: 14,
    },
    topicCardRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
    },
    topicIconWrap: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    redFlagsStack: {
      gap: 12,
    },
    redFlagCard: {
      borderRadius: 18,
      borderWidth: 1,
      gap: 8,
    },
    redFlagHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    redFlagChoiceRow: {
      flexDirection: "row-reverse",
      gap: 8,
      marginTop: 4,
    },
    compatibleBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      padding: 10,
      borderRadius: 12,
    },
    reviewCardsStack: {
      gap: 10,
    },
    reviewItemCard: {
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    reviewItemRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    consentRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    continueBtn: {
      minHeight: 50,
      marginTop: 8,
    },
    errorCard: {
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.colors.status.error,
      marginBottom: 12,
    },
    emergencyCard: {
      borderRadius: 20,
      borderWidth: 1.5,
      borderColor: "#D9383A",
      backgroundColor: "#FFF5F5",
      gap: 12,
    },
    emergencyIconRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    emergencyText: {
      lineHeight: 22,
    },
    emergencySubText: {
      lineHeight: 18,
    },
  });
