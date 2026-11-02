import {
  CommonActions,
  useNavigation,
  usePreventRemove,
  useRoute,
  type NavigationAction,
} from "@react-navigation/native";
import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from "@react-navigation/native-stack";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { PersonPicker } from "@/src/components/ui/PersonPicker";
import { Sheet } from "@/src/components/ui/Sheet";
import { useProgressPersons } from "@/src/features/progress/hooks/useProgress";
import { MedicationDetailRow } from "@/src/features/reminder/components/medication/MedicationDetailRow";
import {
  canCorrectLocalRecipient,
  getLocalMedicationManagement,
} from "@/src/features/reminder/local/localMedicationManagement";
import { refreshLocalMedicationFromServer } from "@/src/features/reminder/local/localMedicationAdoption";
import type { LocalMedicationReminderRecord } from "@/src/features/reminder/local/localMedicationReminder.types";
import { useLocalMedicationReminderStore } from "@/src/features/reminder/local/localMedicationReminderStore";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { medicationApi } from "@/src/lib/api/endpoints/medication";
import {
  MEDICATION_COLORS,
  MEDICATION_ICONS,
  medicationAppearanceColor,
  medicationAppearanceIcon,
} from "@/src/features/treatment/utils/medicationAppearance";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";
import {
  afterLocalManagementSave,
  ManagementLoading,
  ManagementNotFound,
  useManagedMedicationRecord,
} from "./medicationManagementShared";

type RouteProp = NativeStackScreenProps<
  TreatmentStackParamList,
  typeof Routes.Treatment.MedicationInformation
>["route"];
type NavigationProp = NativeStackNavigationProp<TreatmentStackParamList>;
type Advice = "none" | "before" | "with" | "after" | "custom";
interface Form {
  recipientId: string | null;
  recipientName: string;
  isSelf: boolean;
  icon: string | null;
  color: string | null;
  advice: Advice;
  customAdvice: string;
}
const ADVICE_OPTIONS: { id: Advice; label: string; value: string | null }[] = [
  { id: "none", label: "هیچ‌کدام", value: null },
  { id: "before", label: "پیش از غذا", value: "پیش از غذا" },
  { id: "with", label: "همراه غذا", value: "همراه غذا" },
  { id: "after", label: "پس از غذا", value: "پس از غذا" },
  { id: "custom", label: "متن دلخواه", value: null },
];

function formFor(record: LocalMedicationReminderRecord): Form {
  const management = getLocalMedicationManagement(record);
  const value = management.intakeAdvice;
  const option = ADVICE_OPTIONS.find(
    (item) => item.id !== "custom" && item.value === value,
  );
  return {
    recipientId: record.subjectPatientId ?? record.submission.patientId ?? null,
    recipientName: record.recipientName || "گیرندهٔ فعلی",
    isSelf: record.isSelfRecipient,
    icon: management.appearanceIcon ?? null,
    color: management.appearanceColor ?? null,
    advice: option?.id ?? "custom",
    customAdvice: option ? "" : (value ?? ""),
  };
}
function adviceFor(form: Form): string | null {
  return form.advice === "custom"
    ? form.customAdvice.trim() || null
    : (ADVICE_OPTIONS.find((x) => x.id === form.advice)?.value ?? null);
}
function sameForm(a: Form, b: Form): boolean {
  return (
    a.recipientId === b.recipientId &&
    a.icon === b.icon &&
    a.color === b.color &&
    adviceFor(a) === adviceFor(b)
  );
}
function sameEditorForm(a: Form, b: Form): boolean {
  return (
    sameForm(a, b) &&
    a.advice === b.advice &&
    (a.advice !== "custom" || a.customAdvice === b.customAdvice)
  );
}

export function MedicationInformationScreen() {
  const route = useRoute<RouteProp>();
  const { record, hydrated } = useManagedMedicationRecord(route.params.localId);
  const refreshed = useRef<string | null>(null);
  useEffect(() => {
    if (!record || refreshed.current === record.localId) return;
    refreshed.current = record.localId;
    void refreshLocalMedicationFromServer(record.localId).catch(
      () => undefined,
    );
  }, [record]);
  if (!hydrated) return <ManagementLoading />;
  if (!record) return <ManagementNotFound />;
  return <MedicationInformationEditor key={record.localId} record={record} />;
}

function MedicationInformationEditor({
  record,
}: {
  record: LocalMedicationReminderRecord;
}) {
  const theme = useAppTheme();
  const navigation = useNavigation<NavigationProp>();
  const persons = useProgressPersons();
  const apply = useLocalMedicationReminderStore((s) => s.applyManagementUpdate);
  // While clean, derive directly from the live record so a server refresh is
  // visible. A user edit freezes the baseline until saved or discarded.
  const [session, setSession] = useState<{ baseline: Form; form: Form } | null>(
    null,
  );
  const observed = formFor(record);
  const baseline = session?.baseline ?? observed;
  const form = session?.form ?? observed;
  const setForm = (updater: (current: Form) => Form) =>
    setSession((previous) => {
      const base = previous?.baseline ?? observed;
      const next = updater(previous?.form ?? observed);
      return sameEditorForm(next, base) ? null : { baseline: base, form: next };
    });
  const [sheet, setSheet] = useState<"appearance" | "person" | "advice" | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [allowLeave, setAllowLeave] = useState(false);
  const actionToDispatch = useRef<NavigationAction | null>(null);
  const dirty = !sameEditorForm(form, baseline);
  const editable =
    record.activeState === "active" && record.syncState !== "conflict";
  const recipientEditable = editable && canCorrectLocalRecipient(record);
  const selectedIcon = medicationAppearanceIcon(
    form.icon,
    record.draft.medication?.dosageForm,
  );
  const appearanceColor = medicationAppearanceColor(theme, form.color);
  const customInvalid =
    form.advice === "custom" &&
    (!form.customAdvice.trim() ||
      (form.customAdvice.length > 100 &&
        form.customAdvice !== baseline.customAdvice));

  const leave = (action: NavigationAction) => {
    actionToDispatch.current = action;
    setAllowLeave(true);
  };
  useEffect(() => {
    if (allowLeave && actionToDispatch.current) {
      const action = actionToDispatch.current;
      actionToDispatch.current = null;
      navigation.dispatch(action);
    }
  }, [allowLeave, navigation]);

  const save = async (after?: NavigationAction) => {
    if (!editable || busyRef.current || customInvalid) return;
    const recipientChanged = form.recipientId !== baseline.recipientId;
    setError(null);
    if (recipientChanged && !form.recipientId) {
      setError("گیرندهٔ معتبر را انتخاب کنید.");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      let verifiedTimezone: string | null = null;
      if (recipientChanged) {
        // The persons list exposes the profile zone, but linked accounts can
        // override it. Resolve the actual scheduling zone and edit permission
        // from the server; an offline or old server must fail closed.
        const sourcePatientId =
          record.subjectPatientId ?? record.submission.patientId;
        if (!sourcePatientId) throw new Error("recipient_verification_failed");
        let sourceTimezone: string | null = null;
        try {
          const [source, destination] = await Promise.all([
            medicationApi.getMedicationEffectiveTimezone(sourcePatientId),
            medicationApi.getMedicationEffectiveTimezone(form.recipientId!),
          ]);
          sourceTimezone = source.timezone;
          verifiedTimezone = destination.timezone;
        } catch {
          throw new Error("recipient_verification_failed");
        }
        if (
          !sourceTimezone ||
          sourceTimezone !== record.timezone ||
          !verifiedTimezone ||
          verifiedTimezone !== record.timezone
        ) {
          throw new Error("recipient_timezone_mismatch");
        }
      }
      const updated = await apply(record.localId, (current) => {
        if (
          current.activeState !== "active" ||
          current.syncState === "conflict" ||
          !sameForm(formFor(current), baseline)
        )
          throw new Error("record_changed");
        if (recipientChanged && current.timezone !== verifiedTimezone) {
          throw new Error("recipient_timezone_mismatch");
        }
        if (recipientChanged && !canCorrectLocalRecipient(current)) {
          throw new Error("server_transfer_required");
        }
        const next = recipientChanged
          ? {
              ...current,
              subjectPatientId: form.recipientId ?? undefined,
              recipientName: form.recipientName,
              isSelfRecipient: form.isSelf,
              draft: {
                ...current.draft,
                recipient: {
                  patientId: form.recipientId ?? undefined,
                  name: form.recipientName,
                  isSelf: form.isSelf,
                },
              },
              submission: {
                ...current.submission,
                patientId: form.recipientId ?? undefined,
              },
            }
          : current;
        return {
          ...next,
          management: {
            ...getLocalMedicationManagement(next),
            intakeAdvice: adviceFor(form),
            appearanceIcon: form.icon,
            appearanceColor: form.color,
          },
        };
      });
      if (!updated) throw new Error("record_missing");
      setSession(null);
      void afterLocalManagementSave(record.localId, {
        notifications: recipientChanged,
      });
      leave(after ?? CommonActions.goBack());
    } catch (cause) {
      setError(
        cause instanceof Error &&
          cause.message === "recipient_verification_failed"
          ? "بررسی دسترسی و منطقهٔ زمانی مبدأ و مقصد ممکن نشد؛ اتصال را بررسی کنید. هیچ تغییری ذخیره نشد."
          : cause instanceof Error &&
              cause.message === "recipient_timezone_mismatch"
            ? "منطقهٔ زمانی مبدأ یا مقصد با برنامهٔ فعلی متفاوت است یا مشخص نیست؛ برای جلوگیری از جابه‌جایی نوبت‌ها، انتقال انجام نشد."
            : cause instanceof Error &&
                cause.message === "server_transfer_required"
              ? "انتقال این دارو و سوابق همگام‌شده هنوز از این صفحه امکان‌پذیر نیست؛ هیچ تغییری ذخیره نشد."
              : cause instanceof Error && cause.message === "record_changed"
                ? "اطلاعات دارو هم‌زمان در جای دیگری تغییر کرده است؛ برای جلوگیری از بازنویسی، تغییرات ذخیره نشد."
                : "ذخیره انجام نشد؛ تغییرات شما باقی مانده‌اند.",
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  usePreventRemove(dirty && !allowLeave, ({ data }) => {
    if (busyRef.current) return;
    Alert.alert(
      "تغییرات ذخیره نشده",
      "می‌خواهید پیش از خروج تغییرات را ذخیره کنید؟",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "بدون ذخیره",
          style: "destructive",
          onPress: () => leave(data.action),
        },
        { text: "ذخیره", onPress: () => void save(data.action) },
      ],
    );
  });

  const options = (persons.data ?? []).filter(
    (p) =>
      p.is_self ||
      p.permitted_tabs.includes("medications") ||
      p.patient_id === form.recipientId,
  );
  const personItems = options.map((p) => ({
    id: p.patient_id,
    name: p.display_name,
    subtitle: p.is_self ? "خودم" : undefined,
  }));
  const selectedAdvice =
    ADVICE_OPTIONS.find((x) => x.id === form.advice)?.label ?? "هیچ‌کدام";
  const separator = (
    <View
      style={{
        height: StyleSheet.hairlineWidth,
        backgroundColor: theme.colors.border.secondary,
      }}
    />
  );

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <MedicationSelectionHeader
        title={record.medicationName || "داروی نامشخص"}
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: theme.spacing.lg,
          paddingBottom: theme.spacing[32],
        }}
      >
        <View
          style={{ alignItems: "center", paddingVertical: theme.spacing.xl }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="ویرایش رنگ و آیکن دارو"
            disabled={!editable || busy}
            onPress={() => setSheet("appearance")}
            style={{
              width: 104,
              height: 104,
              borderRadius: theme.radius.pill,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: appearanceColor,
            }}
          >
            <AppIcon
              name={selectedIcon}
              size={theme.icons.xl}
              color={theme.colors.avatar.ink}
            />
            <View
              style={{
                position: "absolute",
                bottom: 0,
                right: 0,
                width: 36,
                height: 36,
                borderRadius: theme.radius.pill,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: theme.colors.background.surface,
                borderWidth: theme.borders.thin,
                borderColor: theme.colors.border.secondary,
              }}
            >
              <AppIcon
                name="Pencil"
                size={theme.icons.sm}
                color={theme.colors.action.primary}
              />
            </View>
          </Pressable>
        </View>
        <MedicationDetailRow
          label="دارو برای"
          value={form.isSelf ? "خودم" : form.recipientName}
          disabled={!recipientEditable || busy}
          onPress={() => setSheet("person")}
        />
        {!recipientEditable && editable ? (
          <AppText variant="captionMd" color="secondary" align="right">
            انتقال گیرنده برای دارویی که همگام‌سازی آن شروع شده است هنوز فعال
            نیست؛ اطلاعات دارو تغییر نمی‌کند.
          </AppText>
        ) : null}
        {separator}
        <MedicationDetailRow
          label="توصیهٔ مصرف"
          value={selectedAdvice}
          disabled={!editable || busy}
          onPress={() => setSheet("advice")}
        />
        {form.advice === "custom" ? (
          <View
            style={{ gap: theme.spacing.xs, paddingVertical: theme.spacing.sm }}
          >
            <TextInput
              testID="information-custom-advice"
              accessibilityLabel="متن دلخواه توصیهٔ مصرف"
              value={form.customAdvice}
              onChangeText={(value) =>
                setForm((f) => ({ ...f, customAdvice: value }))
              }
              editable={editable && !busy}
              maxLength={100}
              multiline
              placeholder="متن توصیه را بنویسید"
              placeholderTextColor={theme.colors.text.tertiary}
              style={{
                minHeight: 100,
                borderWidth: theme.borders.thin,
                borderColor: theme.colors.border.primary,
                borderRadius: theme.radius.md,
                backgroundColor: theme.colors.background.surface,
                color: theme.colors.text.primary,
                padding: theme.spacing.md,
                textAlign: "right",
                writingDirection: "rtl",
                textAlignVertical: "top",
                fontFamily: theme.typography.fontFamily.persian,
                fontSize: theme.typography.body.md.fontSize,
              }}
            />
            <AppText
              variant="captionMd"
              color={customInvalid ? "error" : "secondary"}
              align="right"
            >
              {toPersianDigits(form.customAdvice.length)} از ۱۰۰ نویسه
              {form.customAdvice.length > 100
                ? "؛ متن قبلی تا زمان ویرایش حفظ می‌شود."
                : ""}
            </AppText>
          </View>
        ) : null}
        {!editable ? (
          <AppText variant="bodySm" color="secondary" align="right">
            در وضعیت فعلی امکان ویرایش وجود ندارد.
          </AppText>
        ) : null}
        {error ? (
          <AppText
            variant="bodySm"
            color="error"
            align="right"
            style={{ marginTop: theme.spacing.md }}
          >
            {error}
          </AppText>
        ) : null}
      </ScrollView>
      <View
        style={{
          paddingHorizontal: theme.spacing.lg,
          paddingVertical: theme.spacing.md,
          borderTopWidth: theme.borders.thin,
          borderColor: theme.colors.border.secondary,
          backgroundColor: theme.colors.background.primary,
        }}
      >
        <Button
          title="ذخیره"
          fullWidth
          disabled={!editable || !dirty || customInvalid || busy}
          loading={busy}
          onPress={() => void save()}
        />
      </View>
      <PersonPicker
        visible={sheet === "person"}
        onClose={() => setSheet(null)}
        title="دارو برای چه کسی است؟"
        description="تغییر گیرنده، دارو و سوابق آن را به فرد انتخاب‌شده منتقل می‌کند."
        persons={personItems}
        selectedId={form.recipientId ?? undefined}
        isLoading={persons.isLoading}
        errorMessage={persons.isError ? "دریافت افراد ممکن نشد." : undefined}
        onRetry={() => void persons.refetch()}
        onSelect={(item) => {
          const person = options.find((p) => p.patient_id === item.id);
          if (person)
            setForm((f) => ({
              ...f,
              recipientId: person.patient_id,
              recipientName: person.display_name,
              isSelf: person.is_self,
            }));
          setSheet(null);
        }}
      />
      <Sheet
        visible={sheet === "advice"}
        onClose={() => setSheet(null)}
        title="توصیهٔ مصرف"
      >
        {ADVICE_OPTIONS.map((option) => (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: form.advice === option.id }}
            onPress={() => {
              setForm((f) => ({ ...f, advice: option.id }));
              setSheet(null);
            }}
            style={{
              minHeight: theme.accessibility.touchTarget,
              flexDirection: "row-reverse",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: theme.spacing.md,
            }}
          >
            <AppText variant="bodyMd">{option.label}</AppText>
            {form.advice === option.id ? (
              <AppIcon
                name="Check"
                color={theme.colors.action.primary}
                size={theme.icons.sm}
              />
            ) : null}
          </Pressable>
        ))}
      </Sheet>
      <Sheet
        visible={sheet === "appearance"}
        onClose={() => setSheet(null)}
        title="رنگ و آیکن دارو"
        maxHeight="expanded"
        scrollable
      >
        <AppText variant="labelLg" align="right">
          رنگ
        </AppText>
        <View
          style={{
            flexDirection: "row-reverse",
            flexWrap: "wrap",
            justifyContent: "center",
            marginVertical: theme.spacing.md,
          }}
        >
          {MEDICATION_COLORS.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`رنگ ${item.label}`}
              accessibilityState={{
                selected: (form.color ?? "mint") === item.id,
              }}
              onPress={() => setForm((f) => ({ ...f, color: item.id }))}
              style={{
                width: 48,
                height: 48,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: theme.radius.pill,
                  backgroundColor: medicationAppearanceColor(theme, item.id),
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth:
                    (form.color ?? "mint") === item.id
                      ? theme.borders.medium
                      : 0,
                  borderColor: theme.colors.avatar.ink,
                }}
              >
                {(form.color ?? "mint") === item.id ? (
                  <AppIcon
                    name="Check"
                    color={theme.colors.avatar.ink}
                    size={theme.icons.sm}
                  />
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
        <AppText variant="labelLg" align="right">
          آیکن
        </AppText>
        <View
          style={{
            flexDirection: "row-reverse",
            flexWrap: "wrap",
            justifyContent: "center",
            marginVertical: theme.spacing.md,
          }}
        >
          {MEDICATION_ICONS.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`آیکن ${item.label}`}
              accessibilityState={{ selected: selectedIcon === item.id }}
              onPress={() => setForm((f) => ({ ...f, icon: item.id }))}
              style={{
                width: 64,
                height: 64,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: theme.radius.md,
                borderWidth:
                  selectedIcon === item.id
                    ? theme.borders.medium
                    : theme.borders.thin,
                borderColor:
                  selectedIcon === item.id
                    ? theme.colors.action.primary
                    : theme.colors.border.secondary,
                margin: theme.spacing.xs,
              }}
            >
              <AppIcon
                name={item.id}
                size={theme.icons.md}
                color={theme.colors.text.primary}
              />
            </Pressable>
          ))}
        </View>
        <Button title="انجام شد" fullWidth onPress={() => setSheet(null)} />
      </Sheet>
    </Screen>
  );
}
