import { useRoute } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useEffect, useRef, useState } from "react";
import { Switch, TextInput, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { resolveFontFamily } from "@/src/constants/fonts";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { refreshLocalMedicationFromServer } from "@/src/features/reminder/local/localMedicationAdoption";
import {
  applyLocalInventoryCorrection,
  applyLocalInventorySettings,
  applyLocalPackageAdded,
  getLocalMedicationManagement,
  setupLocalInventory,
} from "@/src/features/reminder/local/localMedicationManagement";
import { localSyncStateLabel } from "@/src/features/reminder/local/localMedicationReminderLabels";
import {
  newLocalUuid,
  useLocalMedicationReminderStore,
} from "@/src/features/reminder/local/localMedicationReminderStore";
import type { LocalMedicationInventoryEvent } from "@/src/features/reminder/local/localMedicationReminder.types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { formatPersianNumber, toPersianDigits } from "@/src/utils/digits";

import {
  afterLocalManagementSave,
  ManagementLoading,
  ManagementNotFound,
  ManagementShell,
  parseWholeCount,
  useManagedMedicationRecord,
} from "./medicationManagementShared";

type RouteProp = NativeStackScreenProps<
  TreatmentStackParamList,
  typeof Routes.Treatment.MedicationInventoryManagement
>["route"];

const EVENT_LABELS: Record<LocalMedicationInventoryEvent["type"], string> = {
  initial_setup: "راه‌اندازی موجودی",
  package_added: "افزودن بستهٔ جدید",
  manual_adjustment: "اصلاح دستی موجودی",
  consumption: "مصرف ثبت‌شده",
};

function CountInput({
  theme,
  label,
  value,
  onChangeText,
  editable,
  testID,
}: {
  theme: AppTheme;
  label: string;
  value: string;
  onChangeText: (next: string) => void;
  editable: boolean;
  testID?: string;
}) {
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <AppText variant="bodySm" color="secondary">
        {label}
      </AppText>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        keyboardType="number-pad"
        placeholder="۰"
        placeholderTextColor={theme.colors.text.tertiary}
        style={{
          height: 48,
          borderWidth: 1,
          borderColor: theme.colors.border.primary,
          borderRadius: theme.radius.md,
          backgroundColor: theme.colors.background.surface,
          color: theme.colors.text.primary,
          paddingHorizontal: theme.spacing.md,
          fontFamily: resolveFontFamily(
            "persian",
            theme.typography.body.md.fontWeight,
          ),
          fontSize: theme.typography.body.md.fontSize,
          textAlign: "right",
        }}
      />
    </View>
  );
}

function ReasonInput({
  theme,
  value,
  onChangeText,
  editable,
}: {
  theme: AppTheme;
  value: string;
  onChangeText: (next: string) => void;
  editable: boolean;
}) {
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <AppText variant="bodySm" color="secondary">
        دلیل تغییر (اختیاری)
      </AppText>
      <TextInput
        accessibilityLabel="دلیل تغییر موجودی"
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        maxLength={500}
        placeholder="مثلاً شمارش دستی بسته"
        placeholderTextColor={theme.colors.text.tertiary}
        style={{
          height: 48,
          borderWidth: 1,
          borderColor: theme.colors.border.primary,
          borderRadius: theme.radius.md,
          backgroundColor: theme.colors.background.surface,
          color: theme.colors.text.primary,
          paddingHorizontal: theme.spacing.md,
          fontFamily: resolveFontFamily(
            "persian",
            theme.typography.body.md.fontWeight,
          ),
          fontSize: theme.typography.body.md.fontSize,
          textAlign: "right",
          writingDirection: "rtl",
        }}
      />
    </View>
  );
}

/**
 * Card 2 — Inventory.
 *
 * Stock is a counted whole-unit ledger on the existing inventory model:
 * the current row is a projection, and every change here (setup, package
 * added, manual correction) becomes a traceable event with a stable client
 * id that sync replays exactly once, in order, after the setup baseline.
 * Nothing is ever deducted merely because time passed; consumption events
 * only arrive from the server's actual-intake path and are shown as read.
 */
export function MedicationInventoryManagementScreen() {
  const theme = useAppTheme();
  const route = useRoute<RouteProp>();
  const { record, hydrated } = useManagedMedicationRecord(route.params.localId);
  const applyManagementUpdate = useLocalMedicationReminderStore(
    (s) => s.applyManagementUpdate,
  );

  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [setupInitial, setSetupInitial] = useState("");
  const [setupThreshold, setSetupThreshold] = useState("");
  const [setupEnabled, setSetupEnabled] = useState(true);

  const [packageQuantity, setPackageQuantity] = useState("");
  const [packageReason, setPackageReason] = useState("");
  const [correctionTarget, setCorrectionTarget] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");
  const [settingsThreshold, setSettingsThreshold] = useState<string | null>(null);
  const [settingsEnabled, setSettingsEnabled] = useState<boolean | null>(null);

  // One stable client event id per in-flight user action: if the durable
  // write fails, the retry reuses the same id and can never double-apply.
  const setupEventId = useRef<string | null>(null);
  const packageEventId = useRef<string | null>(null);
  const correctionEventId = useRef<string | null>(null);
  const refreshedFor = useRef<string | null>(null);

  const localId = record?.localId;
  useEffect(() => {
    if (!localId || refreshedFor.current === localId) return;
    refreshedFor.current = localId;
    // Clean synced records pick up server-side consumption here; dirty
    // records are left untouched by design.
    void refreshLocalMedicationFromServer(localId).catch(() => undefined);
  }, [localId]);

  if (!hydrated) return <ManagementLoading />;
  if (!record) return <ManagementNotFound />;

  const management = getLocalMedicationManagement(record);
  const inventory = management.inventory;
  const editable = record.activeState === "active";
  const anyBusy = busy !== null;

  const fail = (text: string) => {
    setError(text);
    setMessage(null);
  };
  const succeed = (text: string) => {
    setMessage(text);
    setError(null);
    void afterLocalManagementSave(record.localId, { notifications: false });
  };

  const runSetup = async () => {
    const initial = parseWholeCount(setupInitial);
    const threshold = parseWholeCount(setupThreshold);
    if (initial === null || initial < 1) {
      fail("موجودی اولیه باید دست‌کم ۱ واحد باشد.");
      return;
    }
    if (threshold === null || threshold < 0 || threshold > initial) {
      fail("حد هشدار موجودی باید بین صفر تا موجودی اولیه باشد.");
      return;
    }
    setBusy("setup");
    setError(null);
    setupEventId.current ??= newLocalUuid();
    try {
      const updated = await applyManagementUpdate(record.localId, (current) =>
        setupLocalInventory(current, {
          initialCount: initial,
          refillThreshold: threshold,
          refillReminderEnabled: setupEnabled,
          clientEventId: setupEventId.current as string,
        }),
      );
      if (!updated) throw new Error("record_missing");
      setupEventId.current = null;
      succeed("موجودی روی این دستگاه ذخیره شد و در نوبت همگام‌سازی قرار گرفت.");
    } catch {
      fail("ذخیرهٔ موجودی روی این دستگاه انجام نشد؛ مقادیر واردشده باقی مانده است.");
    } finally {
      setBusy(null);
    }
  };

  const runPackage = async () => {
    const quantity = parseWholeCount(packageQuantity);
    if (quantity === null || quantity < 1) {
      fail("تعداد واحدهای بستهٔ جدید باید دست‌کم ۱ باشد.");
      return;
    }
    setBusy("package");
    setError(null);
    packageEventId.current ??= newLocalUuid();
    try {
      const updated = await applyManagementUpdate(record.localId, (current) =>
        applyLocalPackageAdded(current, {
          quantityAdded: quantity,
          clientEventId: packageEventId.current as string,
          reason: packageReason,
        }),
      );
      if (!updated) throw new Error("record_missing");
      packageEventId.current = null;
      setPackageQuantity("");
      setPackageReason("");
      succeed("بستهٔ جدید به موجودی اضافه و روی این دستگاه ذخیره شد.");
    } catch {
      fail("افزودن بسته روی این دستگاه ذخیره نشد؛ مقادیر واردشده باقی مانده است.");
    } finally {
      setBusy(null);
    }
  };

  const runCorrection = async () => {
    if (!inventory) return;
    const target = parseWholeCount(correctionTarget);
    if (target === null || target < 0) {
      fail("موجودی شمرده‌شده باید یک عدد صحیح نامنفی باشد.");
      return;
    }
    if (target === inventory.remainingCount) {
      fail("موجودی شمرده‌شده با موجودی فعلی برابر است؛ تغییری برای ثبت وجود ندارد.");
      return;
    }
    setBusy("correction");
    setError(null);
    correctionEventId.current ??= newLocalUuid();
    try {
      const updated = await applyManagementUpdate(record.localId, (current) =>
        applyLocalInventoryCorrection(current, {
          targetRemainingCount: target,
          clientEventId: correctionEventId.current as string,
          reason: correctionReason,
        }),
      );
      if (!updated) throw new Error("record_missing");
      correctionEventId.current = null;
      setCorrectionTarget("");
      setCorrectionReason("");
      succeed("اصلاح موجودی با دلیل آن در تاریخچه ثبت و ذخیره شد.");
    } catch {
      fail("اصلاح موجودی روی این دستگاه ذخیره نشد؛ مقادیر واردشده باقی مانده است.");
    } finally {
      setBusy(null);
    }
  };

  const runSettings = async () => {
    if (!inventory) return;
    const threshold = parseWholeCount(
      settingsThreshold ?? String(inventory.refillThreshold),
    );
    if (threshold === null || threshold < 0 || threshold > inventory.initialCount) {
      fail("حد هشدار موجودی باید بین صفر تا کل موجودی ثبت‌شده باشد.");
      return;
    }
    setBusy("settings");
    setError(null);
    try {
      const updated = await applyManagementUpdate(record.localId, (current) =>
        applyLocalInventorySettings(current, {
          refillThreshold: threshold,
          refillReminderEnabled: settingsEnabled ?? inventory.refillReminderEnabled,
        }),
      );
      if (!updated) throw new Error("record_missing");
      succeed("تنظیمات موجودی روی این دستگاه ذخیره شد.");
    } catch {
      fail("ذخیرهٔ تنظیمات موجودی روی این دستگاه انجام نشد؛ دوباره تلاش کنید.");
    } finally {
      setBusy(null);
    }
  };

  const eventsNewestFirst = inventory
    ? [...inventory.events].reverse()
    : [];
  const lowStock =
    inventory !== undefined &&
    inventory.refillReminderEnabled &&
    inventory.remainingCount <= inventory.refillThreshold;

  return (
    <ManagementShell>
      {!editable ? (
        <AppText variant="bodySm" color="secondary">
          این یادآور لغو شده است؛ موجودی فقط برای مشاهده نمایش داده می‌شود.
        </AppText>
      ) : null}

      {!inventory ? (
        <Card variant="default" padding="md">
          <View style={{ gap: theme.spacing.sm }}>
            <AppText variant="headingSm">راه‌اندازی پیگیری موجودی</AppText>
            <AppText variant="bodySm" color="secondary">
              تعداد واحدهای فعلی دارو را بشمارید و وارد کنید. موجودی فقط با
              ثبت‌های شما و مصرف واقعی تغییر می‌کند؛ گذشت زمان به‌تنهایی از
              آن کم نمی‌کند.
            </AppText>
            <CountInput
              theme={theme}
              label="موجودی فعلی (واحد)"
              value={setupInitial}
              onChangeText={setSetupInitial}
              editable={editable && !anyBusy}
              testID="inventory-setup-initial"
            />
            <CountInput
              theme={theme}
              label="هشدار وقتی موجودی به این تعداد رسید"
              value={setupThreshold}
              onChangeText={setSetupThreshold}
              editable={editable && !anyBusy}
              testID="inventory-setup-threshold"
            />
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <AppText variant="bodyMd">یادآوری تأمین مجدد دارو</AppText>
              <Switch
                accessibilityLabel="یادآوری تأمین مجدد دارو"
                value={setupEnabled}
                onValueChange={setSetupEnabled}
                disabled={!editable || anyBusy}
              />
            </View>
            <Button
              title="فعال‌کردن پیگیری موجودی"
              onPress={() => void runSetup()}
              loading={busy === "setup"}
              disabled={!editable || anyBusy}
              fullWidth
            />
          </View>
        </Card>
      ) : (
        <>
          <Card variant="default" padding="md">
            <View style={{ gap: theme.spacing.sm }}>
              <AppText variant="headingSm">موجودی فعلی</AppText>
              <AppText variant="headingLg">
                {formatPersianNumber(inventory.remainingCount)} واحد
              </AppText>
              <AppText variant="bodySm" color="secondary">
                کل ثبت‌شده: {formatPersianNumber(inventory.initialCount)} واحد
                {" — "}
                حد هشدار: {formatPersianNumber(inventory.refillThreshold)} واحد
              </AppText>
              {lowStock ? (
                <AppText variant="bodySm" color="error">
                  موجودی به حد هشدار رسیده است؛ تأمین مجدد دارو را بررسی کنید.
                </AppText>
              ) : null}
              <AppText variant="bodySm" color="secondary">
                وضعیت همگام‌سازی: {localSyncStateLabel(record)}
              </AppText>
            </View>
          </Card>

          <Card variant="default" padding="md">
            <View style={{ gap: theme.spacing.sm }}>
              <AppText variant="headingSm">افزودن بستهٔ جدید</AppText>
              <AppText variant="bodySm" color="secondary">
                تعداد واحدهای داخل بسته(های) تازه را همان‌طور که شمرده‌اید
                وارد کنید؛ برنامه اندازهٔ بسته را حدس نمی‌زند.
              </AppText>
              <CountInput
                theme={theme}
                label="واحدهای افزوده‌شده"
                value={packageQuantity}
                onChangeText={setPackageQuantity}
                editable={editable && !anyBusy}
                testID="inventory-package-quantity"
              />
              <ReasonInput
                theme={theme}
                value={packageReason}
                onChangeText={setPackageReason}
                editable={editable && !anyBusy}
              />
              <Button
                title="افزودن به موجودی"
                onPress={() => void runPackage()}
                loading={busy === "package"}
                disabled={!editable || anyBusy}
                fullWidth
              />
            </View>
          </Card>

          <Card variant="default" padding="md">
            <View style={{ gap: theme.spacing.sm }}>
              <AppText variant="headingSm">اصلاح دستی موجودی</AppText>
              <AppText variant="bodySm" color="secondary">
                اگر شمارش واقعی با عدد بالا فرق دارد، موجودی شمرده‌شده را وارد
                کنید. این اصلاح با دلیلش در تاریخچه می‌ماند و اگر موجودی روی
                سرور در این فاصله تغییر کرده باشد، به‌جای بازنویسی بی‌صدا
                جلوی آن گرفته می‌شود.
              </AppText>
              <CountInput
                theme={theme}
                label="موجودی شمرده‌شده (واحد)"
                value={correctionTarget}
                onChangeText={setCorrectionTarget}
                editable={editable && !anyBusy}
                testID="inventory-correction-target"
              />
              <ReasonInput
                theme={theme}
                value={correctionReason}
                onChangeText={setCorrectionReason}
                editable={editable && !anyBusy}
              />
              <Button
                title="ثبت اصلاح موجودی"
                variant="outline"
                onPress={() => void runCorrection()}
                loading={busy === "correction"}
                disabled={!editable || anyBusy}
                fullWidth
              />
            </View>
          </Card>

          <Card variant="default" padding="md">
            <View style={{ gap: theme.spacing.sm }}>
              <AppText variant="headingSm">هشدار موجودی کم</AppText>
              <CountInput
                theme={theme}
                label="هشدار وقتی موجودی به این تعداد رسید"
                value={
                  settingsThreshold ?? toPersianDigits(inventory.refillThreshold)
                }
                onChangeText={setSettingsThreshold}
                editable={editable && !anyBusy}
                testID="inventory-settings-threshold"
              />
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <AppText variant="bodyMd">یادآوری تأمین مجدد دارو</AppText>
                <Switch
                  accessibilityLabel="یادآوری تأمین مجدد دارو"
                  value={settingsEnabled ?? inventory.refillReminderEnabled}
                  onValueChange={setSettingsEnabled}
                  disabled={!editable || anyBusy}
                />
              </View>
              <Button
                title="ذخیرهٔ تنظیمات موجودی"
                variant="outline"
                onPress={() => void runSettings()}
                loading={busy === "settings"}
                disabled={!editable || anyBusy}
                fullWidth
              />
            </View>
          </Card>

          <Card variant="default" padding="md">
            <View style={{ gap: theme.spacing.sm }}>
              <AppText variant="headingSm">تغییرات اخیر موجودی</AppText>
              {eventsNewestFirst.length === 0 ? (
                <AppText variant="bodySm" color="secondary">
                  هنوز تغییری در موجودی ثبت نشده است.
                </AppText>
              ) : (
                eventsNewestFirst.map((event) => {
                  const day = formatJalaliDayFa(event.occurredAt);
                  const time = new Date(event.occurredAt).toLocaleTimeString(
                    "fa-IR",
                    { hour: "2-digit", minute: "2-digit" },
                  );
                  const deltaText =
                    event.deltaCount > 0
                      ? `+${toPersianDigits(event.deltaCount)}`
                      : toPersianDigits(event.deltaCount);
                  return (
                    <View
                      key={event.clientEventId}
                      style={{
                        gap: theme.spacing.xxs,
                        paddingVertical: theme.spacing.xs,
                        borderBottomWidth: 1,
                        borderBottomColor: theme.colors.border.primary,
                      }}
                    >
                      <AppText variant="bodyMd">
                        {EVENT_LABELS[event.type]} — {deltaText} واحد
                      </AppText>
                      <AppText variant="bodySm" color="secondary">
                        موجودی پس از تغییر: {formatPersianNumber(event.afterCount)}
                        {day ? ` — ${day}، ${time}` : ""}
                      </AppText>
                      {event.reason ? (
                        <AppText variant="bodySm" color="secondary">
                          دلیل: {event.reason}
                        </AppText>
                      ) : null}
                      {event.syncStatus === "pending" ? (
                        <AppText variant="captionMd" color="secondary">
                          در انتظار همگام‌سازی
                        </AppText>
                      ) : null}
                    </View>
                  );
                })
              )}
            </View>
          </Card>
        </>
      )}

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
