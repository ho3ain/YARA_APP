/**
 * Phase 2 Layer-1 6-Step Care Matching Wizard:
 *  Step 1: Subject Separation ("self" vs "representative" + dependent creation)
 *  Step 2: Dynamic Topic Selection (catalog-driven + "مطمئن نیستم")
 *  Step 3: Urgency & Safety Screening (hard stop EMERGENCY_REDIRECT on red flags)
 *  Step 4: Service Modality & Blind Compatible Provider Discovery
 *  Step 5: Compatibility (independent physical country, language, accessibility)
 *  Step 6: Layer-1 Summary & Start Pinned Clinical Intake Session
 */

import React, { useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import { useMutation, useQuery } from "@tanstack/react-query";

import { AppText } from "@/src/components/ui/AppText";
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
  type PublishedTopicSummary,
  type RequesterType,
  type ServiceModality,
  type UrgencyLevel,
} from "@/src/lib/api/endpoints";

import { consultationKeys } from "../hooks/queryKeys";
import { describeConsultationError } from "../utils/consultationErrors";
import { asString } from "../utils/records";
import { SectionHeader } from "../components/primitives";

const URGENCY_OPTIONS: { value: UrgencyLevel; label: string }[] = [
  { value: "routine", label: "عادی (غیراورژانسی)" },
  { value: "urgent", label: "فوری (بدون علائم خطر جانی)" },
  { value: "emergency_flagged", label: "علائم خطر / مشکوک به اورژانس" },
];

const RELATIONSHIP_OPTIONS: { value: DependentRelationshipType; label: string }[] = [
  { value: "family_member", label: "عضو خانواده / وابسته" },
  { value: "authorized_rep", label: "نماینده قانونی" },
  { value: "supporter", label: "همراه / حامی" },
];

const RED_FLAG_OPTIONS = [
  { key: "chest_pain", label: "درد قفسه سینه" },
  { key: "shortness_of_breath", label: "تنگی نفس شدید" },
  { key: "loss_of_consciousness", label: "کاهش هوشیاری / غش" },
  { key: "severe_bleeding", label: "خونریزی شدید" },
];

const MODALITY_LABELS: Record<ServiceModality, string> = {
  text_consultation: "مشاوره متنی",
  phone_consultation: "مشاوره تلفنی",
  video_consultation: "مشاوره ویدیویی",
  in_person: "ویزیت حضوری",
  unsure: "مطمئن نیستم (تعیین خودکار)",
};

const COUNTRY_OPTIONS = [
  { code: "IR", label: "ایران (IR)" },
  { code: "DE", label: "آلمان (DE)" },
  { code: "TR", label: "ترکیه (TR)" },
  { code: "AE", label: "امارات (AE)" },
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
  { key: "other", label: "سایر" },
  { key: "prefer_not_to_say", label: "عدم تمایل به بیان" },
];

const ACCESSIBILITY_OPTIONS = [
  { key: "large_text", label: "فونت درشت" },
  { key: "screen_reader", label: "سازگار با صفحه‌خوان" },
  { key: "simple_language", label: "زبان ساده" },
];

export function IntakeWizardScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;

  const [step, setStep] = useState(1);
  const [requesterType, setRequesterType] = useState<RequesterType>("self");
  const [actualPatientId, setActualPatientId] = useState<string | null>(null);
  const [depFirstName, setDepFirstName] = useState("");
  const [depLastName, setDepLastName] = useState("");
  const [depRelation, setDepRelation] =
    useState<DependentRelationshipType>("family_member");
  const [depBirthYear, setDepBirthYear] = useState("");
  const [ageBand, setAgeBand] = useState<string | null>(null);
  const [biologicalSex, setBiologicalSex] = useState<string | null>(null);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [urgencyLevel, setUrgencyLevel] = useState<UrgencyLevel>("routine");
  const [redFlags, setRedFlags] = useState<string[]>([]);
  const [modality, setModality] = useState<ServiceModality>("text_consultation");
  const [countryCode, setCountryCode] = useState("IR");
  const [countrySearch, setCountrySearch] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<"fa" | "en">("fa");
  const [accessibility, setAccessibility] = useState<string[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [emergencyStop, setEmergencyStop] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const wizardKeyRef = useRef<string>(newIdempotencyKey());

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
        emergency_red_flags: redFlags,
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
            "علائم خطر شناسایی شد. لطفاً فوری با اورژانس ۱۱۵ تماس بگیرید.",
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
          emergency_red_flags: redFlags,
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
            "علائم خطر شناسایی شد. ادامه مشاوره آنلاین مجاز نیست.",
        );
        return;
      }
      const sessionId = asString(res.session_id);
      if (!sessionId) {
        setErrorText("شناسه جلسه شرح‌حال از سرور دریافت نشد.");
        return;
      }
      navigationRef.navigate(Routes.Consultation.IntakeSession, { sessionId });
    },
    onError: (err) => setErrorText(describeConsultationError(err)),
  });

  const topics: PublishedTopicSummary[] = useMemo(
    () => topicsQuery.data?.topics ?? [],
    [topicsQuery.data],
  );
  const availableModalities: ServiceModality[] = useMemo(
    () =>
      topicsQuery.data?.available_modalities?.length
        ? topicsQuery.data.available_modalities
        : ["text_consultation", "unsure"],
    [topicsQuery.data],
  );

  const selectedTopic = topics.find((t) => t.topic_id === selectedTopicId) ?? null;

  const countryList = useMemo(() => {
    const serverCountries = Array.isArray(countriesQuery.data) ? countriesQuery.data : [];
    const base =
      serverCountries.length > 0
        ? serverCountries.map((c) => ({
            code: c.country_code,
            label: `${c.name_fa} (${c.country_code})`,
            name_en: c.name_en,
            service_allowed: c.service_allowed,
            requires_additional_notice: c.requires_additional_notice,
            notice_fa: c.notice_fa ?? null,
          }))
        : COUNTRY_OPTIONS.map((c) => ({
            code: c.code,
            label: c.label,
            name_en: c.code,
            service_allowed: true,
            requires_additional_notice: false,
            notice_fa: null as string | null,
          }));
    const term = countrySearch.trim().toLowerCase();
    if (!term) return base;
    return base.filter(
      (c) =>
        c.label.toLowerCase().includes(term) ||
        c.code.toLowerCase().includes(term) ||
        c.name_en.toLowerCase().includes(term),
    );
  }, [countriesQuery.data, countrySearch]);

  const selectedCountry = countryList.find((c) => c.code === countryCode) ?? null;

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <Header
        title="ارزیابی اولیه و تطبیق مراقبت (مرحله ۱)"
        subtitle={`گام ${step} از ۶ — بدون انتقال زودهنگام تاریخچه بالینی`}
        showBack
        onBackPress={() => (step > 1 ? setStep(step - 1) : navigationRef.goBack())}
      />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {emergencyStop ? (
          <Card variant="default" padding="lg" style={styles.emergencyCard} testID="wizard-emergency-stop">
            <AppText variant="labelLg" color="error" weight="bold" style={styles.rtlText}>
              توقف ایمنی و هدایت اورژانسی (۱۱۵)
            </AppText>
            <AppText variant="bodySm" color="error" style={styles.rtlText}>
              {emergencyStop}
            </AppText>
            <Button
              title="ویرایش علائم / بازگشت"
              variant="outline"
              onPress={() => {
                setEmergencyStop(null);
                setRedFlags([]);
                setUrgencyLevel("routine");
              }}
            />
          </Card>
        ) : null}

        {errorText ? (
          <Card variant="flat" padding="md" testID="wizard-error">
            <AppText variant="bodySm" color="error" style={styles.rtlText}>
              {errorText}
            </AppText>
          </Card>
        ) : null}

        {step === 1 && (
          <View style={styles.stepBox}>
            <SectionHeader title="گام ۱: این مشاوره برای چه کسی است؟" />
            <View style={styles.chips}>
              <Chip
                label="برای خودم"
                variant={requesterType === "self" ? "info" : "neutral"}
                onPress={() => {
                  setRequesterType("self");
                  setActualPatientId(null);
                }}
              />
              <Chip
                label="به نمایندگی برای شخص دیگر (بیمار واقعی)"
                variant={requesterType === "representative" ? "info" : "neutral"}
                onPress={() => setRequesterType("representative")}
              />
            </View>

            {requesterType === "representative" ? (
              <Card variant="default" padding="md" style={styles.card}>
                <AppText variant="labelMd" style={styles.rtlText}>
                  انتخاب بیمار واقعی ثبت‌شده یا ایجاد نمایه جدید:
                </AppText>
                <View style={styles.chips}>
                  {(subjectsQuery.data?.represented_patients ?? []).map((dep) => {
                    const name = [dep.first_name, dep.last_name].filter(Boolean).join(" ") || dep.patient_id;
                    return (
                      <Chip
                        key={dep.patient_id}
                        label={`${name} (${dep.relationship_type ?? "وابسته"})`}
                        variant={actualPatientId === dep.patient_id ? "info" : "neutral"}
                        onPress={() => setActualPatientId(dep.patient_id)}
                      />
                    );
                  })}
                </View>
                <Input
                  label="نام بیمار واقعی"
                  value={depFirstName}
                  onChangeText={setDepFirstName}
                  placeholder="مثلاً سارا"
                  testID="dependent-first-name-input"
                />
                <Input
                  label="نام خانوادگی بیمار واقعی"
                  value={depLastName}
                  onChangeText={setDepLastName}
                  placeholder="مثلاً احمدی"
                  testID="dependent-last-name-input"
                />
                <View style={styles.chips}>
                  {RELATIONSHIP_OPTIONS.map((rel) => (
                    <Chip
                      key={rel.value}
                      label={rel.label}
                      variant={depRelation === rel.value ? "info" : "neutral"}
                      size="sm"
                      onPress={() => setDepRelation(rel.value)}
                    />
                  ))}
                </View>
                <Input
                  label="سال تولد (میلادی، اختیاری)"
                  value={depBirthYear}
                  onChangeText={setDepBirthYear}
                  keyboardType="numeric"
                />
                <Button
                  title="ثبت بیمار تحت مراقبت"
                  variant="outline"
                  disabled={!isOnline || depFirstName.trim().length < 2 || createDependent.isPending}
                  onPress={() => createDependent.mutate()}
                  testID="create-dependent-btn"
                />
              </Card>
            ) : null}

            <Card variant="default" padding="md" style={styles.card}>
              <AppText variant="labelMd" style={styles.rtlText}>
                بازه سنی (در صورت نبود یا عدم ثبت تاریخ تولد دقیق):
              </AppText>
              <View style={styles.chips}>
                {AGE_BAND_OPTIONS.map((ab) => (
                  <Chip
                    key={ab.key}
                    label={ab.label}
                    size="sm"
                    variant={ageBand === ab.key ? "info" : "neutral"}
                    onPress={() => setAgeBand((cur) => (cur === ab.key ? null : ab.key))}
                    testID={`age-band-${ab.key}`}
                  />
                ))}
              </View>
              <AppText variant="labelMd" style={styles.rtlText}>
                دسته‌بندی جنس زیست‌شناختی (اختیاری برای دقت دوز و تطبیق):
              </AppText>
              <View style={styles.chips}>
                {SEX_CATEGORY_OPTIONS.map((sx) => (
                  <Chip
                    key={sx.key}
                    label={sx.label}
                    size="sm"
                    variant={biologicalSex === sx.key ? "info" : "neutral"}
                    onPress={() => setBiologicalSex((cur) => (cur === sx.key ? null : sx.key))}
                  />
                ))}
              </View>
            </Card>

            <Button
              title="مرحله بعد: انتخاب موضوع"
              disabled={requesterType === "representative" && !actualPatientId}
              onPress={() => setStep(2)}
              testID="wizard-next-step-1"
            />
          </View>
        )}

        {step === 2 && (
          <View style={styles.stepBox}>
            <SectionHeader title="گام ۲: موضوع مشاوره (مبتنی بر کاتالوگ سرور)" />
            <View style={styles.chips}>
              <Chip
                label="مطمئن نیستم / انتخاب موضوع کلی"
                variant={selectedTopicId === null ? "info" : "neutral"}
                onPress={() => setSelectedTopicId(null)}
              />
              {topics.map((t) => (
                <Chip
                  key={t.topic_id}
                  label={t.name_fa}
                  variant={selectedTopicId === t.topic_id ? "info" : "neutral"}
                  onPress={() => setSelectedTopicId(t.topic_id)}
                />
              ))}
            </View>
            {selectedTopic?.out_of_scope ? (
              <Card variant="flat" padding="md">
                <AppText variant="bodySm" color="warning" style={styles.rtlText}>
                  توجه: این موضوع خارج از حیطه خدمت انتخاب‌شده پلتفرم است.
                </AppText>
              </Card>
            ) : null}
            <Button title="مرحله بعد: فوریت و ایمنی" onPress={() => setStep(3)} testID="wizard-next-step-2" />
          </View>
        )}

        {step === 3 && (
          <View style={styles.stepBox}>
            <SectionHeader title="گام ۳: ارزیابی فوریت و علائم خطر فوری" />
            <View style={styles.chips}>
              {URGENCY_OPTIONS.map((opt) => (
                <Chip
                  key={opt.value}
                  label={opt.label}
                  variant={urgencyLevel === opt.value ? "info" : "neutral"}
                  onPress={() => setUrgencyLevel(opt.value)}
                />
              ))}
            </View>
            <AppText variant="labelMd" style={styles.rtlText}>
              آیا هیچ‌یک از علائم اورژانسی زیر وجود دارد؟
            </AppText>
            <View style={styles.chips}>
              {RED_FLAG_OPTIONS.map((rf) => {
                const active = redFlags.includes(rf.key);
                return (
                  <Chip
                    key={rf.key}
                    label={rf.label}
                    variant={active ? "error" : "neutral"}
                    onPress={() =>
                      setRedFlags((prev) =>
                        prev.includes(rf.key)
                          ? prev.filter((k) => k !== rf.key)
                          : [...prev, rf.key],
                      )
                    }
                  />
                );
              })}
            </View>
            <Button
              title="بررسی ایمنی و ادامه"
              loading={checkCompatibility.isPending}
              onPress={() => checkCompatibility.mutate()}
              testID="wizard-safety-check-btn"
            />
          </View>
        )}

        {step === 4 && (
          <View style={styles.stepBox}>
            <SectionHeader title="گام ۴: شیوه ارائه خدمت و انتخاب متخصص" />
            <View style={styles.chips}>
              {availableModalities.map((m) => (
                <Chip
                  key={m}
                  label={MODALITY_LABELS[m] ?? m}
                  variant={modality === m ? "info" : "neutral"}
                  onPress={() => setModality(m)}
                />
              ))}
            </View>
            <AppText variant="captionMd" color="secondary" style={styles.rtlText}>
              {`متخصصان سازگار (فهرست ناشناس بدون افشای داده هویتی): ${providersQuery.data?.length ?? 0}`}
            </AppText>
            <View style={styles.chips}>
              <Chip
                label="تخصیص خودکار"
                variant={selectedProviderId === null ? "info" : "neutral"}
                onPress={() => setSelectedProviderId(null)}
              />
              {(providersQuery.data ?? []).map((p) => {
                const pid = asString(p.user_id) ?? asString(p.provider_profile_id) ?? "";
                const name = asString(p.display_name) ?? "متخصص تاییدشده";
                return (
                  <Chip
                    key={pid}
                    label={name}
                    variant={selectedProviderId === pid ? "info" : "neutral"}
                    onPress={() => setSelectedProviderId(pid)}
                  />
                );
              })}
            </View>
            <Button title="مرحله بعد: موقعیت مکانی و زبان" onPress={() => setStep(5)} />
          </View>
        )}

        {step === 5 && (
          <View style={styles.stepBox}>
            <SectionHeader
              title="گام ۵: کشور محل حضور فعلی، زبان و دسترسی‌پذیری"
              caption="کشور محل حضور فیزیکی مستقل از ملیت شما برای قوانین تطبیق ثبت می‌شود."
            />
            <Input
              label="جستجوی کشور"
              value={countrySearch}
              onChangeText={setCountrySearch}
              placeholder="نام کشور یا کد ایزو (مثلاً ایران، آلمان، DE)..."
              testID="wizard-country-search"
            />
            <View style={styles.chips}>
              {countryList.map((c) => (
                <Chip
                  key={c.code}
                  label={c.service_allowed ? c.label : `${c.label} (غیرفعال)`}
                  variant={
                    countryCode === c.code
                      ? c.service_allowed
                        ? "info"
                        : "error"
                      : "neutral"
                  }
                  onPress={() => setCountryCode(c.code)}
                />
              ))}
            </View>
            {selectedCountry && !selectedCountry.service_allowed ? (
              <Card variant="flat" padding="md">
                <AppText variant="bodySm" color="error" style={styles.rtlText}>
                  {selectedCountry.notice_fa ??
                    "در حال حاضر امکان ارائه این خدمت در کشور انتخاب‌شده فعال نیست."}
                </AppText>
              </Card>
            ) : selectedCountry?.requires_additional_notice && selectedCountry.notice_fa ? (
              <Card variant="flat" padding="md">
                <AppText variant="bodySm" color="warning" style={styles.rtlText}>
                  {selectedCountry.notice_fa}
                </AppText>
              </Card>
            ) : null}
            <View style={styles.chips}>
              <Chip
                label="زبان فارسی"
                variant={preferredLanguage === "fa" ? "info" : "neutral"}
                onPress={() => setPreferredLanguage("fa")}
              />
              <Chip
                label="English"
                variant={preferredLanguage === "en" ? "info" : "neutral"}
                onPress={() => setPreferredLanguage("en")}
              />
            </View>
            <AppText variant="labelMd" style={styles.rtlText}>
              نیازهای دسترسی‌پذیری (اختیاری):
            </AppText>
            <View style={styles.chips}>
              {ACCESSIBILITY_OPTIONS.map((acc) => {
                const active = accessibility.includes(acc.key);
                return (
                  <Chip
                    key={acc.key}
                    label={acc.label}
                    variant={active ? "info" : "neutral"}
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
            <Button
              title="مرحله بعد: مرور خلاصه و شروع شرح‌حال"
              disabled={selectedCountry ? !selectedCountry.service_allowed : false}
              onPress={() => setStep(6)}
            />
          </View>
        )}

        {step === 6 && (
          <View style={styles.stepBox}>
            <SectionHeader title="گام ۶: خلاصه تطبیق و شروع پرسشنامه بالینی" />
            <Card variant="default" padding="md" style={styles.card}>
              <AppText variant="bodySm" style={styles.rtlText}>
                {`شخص دریافت‌کننده: ${requesterType === "self" ? "خودم" : "شخص دیگر (نماینده)"}`}
              </AppText>
              <AppText variant="bodySm" style={styles.rtlText}>
                {`موضوع: ${selectedTopic?.name_fa ?? "انتخاب نشده / کلی"}`}
              </AppText>
              <AppText variant="bodySm" style={styles.rtlText}>
                {`شیوه مشاوره: ${MODALITY_LABELS[modality] ?? modality}`}
              </AppText>
              <AppText variant="bodySm" style={styles.rtlText}>
                {`کشور حضور فعلی: ${countryCode} | زبان: ${preferredLanguage}`}
              </AppText>
            </Card>
            <Button
              title="شروع پرسشنامه بالینی اختصاصی"
              loading={startWizard.isPending}
              disabled={!isOnline}
              onPress={() => startWizard.mutate()}
              testID="wizard-start-session-btn"
            />
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    content: { padding: theme.spacing.lg, gap: theme.spacing.md },
    stepBox: { gap: theme.spacing.md },
    card: { gap: theme.spacing.sm },
    emergencyCard: {
      gap: theme.spacing.sm,
      borderColor: theme.colors.status.error,
      borderWidth: 1,
    },
    chips: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.xs },
    rtlText: { textAlign: "right" },
  });
