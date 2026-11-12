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
  canEditApplication, dimensions, providerRegistrationApi, withEvidence,
  type Dimension, type ProviderApplication, type ProviderDraft,
} from "./providerRegistrationApi";

const labels: Record<Dimension, string> = {
  identity: "هویت", credential: "مدرک حرفه‌ای", qualification: "صلاحیت حرفه‌ای",
  specialty: "تخصص", subspecialty: "فوق تخصص", declared_area: "حوزه فعالیت اظهارشده", practice_location: "محل فعالیت",
};
const states: Record<string, string> = {
  DRAFT: "پیش‌نویس", SUBMITTED: "ارسال‌شده", UNDER_REVIEW: "در حال بررسی", NEEDS_CORRECTION: "نیازمند اصلاح",
  REJECTED: "ردشده", ESCALATED: "ارجاع برای بررسی بیشتر", APPROVED: "بررسی تأییدشده",
};

/** Server-owned CAS draft. No offline replay, local persistence or client
 * verification flags. A failed mutation requires an explicit server reload. */
export function ProviderRegistrationScreen() {
  const userId = useAuthStore((s) => s.user?.user_id);
  const role = useAuthStore((s) => s.user?.role);
  if (!userId || (role !== "doctor" && role !== "pharmacist")) return <Screen><AppText>این بخش فقط برای حساب فعلی پزشک یا داروساز در دسترس است.</AppText></Screen>;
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
    setBusy(true); setError(null); setNotice("");
    try { await work(); }
    catch (cause) {
      if (activeSession.current !== owner || generation.current !== token) return;
      if (mutation) setUncertain(true);
      setError(cause instanceof SalamatError && cause.status === 409
        ? "نسخه پرونده تغییر کرده است. پیش از هر اقدام، نسخه سرور را دوباره دریافت کنید. پیش‌نویس محلی خودکار ارسال نمی‌شود."
        : describeApiError(cause, "عملیات انجام نشد. اتصال و مجوزها را بررسی کرده و نسخه سرور را دریافت کنید."));
    } finally {
      inFlight.current = false;
      if (activeSession.current === owner && generation.current === token) setBusy(false);
    }
  }
  function apply(next: ProviderApplication, owner = userId, token = generation.current) {
    if (owner !== activeSession.current || token !== generation.current) return;
    setLoadedOwner(owner); setApplication(next); setDraft(next.draft); setDirty(false); setUncertain(false);
  }
  async function load() {
    const owner = userId; const token = generation.current;
    await providerRegistrationApi.initialize();
    apply(await providerRegistrationApi.read(), owner, token);
  }
  useEffect(() => {
    generation.current += 1;
    const token = generation.current;
    let disposed = false;
      void (async () => {
        try {
          await providerRegistrationApi.initialize();
          const next = await providerRegistrationApi.read();
          if (disposed || activeSession.current !== userId || generation.current !== token) return;
          setLoadedOwner(userId); setApplication(next); setDraft(next.draft);
        } catch (cause) {
          if (!disposed) setError(describeApiError(cause, "دریافت پرونده انجام نشد. دوباره تلاش کنید."));
        } finally { if (!disposed) setBusy(false); }
      })();
    return () => { disposed = true; activeSession.current = undefined; generation.current += 1; };
  }, [userId]);

  function change(patch: Partial<ProviderDraft>) {
    if (!draft || !editable) return;
    setDraft({ ...draft, ...patch }); setDirty(true); setNotice("");
  }
  function changeClaim(dimension: Dimension, value: string) {
    if (!draft) return;
    const found = draft.claims.some((c) => c.dimension === dimension);
    change({ claims: found ? draft.claims.map((c) => c.dimension === dimension ? { ...c, value } : c)
      : [...draft.claims, { dimension, value, document_ids: [] }] });
  }
  function reload() {
    const perform = () => { void run(load); };
    if (dirty) Alert.alert("دریافت نسخه سرور", "تغییرات ذخیره‌نشده این صفحه کنار گذاشته می‌شود. ادامه می‌دهید؟", [
      { text: "انصراف", style: "cancel" }, { text: "دریافت نسخه سرور", onPress: perform },
    ]); else perform();
  }
  function save() {
    if (!application || !draft || !editable) return;
    const owner = userId; const token = generation.current;
    void run(async () => {
      apply(await providerRegistrationApi.save(application.version, draft), owner, token);
      if (owner === activeSession.current && token === generation.current) setNotice("پیش‌نویس در سرور ذخیره شد.");
    }, true);
  }
  function submit() {
    if (!application || !editable || dirty) return;
    Alert.alert("ارسال برای بررسی", "پس از ارسال، این نسخه قابل ویرایش نیست. ارسال به معنی تأیید حرفه‌ای یا مجوز ارائه خدمت نیست.", [
      { text: "انصراف", style: "cancel" }, { text: "ارسال", onPress: () => {
        const owner = userId; const token = generation.current;
        void run(async () => { apply(await providerRegistrationApi.submit(application.version), owner, token); }, true);
      } },
    ]);
  }
  async function upload() {
    if (!photo || !cameraDimension || !draft || !application || !editable) return;
    const owner = userId; const token = generation.current;
    await run(async () => {
      const result = await providerRegistrationApi.upload(cameraDimension, application.version, photo);
      if (owner !== activeSession.current || token !== generation.current) return;
      setApplication({ ...application, version: result.version });
      setDraft(withEvidence(draft, cameraDimension, result.document.document_id));
      setDirty(true); setPhoto(null); setCameraDimension(null);
      setNotice("تصویر خصوصی بارگذاری شد. برای پیوند آن به ادعا، پیش‌نویس را ذخیره کنید.");
    }, true);
  }
  return (
    <Screen scrollable contentContainerStyle={styles.content}>
      <AppText variant="displayMd">پرونده ثبت‌نام حرفه‌ای</AppText>
      <AppText>ثبت اطلاعات یا ارسال مدارک، صلاحیت یا مجوز خدمت ایجاد نمی‌کند. فقط سرور وضعیت بررسی را تعیین می‌کند.</AppText>
      <ErrorBanner message={error} />
      {notice ? <AppText accessibilityLiveRegion="polite">{notice}</AppText> : null}
      <Button title="دریافت نسخه سرور" variant="outline" disabled={busy} onPress={reload} />
      {busy ? <AppText accessibilityLiveRegion="polite">در حال ارتباط با سرور…</AppText> : null}
      {loadedOwner === userId && application && draft ? <>
        <AppText>{`وضعیت: ${states[application.state] ?? "نیازمند بررسی وضعیت سرور"} | نسخه ${application.version} | ارسال ${application.revision}`}</AppText>
        {uncertain ? <AppText>نتیجه آخرین درخواست نامشخص یا رد شده است؛ بازپخش خودکار انجام نمی‌شود.</AppText> : null}
        <AppText>{dirty ? "تغییرات ذخیره‌نشده دارید؛ خروج از صفحه ممکن است آن‌ها را از بین ببرد." : "اطلاعات نمایش‌داده‌شده از سرور دریافت شده است."}</AppText>
        <View style={styles.steps}>
          {["اطلاعات پایه", "ادعاها و مدارک", "بازبینی و وضعیت"].map((title, index) =>
            <Button key={title} title={title} size="sm" variant={step === index ? "primary" : "outline"} onPress={() => setStep(index)} />)}
        </View>
        {step === 0 ? <>
          <Input label="نام" accessibilityLabel="نام" maxLength={100} value={draft.first_name} editable={!!editable} onChangeText={(first_name) => change({ first_name })} />
          <Input label="نام خانوادگی" accessibilityLabel="نام خانوادگی" maxLength={100} value={draft.last_name} editable={!!editable} onChangeText={(last_name) => change({ last_name })} />
          <Input label="شماره مدرک حرفه‌ای" accessibilityLabel="شماره مدرک حرفه‌ای" maxLength={80} value={draft.license_number} editable={!!editable} onChangeText={(license_number) => change({ license_number })} />
        </> : null}
        {step === 1 ? <>
          <AppText>اطلاعات این بخش اظهار شماست، نه تخصص تأییدشده. هیچ مدخل رسمی از روی متن شما ایجاد نمی‌شود.</AppText>
          {dimensions.map((dimension) => {
            const claim = draft.claims.find((c) => c.dimension === dimension);
            return <View key={dimension} style={styles.section}>
              <Input label={labels[dimension]} accessibilityLabel={labels[dimension]} maxLength={1000} value={claim?.value ?? ""} editable={!!editable} onChangeText={(value) => changeClaim(dimension, value)} />
              <AppText>{`مدارک پیوندشده: ${claim?.document_ids.length ?? 0}`}</AppText>
              <Button title={`تصویربرداری مدرک ${labels[dimension]}`} variant="outline" disabled={!editable || (claim?.document_ids.length ?? 0) >= 8} onPress={() => { setCameraDimension(dimension); setPhoto(null); }} />
            </View>;
          })}
          {cameraDimension ? <View style={styles.section}>
            <AppText>تمام لبه‌های مدرک را داخل تصویر قرار دهید. تصویر بریده نمی‌شود. حداکثر اندازه مجاز ۳ مگابایت است.</AppText>
            {!permission?.granted ? <Button title="اجازه دسترسی به دوربین" onPress={() => { void requestPermission().catch(() => setError("مجوز دوربین دریافت نشد.")); }} />
              : photo ? <Image source={{ uri: photo }} style={styles.camera} resizeMode="contain" accessibilityLabel="پیش‌نمایش خصوصی مدرک" />
              : <CameraView ref={camera} style={styles.camera} facing="back" />}
            {permission?.granted && !photo ? <Button title="گرفتن تصویر" disabled={busy} onPress={() => { void run(async () => {
              const owner = userId; const token = generation.current;
              const image = await camera.current?.takePictureAsync({ quality: 0.65 });
              if (image && owner === activeSession.current && token === generation.current) setPhoto(image.uri);
            }); }} /> : null}
            {photo ? <Button title="تأیید و بارگذاری خصوصی" disabled={!editable} onPress={() => { void upload(); }} /> : null}
            <Button title="بستن دوربین" variant="ghost" disabled={busy} onPress={() => { setPhoto(null); setCameraDimension(null); }} />
          </View> : null}
        </> : null}
        {step === 2 ? <>
          <AppText>{`${draft.first_name} ${draft.last_name}`}</AppText>
          <AppText>{`شماره مدرک: ${draft.license_number}`}</AppText>
          {draft.claims.map((c, index) => <AppText key={`${c.dimension}-${index}`}>{`${labels[c.dimension]}: ${c.value} — ${c.document_ids.length} مدرک`}</AppText>)}
          <AppText variant="labelLg">تاریخچه بررسی</AppText>
          {!application.reviews?.length ? <AppText>هنوز تصمیم بررسی ثبت نشده است.</AppText> : application.reviews.map((review) =>
            <View key={review.review_id}><AppText>{`${states[review.new_state] ?? review.new_state} — ارسال ${review.revision}`}</AppText><AppText>{review.reason}</AppText></View>)}
          <Button title={application.state === "NEEDS_CORRECTION" ? "ارسال مجدد برای بررسی" : "ارسال برای بررسی"} disabled={!editable || dirty} onPress={submit} />
        </> : null}
        <Button title="ذخیره پیش‌نویس در سرور" disabled={!editable || !dirty} onPress={save} />
      </> : null}
    </Screen>
  );
}
const styles = StyleSheet.create({
  content: { gap: 16 }, steps: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
  section: { gap: 8, marginBottom: 16 }, camera: { width: "100%", height: 320 },
});
