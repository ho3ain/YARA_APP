import React, { useEffect, useRef, useState } from "react";
import { Alert, Image, StyleSheet, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useAuthStore } from "@/src/app/state/authStore";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { describeApiError } from "@/src/lib/api/errorMessages";
import { SalamatError } from "@/src/lib/api/errors";
import {
  canEditApplication,
  dimensions,
  HEALTHCARE_PROFESSIONS,
  providerRegistrationApi,
  withEvidence,
  type Dimension,
  type HealthcareProfessionCode,
  type ProviderApplication,
  type ProviderDraft,
} from "./providerRegistrationApi";

const labels: Record<Dimension, string> = {
  identity: "هویت و کارت ملی",
  credential: "پروانه رسمی نظام پزشکی / نظام روان‌شناسی / پرستاری",
  qualification: "گواهی فلوشیپ یا صلاحیت بالینی",
  specialty: "تخصص اصلی مصوب",
  subspecialty: "فوق تخصص بالینی",
  declared_area: "حوزه فعالیت اظهارشده",
  practice_location: "مرکز فعالیت / مطب / کلینیک",
};

const states: Record<string, string> = {
  DRAFT: "پیش‌نویس",
  SUBMITTED: "ارسال‌شده برای ممیزی",
  UNDER_REVIEW: "در حال بررسی بالینی",
  NEEDS_CORRECTION: "نیازمند اصلاح مدارک",
  REJECTED: "ردشده",
  ESCALATED: "ارجاع به کمیته عالی نظارت",
  APPROVED: "تأییدشده و فعال",
};

export function ProviderRegistrationScreen() {
  const userId = useAuthStore((s) => s.user?.user_id);
  const role = useAuthStore((s) => s.user?.role);
  if (!userId || (role !== "doctor" && role !== "pharmacist" && role !== "admin")) {
    return (
      <Screen>
        <AppText>این بخش برای ثبت‌نام و ارزیابی مدارک کادر درمان و ارائه‌دهندگان سلامت در دسترس است.</AppText>
      </Screen>
    );
  }
  return <RegistrationForm key={userId} userId={userId} />;
}

function RegistrationForm({ userId }: { userId: string }) {
  const [loadedOwner, setLoadedOwner] = useState<string | undefined>();
  const [application, setApplication] = useState<ProviderApplication | null>(null);
  const [draft, setDraft] = useState<ProviderDraft | null>(null);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(true);
  const [uncertain, setUncertain] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [cameraDimension, setCameraDimension] = useState<Dimension | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const activeSession = useRef<string | undefined>(userId);
  const generation = useRef(0);
  const inFlight = useRef(false);
  const editable = application && canEditApplication(application.state) && !busy && !uncertain;

  async function run(work: () => Promise<void>, mutation = false) {
    if (inFlight.current || activeSession.current !== userId) return;
    inFlight.current = true;
    const owner = userId;
    const token = generation.current;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      await work();
    } catch (cause) {
      if (activeSession.current !== owner || generation.current !== token) return;
      if (mutation) setUncertain(true);
      setError(
        cause instanceof SalamatError && cause.status === 409
          ? "نسخه پرونده تغییر کرده است. پیش از هر اقدام، نسخه سرور را دوباره دریافت کنید."
          : describeApiError(
              cause,
              "عملیات انجام نشد. اتصال و مجوزها را بررسی کرده و نسخه سرور را دریافت کنید."
            )
      );
    } finally {
      inFlight.current = false;
      if (activeSession.current === owner && generation.current === token) setBusy(false);
    }
  }

  function apply(next: ProviderApplication, owner = userId, token = generation.current) {
    if (owner !== activeSession.current || token !== generation.current) return;
    setLoadedOwner(owner);
    setApplication(next);
    setDraft({
      profession_code: "PR-MED",
      issuing_authority: "سازمان نظام پزشکی جمهوری اسلامی ایران",
      ...next.draft,
    });
    setDirty(false);
    setUncertain(false);
  }

  async function load() {
    const owner = userId;
    const token = generation.current;
    await providerRegistrationApi.initialize();
    apply(await providerRegistrationApi.read(), owner, token);
  }

  useEffect(() => {
    activeSession.current = userId;
    generation.current += 1;
    void run(load);
    return () => {
      activeSession.current = undefined;
      generation.current += 1;
    };
  }, [userId]);

  function reload() {
    generation.current += 1;
    setUncertain(false);
    void run(load);
  }

  function change(updates: Partial<ProviderDraft>) {
    if (!draft || !editable) return;
    setDraft({ ...draft, ...updates });
    setDirty(true);
  }

  function changeClaim(dimension: Dimension, value: string) {
    if (!draft || !editable) return;
    const existing = draft.claims.find((c) => c.dimension === dimension);
    setDraft({
      ...draft,
      claims: existing
        ? draft.claims.map((c) => (c === existing ? { ...c, value } : c))
        : [...draft.claims, { dimension, value, document_ids: [] }],
    });
    setDirty(true);
  }

  async function save() {
    if (!draft || !application || !editable || !dirty) return;
    const owner = userId;
    const token = generation.current;
    await run(async () => {
      apply(await providerRegistrationApi.save(application.version, draft), owner, token);
      setNotice("پیش‌نویس پرونده در سرور ذخیره شد.");
    }, true);
  }

  async function submit() {
    if (!application || !editable || dirty) return;
    Alert.alert("تأیید ارسال نهایی", "آیا مایلید مدارک و ادعاهای حرفه‌ای برای ممیزی هیئت بالینی ارسال شوند؟", [
      { text: "انصراف", style: "cancel" },
      {
        text: "ارسال پرونده",
        onPress: () => {
          const owner = userId;
          const token = generation.current;
          void run(async () => {
            apply(await providerRegistrationApi.submit(application.version), owner, token);
          }, true);
        },
      },
    ]);
  }

  async function upload() {
    if (!photo || !cameraDimension || !draft || !application || !editable) return;
    const owner = userId;
    const token = generation.current;
    await run(async () => {
      const result = await providerRegistrationApi.upload(
        cameraDimension,
        application.version,
        photo
      );
      if (owner !== activeSession.current || token !== generation.current) return;
      setApplication({ ...application, version: result.version });
      setDraft(withEvidence(draft, cameraDimension, result.document.document_id));
      setDirty(true);
      setPhoto(null);
      setCameraDimension(null);
      setNotice("تصویر مدرک بارگذاری شد. برای نهایی‌سازی، پیش‌نویس را ذخیره کنید.");
    }, true);
  }

  return (
    <Screen scrollable contentContainerStyle={styles.content}>
      <AppText variant="displayMd">پرونده اعتبارسنجی حرفه‌ای درمانگران</AppText>
      <AppText color="secondary">
        بر اساس قوانین نظام پزشکی و سلامت، تفکیک کامل میان رده حرفه‌ای، پروانه رسمی، صلاحیت بالینی و خدمات مجاز لحاظ می‌شود.
      </AppText>
      <ErrorBanner message={error} />
      {notice ? <AppText accessibilityLiveRegion="polite">{notice}</AppText> : null}
      <Button title="دریافت مجدد نسخه سرور" variant="outline" disabled={busy} onPress={reload} />
      {busy ? <AppText accessibilityLiveRegion="polite">در حال ارتباط با سرور…</AppText> : null}
      {loadedOwner === userId && application && draft ? (
        <>
          <AppText>
            {`وضعیت: ${states[application.state] ?? "در حال بررسی"} | نسخه ${application.version} | ارسال ${application.revision}`}
          </AppText>
          <View style={styles.steps}>
            {["رده حرفه‌ای و پروانه", "ادعاها و مدارک بالینی", "بازبینی و ارسال"].map((title, index) => (
              <Button
                key={title}
                title={title}
                size="sm"
                variant={step === index ? "primary" : "outline"}
                onPress={() => setStep(index)}
              />
            ))}
          </View>

          {step === 0 ? (
            <View style={styles.section}>
              <AppText variant="labelLg">انتخاب رده حرفه‌ای نظام سلامت:</AppText>
              <View style={styles.professionsGrid}>
                {HEALTHCARE_PROFESSIONS.map((prof) => (
                  <Button
                    key={prof.code}
                    title={`${prof.label_fa} (${prof.code})`}
                    size="sm"
                    variant={draft.profession_code === prof.code ? "primary" : "outline"}
                    disabled={!editable}
                    onPress={() =>
                      change({
                        profession_code: prof.code as HealthcareProfessionCode,
                        issuing_authority: prof.reg,
                      })
                    }
                  />
                ))}
              </View>
              <Input
                label="نام"
                maxLength={100}
                value={draft.first_name}
                editable={!!editable}
                onChangeText={(first_name) => change({ first_name })}
              />
              <Input
                label="نام خانوادگی"
                maxLength={100}
                value={draft.last_name}
                editable={!!editable}
                onChangeText={(last_name) => change({ last_name })}
              />
              <Input
                label="شماره نظام / شماره پروانه فعالیت قانونی"
                maxLength={80}
                value={draft.license_number}
                editable={!!editable}
                onChangeText={(license_number) => change({ license_number })}
                helperText="شماره درج‌شده در پروانه رسمی نظام پزشکی/پرستاری/روان‌شناسی"
              />
              <Input
                label="مرجع صادرکننده پروانه"
                maxLength={200}
                value={draft.issuing_authority}
                editable={!!editable}
                onChangeText={(issuing_authority) => change({ issuing_authority })}
              />
            </View>
          ) : null}

          {step === 1 ? (
            <View style={styles.section}>
              <AppText color="secondary">
                بارگذاری مدارک و تصاویر اصل پروانه‌ها و مدارک فلوشیپ جهت بررسی توسط کمیته نظارت:
              </AppText>
              {dimensions.map((dimension) => {
                const claim = draft.claims.find((c) => c.dimension === dimension);
                return (
                  <View key={dimension} style={styles.claimBox}>
                    <Input
                      label={labels[dimension]}
                      maxLength={1000}
                      value={claim?.value ?? ""}
                      editable={!!editable}
                      onChangeText={(value) => changeClaim(dimension, value)}
                    />
                    <AppText variant="captionSm" color="secondary">
                      {`مدارک بارگذاری‌شده: ${claim?.document_ids.length ?? 0}`}
                    </AppText>
                    <Button
                      title={`تصویربرداری و بارگذاری ${labels[dimension]}`}
                      variant="outline"
                      size="sm"
                      disabled={!editable || (claim?.document_ids.length ?? 0) >= 8}
                      onPress={() => {
                        setCameraDimension(dimension);
                        setPhoto(null);
                      }}
                    />
                  </View>
                );
              })}
              {cameraDimension ? (
                <View style={styles.section}>
                  <AppText>تمام لبه‌های مدرک را داخل کادر قرار دهید.</AppText>
                  {!permission?.granted ? (
                    <Button
                      title="اجازه دسترسی به دوربین"
                      onPress={() => {
                        void requestPermission().catch(() => setError("مجوز دوربین دریافت نشد."));
                      }}
                    />
                  ) : photo ? (
                    <Image
                      source={{ uri: photo }}
                      style={styles.camera}
                      resizeMode="contain"
                    />
                  ) : (
                    <CameraView ref={camera} style={styles.camera} facing="back" />
                  )}
                  {permission?.granted && !photo ? (
                    <Button
                      title="گرفتن تصویر مدرک"
                      disabled={busy}
                      onPress={() => {
                        void run(async () => {
                          const owner = userId;
                          const token = generation.current;
                          const image = await camera.current?.takePictureAsync({ quality: 0.65 });
                          if (image && owner === activeSession.current && token === generation.current) {
                            setPhoto(image.uri);
                          }
                        });
                      }}
                    />
                  ) : null}
                  {photo ? (
                    <Button
                      title="تأیید و ارسال امن مدرک"
                      disabled={!editable}
                      onPress={() => {
                        void upload();
                      }}
                    />
                  ) : null}
                  <Button
                    title="بستن دوربین"
                    variant="ghost"
                    disabled={busy}
                    onPress={() => {
                      setPhoto(null);
                      setCameraDimension(null);
                    }}
                  />
                </View>
              ) : null}
            </View>
          ) : null}

          {step === 2 ? (
            <View style={styles.section}>
              <AppText variant="labelLg">{`${draft.first_name} ${draft.last_name}`}</AppText>
              <AppText>{`رده حرفه‌ای: ${draft.profession_code}`}</AppText>
              <AppText>{`شماره پروانه: ${draft.license_number}`}</AppText>
              <AppText>{`مرجع: ${draft.issuing_authority}`}</AppText>
              {draft.claims.map((c, index) => (
                <AppText key={`${c.dimension}-${index}`}>
                  {`${labels[c.dimension]}: ${c.value} — ${c.document_ids.length} مدرک پیوست`}
                </AppText>
              ))}
              <Button
                title={
                  application.state === "NEEDS_CORRECTION"
                    ? "ارسال مجدد برای ممیزی بالینی"
                    : "ارسال نهایی برای بررسی هیئت نظارت"
                }
                disabled={!editable || dirty}
                onPress={submit}
              />
            </View>
          ) : null}

          <Button
            title="ذخیره پیش‌نویس در سرور"
            disabled={!editable || !dirty}
            onPress={save}
          />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  steps: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
  section: { gap: 12, marginBottom: 16 },
  claimBox: { gap: 6, marginBottom: 12, padding: 8, borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 8 },
  professionsGrid: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6 },
  camera: { width: "100%", height: 320 },
});
