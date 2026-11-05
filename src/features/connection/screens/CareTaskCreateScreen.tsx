/**
 * CareTaskCreateScreen (spec §5 page 6) — title, optional note, an optional
 * due date/time and a priority, all in plain language with the app's shared
 * controls: Input text boxes (labels right), a wizard-style switch for the
 * due date (defaults to tomorrow at 08:00, picked via the app's calendar
 * and clock dialogs), a selection Dialog for priority, and the app's
 * Checkbox for "patient must confirm". The create action is pinned to the
 * page footer. A task is not a medication reminder; nothing here can mark
 * a dose as taken.
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { AppText } from "@/src/components/ui/AppText";
import { Checkbox } from "@/src/components/ui/Checkbox";
import { Dialog } from "@/src/components/ui/Dialog";
import { Spacer } from "@/src/components/ui/Spacer";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { AnimatedSwitch } from "@/src/components/motion/AnimatedSwitch";
import { CalendarPickerModal } from "@/src/features/reminder/components/calendar/CalendarPickerModal";
import { ReminderTimePickerModal } from "@/src/features/reminder/components/time-picker/ReminderTimePickerModal";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { useIsOffline } from "@/src/lib/net/useIsOffline";
import { v4 as uuidv4 } from "uuid";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";
import { useAccountStore } from "@/src/app/state/accountStore";
import type { CareTaskPriority } from "@/src/lib/api/endpoints/careTasks";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import {
  getJalaliMonthLabel,
  toGregorian,
  toJalaali,
} from "@/src/shared/calendar/jalaliDate";
import type { CalendarDateValue } from "@/src/shared/calendar/calendar.types";
import { toPersianDigits } from "@/src/utils/digits";
import { useCreateCareTask } from "../hooks/useCareTasks";
import { connectionErrorToMessage } from "../utils/connectionErrors";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.TaskCreate">;
type Route = RouteProp<CareNetworkStackParamList, "CareNetwork.TaskCreate">;

const PRIORITIES: { id: CareTaskPriority; label: string }[] = [
  { id: "low", label: "کم" },
  { id: "normal", label: "معمولی" },
  { id: "high", label: "مهم" },
  { id: "urgent", label: "فوری" },
];

function tomorrowJalali(): CalendarDateValue {
  const t = new Date();
  t.setDate(t.getDate() + 1);
  const j = toJalaali(t.getFullYear(), t.getMonth() + 1, t.getDate());
  return { year: j.jy, month: j.jm, day: j.jd, calendarType: "jalali" };
}

function jalaliLabelOf(value: CalendarDateValue): string {
  return `${toPersianDigits(String(value.day))} ${getJalaliMonthLabel(value.month)} ${toPersianDigits(String(value.year))}`;
}

export function CareTaskCreateScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [hasDue, setHasDue] = useState(false);
  const [dueDate, setDueDate] = useState<CalendarDateValue>(() => tomorrowJalali());
  const [dueTime, setDueTime] = useState({ hour: 8, minute: 0 });
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [priority, setPriority] = useState<CareTaskPriority>("normal");
  const [priorityOpen, setPriorityOpen] = useState(false);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = useCreateCareTask();
  const isOffline = useIsOffline();
  const myUserId = useAccountStore((s) => s.accountInfo?.userId);

  const timeLabel = `${toPersianDigits(String(dueTime.hour).padStart(2, "0"))}:${toPersianDigits(String(dueTime.minute).padStart(2, "0"))}`;
  const priorityLabel = PRIORITIES.find((p) => p.id === priority)?.label ?? "معمولی";

  const buildDueAt = (): string | undefined => {
    if (!hasDue) return undefined;
    const g = toGregorian(dueDate.year, dueDate.month, dueDate.day);
    const d = new Date(g.gy, g.gm - 1, g.gd, dueTime.hour, dueTime.minute, 0, 0);
    return d.toISOString();
  };

  const submit = async () => {
    setError(null);
    if (title.trim().length < 2) {
      setError("عنوان وظیفه را بنویسید.");
      return;
    }
    const body = {
      patient_id: route.params.patientId,
      title: title.trim(),
      description: description.trim() || undefined,
      priority,
      due_at: buildDueAt(),
      patient_confirmation_required: needsConfirm,
    };
    // Offline: queue durably (server idempotency makes replay safe) and
    // tell the user it will sync — never pretend it already saved.
    if (isOffline) {
      useOfflineQueue.getState().addOperation({
        ownerUserId: myUserId,
        action: "CREATE_CARE_TASK",
        payload: { body },
        idempotencyKey: uuidv4(),
      });
      setError("آفلاین هستید؛ وظیفه در صف همگام‌سازی ذخیره شد و با اتصال اینترنت ساخته می‌شود.");
      return;
    }
    try {
      await create.mutateAsync(body);
      navigation.goBack();
    } catch (err) {
      setError(connectionErrorToMessage(err, "ساخت وظیفه انجام نشد."));
    }
  };

  return (
    <Screen
      contentPadding={0}
      footer={
        <View style={styles.footer}>
          <Button
            title="ساخت وظیفه"
            size="lg"
            fullWidth
            loading={create.isPending}
            onPress={() => void submit()}
          />
        </View>
      }
    >
      <MedicationSelectionHeader title="وظیفهٔ جدید" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {error ? <ErrorBanner message={error} /> : null}

        <Input
          label="عنوان وظیفه"
          value={title}
          onChangeText={setTitle}
          placeholder="مثلاً تهیهٔ داروی ماهانه"
          labelStyle={styles.rightLabel}
        />
        <Input
          label="توضیح (اختیاری)"
          value={description}
          onChangeText={setDescription}
          multiline
          labelStyle={styles.rightLabel}
        />

        {/* Due date — wizard-style switch; on = tomorrow 08:00 by default */}
        <View style={styles.switchRow}>
          <AppText variant="bodyMd" weight="semibold" align="right" style={styles.rowLabel}>
            موعد انجام
          </AppText>
          <AnimatedSwitch
            label="موعد انجام"
            value={hasDue}
            onValueChange={setHasDue}
            accessibilityHint="تعیین موعد برای این وظیفه"
          />
        </View>
        {hasDue ? (
          <>
            <Pressable
              style={styles.valueRow}
              onPress={() => setDatePickerOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`تاریخ انجام: ${jalaliLabelOf(dueDate)}`}
            >
              <AppText variant="bodyMd" color="secondary">تاریخ انجام</AppText>
              <View style={styles.valueEnd}>
                <AppText variant="bodyMd" weight="semibold">{jalaliLabelOf(dueDate)}</AppText>
                <AppIcon name="ChevronLeft" size={18} color={theme.colors.text.tertiary} />
              </View>
            </Pressable>
            <Pressable
              style={styles.valueRow}
              onPress={() => setTimePickerOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`ساعت انجام: ${timeLabel}`}
            >
              <AppText variant="bodyMd" color="secondary">ساعت انجام</AppText>
              <View style={styles.valueEnd}>
                <AppText variant="bodyMd" weight="semibold">{timeLabel}</AppText>
                <AppIcon name="ChevronLeft" size={18} color={theme.colors.text.tertiary} />
              </View>
            </Pressable>
          </>
        ) : null}

        {/* Priority — value opens the app's selection popup */}
        <Pressable
          style={styles.valueRow}
          onPress={() => setPriorityOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`اولویت: ${priorityLabel}`}
        >
          <AppText variant="bodyMd" weight="semibold">اولویت</AppText>
          <View style={styles.valueEnd}>
            <AppText variant="bodyMd" color="secondary">{priorityLabel}</AppText>
            <AppIcon name="ChevronLeft" size={18} color={theme.colors.text.tertiary} />
          </View>
        </Pressable>

        {/* Patient confirmation — app's Checkbox on the left */}
        <View style={styles.switchRow}>
          <AppText variant="bodyMd" weight="semibold" align="right" style={styles.rowLabel}>
            پس از انجام، بیمار باید آن را تأیید کند
          </AppText>
          <Checkbox
            checked={needsConfirm}
            onToggle={() => setNeedsConfirm((v) => !v)}
            accessibilityLabel="پس از انجام، بیمار باید آن را تأیید کند"
          />
        </View>
      </ScrollView>

      <CalendarPickerModal
        visible={datePickerOpen}
        value={dueDate}
        onCancel={() => setDatePickerOpen(false)}
        onConfirm={(date) => {
          setDueDate(date);
          setDatePickerOpen(false);
        }}
      />
      <ReminderTimePickerModal
        visible={timePickerOpen}
        value={dueTime}
        onCancel={() => setTimePickerOpen(false)}
        onConfirm={(value) => {
          setDueTime({ hour: value.hour, minute: value.minute });
          setTimePickerOpen(false);
        }}
      />

      <Dialog visible={priorityOpen} onClose={() => setPriorityOpen(false)} title="انتخاب اولویت">
        <View style={styles.dialogContent}>
          {PRIORITIES.map((p) => {
            const selected = p.id === priority;
            return (
              <Pressable
                key={p.id}
                style={[styles.priorityRow, selected && styles.priorityRowSelected]}
                onPress={() => {
                  setPriority(p.id);
                  setPriorityOpen(false);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={p.label}
              >
                <AppText variant="bodyMd" weight={selected ? "bold" : "regular"}>
                  {p.label}
                </AppText>
                {selected ? (
                  <AppIcon name="Check" size={18} color={theme.colors.action.primaryDark} />
                ) : null}
              </Pressable>
            );
          })}
          <Spacer size={12} />
          <Button title="انصراف" variant="secondary" onPress={() => setPriorityOpen(false)} />
        </View>
      </Dialog>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: { padding: theme.spacing[16], gap: theme.spacing[16] },
    footer: {
      padding: theme.spacing[16],
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
    },
    rightLabel: { textAlign: "right" },
    switchRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      minHeight: theme.accessibility.touchTarget,
    },
    rowLabel: { flex: 1 },
    valueRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing[12],
      paddingVertical: theme.spacing[12],
      minHeight: theme.accessibility.touchTarget,
    },
    valueEnd: { flexDirection: "row", alignItems: "center", gap: theme.spacing.xs },
    dialogContent: {
      paddingHorizontal: theme.spacing[16],
      paddingBottom: theme.spacing[16],
      paddingTop: theme.spacing[4],
    },
    priorityRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: theme.spacing[12],
      paddingHorizontal: theme.spacing[12],
      borderRadius: theme.radius.md,
    },
    priorityRowSelected: { backgroundColor: theme.colors.action.primarySoft },
  });
}
