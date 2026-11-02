import { useNavigation, useRoute } from "@react-navigation/native";
import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from "@react-navigation/native-stack";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { Screen } from "@/src/components/layout/Screen";
import { AnimatedSwitch } from "@/src/components/motion/AnimatedSwitch";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { MedicationDetailRow } from "@/src/features/reminder/components/medication/MedicationDetailRow";
import { MedicationQuantityDialog } from "@/src/features/reminder/components/medication/MedicationQuantityDialog";
import { initialRefillThreshold } from "@/src/features/reminder/engine/inventoryDefaults";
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
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/utils/digits";
import {
  afterLocalManagementSave,
  ManagementLoading,
  ManagementNotFound,
  useManagedMedicationRecord,
} from "./medicationManagementShared";

type RouteProp = NativeStackScreenProps<
  TreatmentStackParamList,
  typeof Routes.Treatment.MedicationInventoryManagement
>["route"];
type Field = "current" | "package" | "threshold";

export function MedicationInventoryManagementScreen() {
  const theme = useAppTheme();
  const route = useRoute<RouteProp>();
  const navigation =
    useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();
  const { record, hydrated } = useManagedMedicationRecord(route.params.localId);
  const apply = useLocalMedicationReminderStore((s) => s.applyManagementUpdate);
  const [field, setField] = useState<Field | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const eventId = useRef<string | null>(null);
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
  const inventory = getLocalMedicationManagement(record).inventory;
  const editable =
    record.activeState === "active" && record.syncState !== "conflict";
  const unit = record.draft.medication?.unitLabel?.trim() || "واحد";
  const display = (value: number) => `${toPersianDigits(value)} ${unit}`;
  const title =
    field === "current"
      ? "موجودی فعلی"
      : field === "package"
        ? "افزودن بستهٔ جدید"
        : "یادآوری در";
  const value =
    field === "current"
      ? (inventory?.remainingCount ?? 0)
      : field === "threshold"
        ? (inventory?.refillThreshold ?? 7)
        : 1;

  const confirm = async (count: number) => {
    if (!field || busyRef.current) return;
    if (field === "threshold" && !inventory) {
      setError("ابتدا موجودی فعلی را ثبت کنید.");
      setField(null);
      return;
    }
    if (
      field === "current" &&
      inventory &&
      count === inventory.remainingCount
    ) {
      setField(null);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setMessage(null);
    eventId.current ??= newLocalUuid();
    try {
      const currentField = field;
      const id = eventId.current;
      const updated = await apply(record.localId, (current) => {
        const latest = getLocalMedicationManagement(current).inventory;
        if (currentField === "current") {
          return latest
            ? applyLocalInventoryCorrection(current, {
                targetRemainingCount: count,
                clientEventId: id,
              })
            : setupLocalInventory(current, {
                initialCount: count,
                refillThreshold: initialRefillThreshold(count),
                refillReminderEnabled: true,
                clientEventId: id,
              });
        }
        if (currentField === "package") {
          // If tracking has not been configured, start with a zero baseline and
          // then record the package as an actual ledger event, not a guess.
          const base = latest
            ? current
            : setupLocalInventory(current, {
                initialCount: 0,
                refillThreshold: initialRefillThreshold(count),
                refillReminderEnabled: true,
                clientEventId: id,
              });
          return applyLocalPackageAdded(base, {
            quantityAdded: count,
            clientEventId: id,
          });
        }
        if (!latest) throw new Error("inventory_not_configured");
        return applyLocalInventorySettings(current, {
          refillThreshold: count,
          refillReminderEnabled: latest.refillReminderEnabled,
        });
      });
      if (!updated) throw new Error("record_missing");
      eventId.current = null;
      setField(null);
      setMessage("تغییر روی این دستگاه ذخیره شد.");
      void afterLocalManagementSave(record.localId, { notifications: false });
    } catch {
      setError("ذخیره انجام نشد؛ لطفاً دوباره تلاش کنید.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const toggleReminder = async (enabled: boolean) => {
    if (busyRef.current || !editable || !inventory) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await apply(record.localId, (current) => {
        const latest = getLocalMedicationManagement(current).inventory;
        if (!latest) throw new Error("inventory_not_configured");
        return applyLocalInventorySettings(current, {
          refillThreshold: latest.refillThreshold,
          refillReminderEnabled: enabled,
        });
      });
      if (!updated) throw new Error("record_missing");
      setMessage("تنظیمات روی این دستگاه ذخیره شد.");
      void afterLocalManagementSave(record.localId, { notifications: false });
    } catch {
      setError("ذخیرهٔ تنظیمات انجام نشد؛ دوباره تلاش کنید.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <MedicationSelectionHeader
        title="مخزن"
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.lg,
          paddingBottom: theme.spacing[32],
        }}
      >
        <MedicationDetailRow
          label="موجودی فعلی"
          value={inventory ? display(inventory.remainingCount) : "ثبت نشده"}
          disabled={!editable || busy}
          onPress={() => setField("current")}
        />
        <View
          style={{
            height: StyleSheet.hairlineWidth,
            backgroundColor: theme.colors.border.secondary,
          }}
        />
        <MedicationDetailRow
          label="افزودن بستهٔ جدید"
          value="افزودن"
          disabled={!editable || busy}
          onPress={() => setField("package")}
        />
        <View
          style={{
            height: StyleSheet.hairlineWidth,
            backgroundColor: theme.colors.border.secondary,
          }}
        />
        <MedicationDetailRow
          label="یادآوری در"
          value={display(inventory?.refillThreshold ?? 7)}
          disabled={!editable || busy}
          onPress={() => {
            if (inventory) setField("threshold");
            else setError("ابتدا موجودی فعلی را ثبت کنید.");
          }}
        />
        {inventory &&
        inventory.refillReminderEnabled &&
        inventory.remainingCount <= inventory.refillThreshold ? (
          <AppText variant="bodySm" color="error" align="right">
            موجودی به حد یادآوری رسیده است.
          </AppText>
        ) : null}
        {inventory ? (
          <View style={{ marginTop: theme.spacing.lg }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="تنظیمات و سوابق مخزن"
              accessibilityState={{ expanded: showDetails }}
              onPress={() => setShowDetails((open) => !open)}
              style={{
                minHeight: theme.accessibility.touchTarget,
                flexDirection: "row-reverse",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <AppText variant="bodySm" color="secondary">
                تنظیمات و سوابق مخزن
              </AppText>
              <AppIcon
                name={showDetails ? "ChevronUp" : "ChevronDown"}
                size={theme.icons.sm}
                color={theme.colors.text.secondary}
              />
            </Pressable>
            {showDetails ? (
              <View
                style={{
                  gap: theme.spacing.sm,
                  paddingBottom: theme.spacing.md,
                }}
              >
                <View
                  style={{
                    minHeight: theme.accessibility.touchTarget,
                    flexDirection: "row-reverse",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <AppText variant="bodyMd">یادآوری کمبود موجودی</AppText>
                  <AnimatedSwitch
                    label="یادآوری کمبود موجودی"
                    value={inventory.refillReminderEnabled}
                    disabled={!editable || busy}
                    onValueChange={(enabled) => void toggleReminder(enabled)}
                  />
                </View>
                <AppText variant="labelLg" align="right">
                  سابقهٔ موجودی
                </AppText>
                {inventory.events.length === 0 ? (
                  <AppText variant="bodySm" color="secondary" align="right">
                    رویدادی ثبت نشده است.
                  </AppText>
                ) : (
                  [...inventory.events].reverse().map((event) => {
                    const labels = {
                      initial_setup: "موجودی اولیه",
                      package_added: "افزودن بسته",
                      manual_adjustment: "اصلاح موجودی",
                      consumption: "مصرف",
                    } as const;
                    return (
                      <View
                        key={event.clientEventId}
                        style={{ gap: theme.spacing.xxs }}
                      >
                        <AppText variant="bodySm" align="right">
                          {labels[event.type]}:{" "}
                          {event.deltaCount > 0 ? "+" : ""}
                          {toPersianDigits(event.deltaCount)} {unit}
                        </AppText>
                        <AppText
                          variant="captionMd"
                          color="secondary"
                          align="right"
                        >
                          {formatJalaliDayFa(event.occurredAt) ?? ""}
                          {event.reason ? ` — ${event.reason}` : ""}
                        </AppText>
                      </View>
                    );
                  })
                )}
              </View>
            ) : null}
          </View>
        ) : null}
        <AppText
          variant="bodySm"
          color="secondary"
          align="right"
          style={{ marginTop: theme.spacing.lg }}
        >
          وضعیت همگام‌سازی: {localSyncStateLabel(record)}
        </AppText>
        {!editable ? (
          <AppText variant="bodySm" color="secondary" align="right">
            در وضعیت فعلی موجودی فقط برای مشاهده است.
          </AppText>
        ) : null}
        {message ? (
          <AppText variant="bodySm" color="secondary" align="right">
            {message}
          </AppText>
        ) : null}
        {error ? (
          <AppText variant="bodySm" color="error" align="right">
            {error}
          </AppText>
        ) : null}
      </ScrollView>
      <MedicationQuantityDialog
        visible={field !== null}
        title={title}
        value={value}
        minimum={field === "package" ? 1 : 0}
        maximum={100000}
        unit={unit}
        allowInput
        onClose={() => {
          if (!busy) {
            setField(null);
            eventId.current = null;
          }
        }}
        onConfirm={(count) => void confirm(count)}
      />
    </Screen>
  );
}
