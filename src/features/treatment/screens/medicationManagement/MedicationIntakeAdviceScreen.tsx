import { useRoute } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useEffect, useRef, useState } from "react";
import { TextInput, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { resolveFontFamily } from "@/src/constants/fonts";
import { getLocalMedicationManagement } from "@/src/features/reminder/local/localMedicationManagement";
import { localSyncStateLabel } from "@/src/features/reminder/local/localMedicationReminderLabels";
import { useLocalMedicationReminderStore } from "@/src/features/reminder/local/localMedicationReminderStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";

import {
  afterLocalManagementSave,
  ManagementLoading,
  ManagementNotFound,
  ManagementShell,
  useManagedMedicationRecord,
} from "./medicationManagementShared";

type RouteProp = NativeStackScreenProps<
  TreatmentStackParamList,
  typeof Routes.Treatment.MedicationIntakeAdvice
>["route"];

/** Matches the backend DTO bound for `intake_advice`. */
const ADVICE_MAX_LENGTH = 2000;

/**
 * Card 1 (separate page) — patient-entered intake advice.
 *
 * This text is exactly what the patient/caregiver writes (for example what
 * their doctor or pharmacist told them). The app never generates, suggests
 * or rewrites medical instructions here.
 */
export function MedicationIntakeAdviceScreen() {
  const theme = useAppTheme();
  const route = useRoute<RouteProp>();
  const { record, hydrated } = useManagedMedicationRecord(route.params.localId);
  const applyManagementUpdate = useLocalMedicationReminderStore(
    (s) => s.applyManagementUpdate,
  );

  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seededFor = useRef<string | null>(null);

  useEffect(() => {
    if (record && seededFor.current !== record.localId) {
      seededFor.current = record.localId;
      setText(getLocalMedicationManagement(record).intakeAdvice ?? "");
    }
  }, [record]);

  if (!hydrated) return <ManagementLoading />;
  if (!record) return <ManagementNotFound />;

  const value = text ?? "";
  const editable = record.activeState === "active";
  const tooLong = value.length > ADVICE_MAX_LENGTH;

  const save = async () => {
    if (tooLong || busy) return;
    setBusy(true);
    setError(null);
    const trimmed = value.trim();
    try {
      const updated = await applyManagementUpdate(record.localId, (current) => ({
        ...current,
        management: {
          ...getLocalMedicationManagement(current),
          intakeAdvice: trimmed.length > 0 ? trimmed : null,
        },
      }));
      if (!updated) throw new Error("record_missing");
      setSavedAt(new Date().toISOString());
      void afterLocalManagementSave(record.localId, { notifications: false });
    } catch {
      // The typed text is deliberately left untouched for a retry.
      setError("ذخیره روی این دستگاه انجام نشد؛ متن شما باقی مانده است، دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ManagementShell>
      <Card variant="default" padding="md">
        <View style={{ gap: theme.spacing.sm }}>
          <AppText variant="headingSm">
            توصیهٔ مصرف {record.medicationName}
          </AppText>
          <AppText variant="bodySm" color="secondary">
            این متن را خودتان می‌نویسید؛ مثلاً همان دستوری که پزشک یا داروساز
            به شما داده است. برنامه هیچ توصیهٔ پزشکی‌ای تولید یا پیشنهاد
            نمی‌کند.
          </AppText>
          <TextInput
            testID="intake-advice-input"
            accessibilityLabel="توصیهٔ مصرف"
            value={value}
            onChangeText={setText}
            editable={editable && !busy}
            multiline
            textAlignVertical="top"
            placeholder="توصیهٔ مصرف را اینجا بنویسید"
            placeholderTextColor={theme.colors.text.tertiary}
            style={{
              minHeight: 140,
              borderWidth: 1,
              borderColor: tooLong
                ? theme.colors.status.error
                : theme.colors.border.primary,
              borderRadius: theme.radius.md,
              backgroundColor: theme.colors.background.surface,
              color: theme.colors.text.primary,
              padding: theme.spacing.md,
              fontFamily: resolveFontFamily(
                "persian",
                theme.typography.body.md.fontWeight,
              ),
              fontSize: theme.typography.body.md.fontSize,
              textAlign: "right",
              writingDirection: "rtl",
            }}
          />
          <AppText variant="captionMd" color={tooLong ? "error" : "secondary"}>
            {toPersianDigits(value.length)} از {toPersianDigits(ADVICE_MAX_LENGTH)} نویسه
          </AppText>
          {!editable ? (
            <AppText variant="bodySm" color="secondary">
              این یادآور لغو شده است و توصیهٔ مصرف آن قابل ویرایش نیست.
            </AppText>
          ) : null}
          <Button
            title="ذخیرهٔ توصیه"
            onPress={() => void save()}
            loading={busy}
            disabled={!editable || busy || tooLong}
            fullWidth
          />
          {savedAt ? (
            <AppText variant="bodySm" color="secondary">
              روی این دستگاه ذخیره شد. وضعیت همگام‌سازی:{" "}
              {localSyncStateLabel(record)}
            </AppText>
          ) : null}
          {error ? (
            <AppText variant="bodySm" color="error">
              {error}
            </AppText>
          ) : null}
        </View>
      </Card>
    </ManagementShell>
  );
}
