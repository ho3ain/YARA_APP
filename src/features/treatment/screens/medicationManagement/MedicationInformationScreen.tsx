import { useNavigation, useRoute } from "@react-navigation/native";
import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from "@react-navigation/native-stack";
import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";

import { useAccountStore } from "@/src/app/state/accountStore";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import {
  canCorrectLocalRecipient,
  getLocalMedicationManagement,
} from "@/src/features/reminder/local/localMedicationManagement";
import { useLocalMedicationReminderStore } from "@/src/features/reminder/local/localMedicationReminderStore";
import { useAppTheme } from "@/src/theme/useAppTheme";

import {
  afterLocalManagementSave,
  ManagementLoading,
  ManagementNotFound,
  ManagementShell,
  useManagedMedicationRecord,
} from "./medicationManagementShared";

type RouteProp = NativeStackScreenProps<
  TreatmentStackParamList,
  typeof Routes.Treatment.MedicationInformation
>["route"];
type NavigationProp = NativeStackNavigationProp<TreatmentStackParamList>;

interface RecipientOption {
  patientId: string;
  name: string;
  isSelf: boolean;
}

/**
 * Card 1 — Medication information.
 *
 * Identity (catalog/custom name) is shown as registered; renaming a catalog
 * medication would falsify what the plan refers to, so it is read-only here.
 * The recipient can be corrected only while the medication provably never
 * left this device (no server row, no sync attempt, no dose history) —
 * afterwards the recipient anchors the PatientMedication, its plans,
 * occurrences, intake and inventory, and silently moving that history to
 * another person would be a clinical-data integrity failure.
 */
export function MedicationInformationScreen() {
  const theme = useAppTheme();
  const route = useRoute<RouteProp>();
  const navigation = useNavigation<NavigationProp>();
  const { record, hydrated } = useManagedMedicationRecord(route.params.localId);
  const applyManagementUpdate = useLocalMedicationReminderStore(
    (s) => s.applyManagementUpdate,
  );
  const selfPatient = useAccountStore((s) => s.selfPatient);
  const activePerson = useAccountStore((s) => s.activePerson);

  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const options = useMemo<RecipientOption[]>(() => {
    const list: RecipientOption[] = [];
    const seen = new Set<string>();
    const push = (option: RecipientOption | null) => {
      if (!option || seen.has(option.patientId)) return;
      seen.add(option.patientId);
      list.push(option);
    };
    if (record) {
      const currentId =
        record.subjectPatientId ?? record.submission.patientId;
      if (currentId) {
        push({
          patientId: currentId,
          name: record.recipientName || "گیرندهٔ فعلی",
          isSelf: record.isSelfRecipient,
        });
      }
    }
    if (selfPatient) {
      push({
        patientId: selfPatient.patient_id,
        name:
          `${selfPatient.first_name} ${selfPatient.last_name}`.trim() || "من",
        isSelf: true,
      });
    }
    if (activePerson && activePerson.type !== "self") {
      push({
        patientId: activePerson.id,
        name: activePerson.displayName,
        isSelf: false,
      });
    }
    return list;
  }, [record, selfPatient, activePerson]);

  if (!hydrated) return <ManagementLoading />;
  if (!record) return <ManagementNotFound />;

  const management = getLocalMedicationManagement(record);
  const recipientEditable =
    record.activeState === "active" && canCorrectLocalRecipient(record);
  const currentPatientId =
    record.subjectPatientId ?? record.submission.patientId ?? null;
  const effectiveSelection = selectedPatientId ?? currentPatientId;
  const conditionText =
    record.draft.condition.state === "CATALOG"
      ? "از فهرست شرایط پزشکی"
      : record.draft.condition.state === "OTHER"
        ? record.draft.condition.conditionCustom ?? "سایر"
        : "ترجیح داده نشده بیان شود";

  const saveRecipient = async () => {
    const chosen = options.find((o) => o.patientId === effectiveSelection);
    if (!chosen || chosen.patientId === currentPatientId) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await applyManagementUpdate(record.localId, (current) => {
        if (!canCorrectLocalRecipient(current)) return current;
        return {
          ...current,
          draft: {
            ...current.draft,
            recipient: {
              patientId: chosen.patientId,
              name: chosen.name,
              isSelf: chosen.isSelf,
            },
          },
          recipientName: chosen.name,
          isSelfRecipient: chosen.isSelf,
          subjectPatientId: chosen.patientId,
          submission: { ...current.submission, patientId: chosen.patientId },
        };
      });
      if (!updated) throw new Error("record_missing");
      setMessage("گیرنده روی این دستگاه اصلاح و ذخیره شد.");
      void afterLocalManagementSave(record.localId);
    } catch {
      // The selection stays on screen so the user can retry without redoing it.
      setError("ذخیره روی این دستگاه انجام نشد؛ انتخاب شما باقی مانده است، دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ManagementShell>
      <Card variant="default" padding="md">
        <View style={{ gap: theme.spacing.sm }}>
          <AppText variant="headingMd">
            {record.medicationName || "داروی نامشخص"}
          </AppText>
          {record.genericName ? (
            <AppText variant="bodyMd" color="secondary">
              {record.genericName}
            </AppText>
          ) : null}
          <AppText variant="bodySm" color="secondary">
            دلیل مصرف: {conditionText}
          </AppText>
          <AppText variant="bodySm" color="secondary">
            نام و هویت دارو همان است که هنگام ثبت انتخاب شده و از این صفحه
            قابل تغییر نیست.
          </AppText>
        </View>
      </Card>

      <Card variant="default" padding="md">
        <View style={{ gap: theme.spacing.sm }}>
          <AppText variant="headingSm">گیرندهٔ دارو</AppText>
          {recipientEditable ? (
            <>
              <AppText variant="bodySm" color="secondary">
                این دارو هنوز به سرور ارسال نشده است؛ اگر گیرنده اشتباه انتخاب
                شده، همین حالا می‌توانید اصلاحش کنید.
              </AppText>
              {options.map((option) => {
                const selected = effectiveSelection === option.patientId;
                return (
                  <Pressable
                    key={option.patientId}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={option.name}
                    disabled={busy}
                    onPress={() => setSelectedPatientId(option.patientId)}
                    style={{
                      padding: theme.spacing.md,
                      borderRadius: theme.radius.lg,
                      borderWidth: 1,
                      borderColor: selected
                        ? theme.colors.action.primary
                        : theme.colors.border.primary,
                      backgroundColor: selected
                        ? theme.colors.background.secondary
                        : theme.colors.background.surface,
                    }}
                  >
                    <AppText variant="bodyMd">
                      {option.isSelf ? `${option.name} (خودم)` : option.name}
                    </AppText>
                  </Pressable>
                );
              })}
              <Button
                title="ذخیرهٔ گیرنده"
                onPress={() => void saveRecipient()}
                loading={busy}
                disabled={
                  busy ||
                  !effectiveSelection ||
                  effectiveSelection === currentPatientId
                }
                fullWidth
              />
            </>
          ) : (
            <>
              <AppText variant="bodyMd">
                {record.isSelfRecipient
                  ? "برای خود شما"
                  : `برای ${record.recipientName}`}
              </AppText>
              <AppText variant="bodySm" color="secondary">
                گیرندهٔ این دارو قابل تغییر نیست، چون برنامهٔ مصرف، سوابقهٔ
                دوزها و موجودی آن به همین فرد وابسته است و انتقال آن‌ها به
                فرد دیگری امن نیست. برای فرد دیگر، داروی جداگانه‌ای ثبت
                کنید.
              </AppText>
            </>
          )}
        </View>
      </Card>

      <Card variant="default" padding="md">
        <View style={{ gap: theme.spacing.sm }}>
          <AppText variant="headingSm">توصیهٔ مصرف</AppText>
          <AppText variant="bodyMd" color="secondary">
            {management.intakeAdvice
              ? management.intakeAdvice
              : "توصیه‌ای ثبت نشده است."}
          </AppText>
          <Button
            title={
              management.intakeAdvice ? "ویرایش توصیهٔ مصرف" : "افزودن توصیهٔ مصرف"
            }
            variant="outline"
            disabled={record.activeState !== "active"}
            onPress={() =>
              navigation.navigate(Routes.Treatment.MedicationIntakeAdvice, {
                localId: record.localId,
              })
            }
            fullWidth
          />
        </View>
      </Card>

      {message ? (
        <AppText variant="bodySm" color="secondary">
          {message}
        </AppText>
      ) : null}
      {error ? (
        <AppText variant="bodySm" color="error">
          {error}
        </AppText>
      ) : null}
    </ManagementShell>
  );
}
