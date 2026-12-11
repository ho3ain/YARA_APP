/**
 * CareTaskCreateScreen (spec §5 page 6) — Comprehensive care task creation wizard
 * supporting 5 clinical treatment categories (medication, measurement, activity,
 * symptom, appointment), companion assignment, due scheduling, and patient confirmation.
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
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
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
import { useConnections } from "../hooks/useConnections";
import { connectionErrorToMessage } from "../utils/connectionErrors";
import {
  CARE_TASK_CATEGORIES,
  type CareTaskCategory,
} from "../components/CareTaskAddSheet";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.TaskCreate">;
type Route = RouteProp<CareNetworkStackParamList, "CareNetwork.TaskCreate">;

const PRIORITIES: { id: CareTaskPriority; label: string }[] = [
  { id: "low", label: "کم" },
  { id: "normal", label: "معمولی" },
  { id: "high", label: "مهم" },
  { id: "urgent", label: "فوری" },
];

const CATEGORY_PLACEHOLDERS: Record<CareTaskCategory, { title: string; desc: string }> = {
  medication: {
    title: "مثلاً مصرف قرص متفورمین ۵۰۰ بعد از ناهار",
    desc: "دستور مصرف یا نکات دارویی مرتبط با این وظیفه",
  },
  measurement: {
    title: "مثلاً ثبت فشار خون ناشتا و ضربان قلب",
    desc: "یادداشت درباره زمان و شرایط سنجش شاخص",
  },
  activity: {
    title: "مثلاً ۳۰ دقیقه پیاده‌روی ملایم در پارک",
    desc: "نکات مربوط به مدت زمان یا شدت تمرین",
  },
  symptom: {
    title: "مثلاً بررسی شدت درد و ثبت علائم گوارشی",
    desc: "توضیح درباره مواردی که باید پایش شود",
  },
  appointment: {
    title: "مثلاً ویزیت متخصص قلب و عروق / نوبت آزمایشگاه",
    desc: "آدرس مطب، مدارک لازم یا شماره نوبت",
  },
};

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

  const initialCategory: CareTaskCategory =
    ((route.params as any)?.taskType as CareTaskCategory) || "medication";

  const [category, setCategory] = useState<CareTaskCategory>(initialCategory);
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
  const [assignedToUserId, setAssignedToUserId] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const create = useCreateCareTask();
  const connections = useConnections({ type: "caregiver", status: "active" });
  const isOffline = useIsOffline();
  const myUserId = useAccountStore((s) => s.accountInfo?.userId);

  const timeLabel = `${toPersianDigits(String(dueTime.hour).padStart(2, "0"))}:${toPersianDigits(String(dueTime.minute).padStart(2, "0"))}`;
  const priorityLabel = PRIORITIES.find((p) => p.id === priority)?.label ?? "معمولی";
  const placeholder = CATEGORY_PLACEHOLDERS[category] ?? CATEGORY_PLACEHOLDERS.medication;

  const activeCompanions = (connections.data?.items ?? []).filter(
    (c) => c.status === "active",
  );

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
      task_type: category,
      title: title.trim(),
      description: description.trim() || undefined,
      priority,
      due_at: buildDueAt(),
      patient_confirmation_required: needsConfirm,
      assigned_to_user_id: assignedToUserId,
    };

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

        {/* Category Selector Strip */}
        <AppText variant="labelMd" weight="bold" align="right">
          دسته‌بندی وظیفه
        </AppText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryStrip}
        >
          {CARE_TASK_CATEGORIES.map((cat) => {
            const isSelected = category === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setCategory(cat.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                style={[
                  styles.categoryChip,
                  isSelected && styles.categoryChipSelected,
                ]}
              >
                <AppIcon
                  name={cat.icon}
                  size={16}
                  color={isSelected ? theme.colors.text.inverse : theme.colors.action.primaryDark}
                />
                <AppText
                  variant="bodySm"
                  weight={isSelected ? "bold" : "medium"}
                  style={{ color: isSelected ? theme.colors.text.inverse : theme.colors.text.primary }}
                >
                  {cat.title}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>

        <Spacer size={8} />

        <Input
          label="عنوان وظیفه"
          value={title}
          onChangeText={setTitle}
          placeholder={placeholder.title}
          labelStyle={styles.rightLabel}
        />
        <Input
          label="توضیح و راهنما (اختیاری)"
          value={description}
          onChangeText={setDescription}
          placeholder={placeholder.desc}
          multiline
          labelStyle={styles.rightLabel}
        />

        {/* Companion Assignment Picker */}
        {activeCompanions.length > 0 ? (
          <View style={styles.assignSection}>
            <AppText variant="bodyMd" weight="semibold" align="right">
              مسئول انجام وظیفه
            </AppText>
            <View style={styles.assignOptions}>
              <Pressable
                onPress={() => setAssignedToUserId(undefined)}
                style={[
                  styles.assignChip,
                  !assignedToUserId && styles.assignChipSelected,
                ]}
              >
                <AppText
                  variant="bodySm"
                  weight={!assignedToUserId ? "bold" : "regular"}
                  style={{ color: !assignedToUserId ? theme.colors.text.inverse : theme.colors.text.primary }}
                >
                  خودم (بیمار)
                </AppText>
              </Pressable>
              {activeCompanions.map((c) => {
                const name = c.counterparty_display_name?.trim() || "همراه";
                const isSelected = assignedToUserId === c.acceptor_account_id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setAssignedToUserId(c.acceptor_account_id)}
                    style={[
                      styles.assignChip,
                      isSelected && styles.assignChipSelected,
                    ]}
                  >
                    <AppText
                      variant="bodySm"
                      weight={isSelected ? "bold" : "regular"}
                      style={{ color: isSelected ? theme.colors.text.inverse : theme.colors.text.primary }}
                    >
                      {name}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Due date — wizard-style switch */}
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

        {/* Priority — value opens selection popup */}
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

        {/* Patient confirmation — Checkbox */}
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
    content: { padding: theme.spacing[16], gap: theme.spacing[14] },
    footer: {
      padding: theme.spacing[16],
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
    },
    rightLabel: { textAlign: "right" },
    categoryStrip: {
      direction: "rtl",
      flexDirection: "row",
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    categoryChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing[14],
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    categoryChipSelected: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    assignSection: {
      gap: theme.spacing.xs,
    },
    assignOptions: {
      direction: "rtl",
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },
    assignChip: {
      paddingHorizontal: theme.spacing[14],
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    assignChipSelected: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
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
