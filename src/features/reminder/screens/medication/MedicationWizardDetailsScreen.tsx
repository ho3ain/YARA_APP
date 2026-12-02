import { MedicationWizardProgress } from "@/src/features/reminder/components/medication/MedicationWizardProgress";
import { AnimatedSwitch } from "@/src/components/motion/AnimatedSwitch";
import { Collapse } from "@/src/components/motion/Collapse";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Routes } from "@/src/navigation";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { calendarDateToIsoDate, formatJalaliDisplayDate, isoDateToCalendarDate } from "@/src/shared/calendar/jalaliDate";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useEffect, useMemo, useState, useLayoutEffect } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { MedicationDetailRow as ActionRow } from "../../components/medication/MedicationDetailRow";
import { MedicationQuantityDialog } from "../../components/medication/MedicationQuantityDialog";
import { CalendarPickerModal } from "../../components/calendar";
import { ReminderTimePickerModal } from "../../components/time-picker/ReminderTimePickerModal";
import { requiredTimeCount, validateStep4, weekendOverrideSupported } from "../../engine/medicationWizardValidation";
import { timeValueToString } from "../../forms/utils/timeAdapter";
import { useMedicationWizardStore } from "../../state/medicationWizardStore";

type NavigationProp = NativeStackNavigationProp<TreatmentStackParamList, typeof Routes.Reminder.MedicationDetails>;
const WEEKDAY_OPTIONS = [
  { iso: "6", label: "شنبه" }, { iso: "7", label: "یکشنبه" }, { iso: "1", label: "دوشنبه" },
  { iso: "2", label: "سه‌شنبه" }, { iso: "3", label: "چهارشنبه" }, { iso: "4", label: "پنجشنبه" }, { iso: "5", label: "جمعه" },
];
function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function MedicationWizardDetailsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { draft, editingLocalReminderId, setStartDate, setEndDate, setTimes, setWeekendOverride, setWeekendTimes, goToStep, setMedication } = useMedicationWizardStore();

  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({ tabBarStyle: { display: "none" } });
    return () => {
      parent?.setOptions?.({ tabBarStyle: undefined });
    };
  }, [navigation]);
  const [dateField, setDateField] = useState<"start" | "end" | null>(null);
  const [timeField, setTimeField] = useState<{ kind: "regular" | "weekend"; index: number } | null>(null);
  const [doseOpen, setDoseOpen] = useState(false);
  const required = requiredTimeCount(draft);
  const weekendSupported = weekendOverrideSupported(draft);
  const weekend = draft.weekendOverride;
  const weekendCount = weekend?.timesCount ?? 0;
  const dose = draft.medication?.doseQuantity;
  const unit = draft.medication?.unitLabel?.trim() || "واحد";

  // Only new, once-daily drafts get the explicitly requested 08:00 default.
  // Never fill multi-dose slots or overwrite an existing/edited schedule.
  useEffect(() => {
    if (!draft.startDate) setStartDate(todayLocal());
    if (draft.medication && (draft.medication.doseQuantity == null || !draft.medication.unitLabel?.trim())) {
      setMedication({ ...draft.medication, doseQuantity: draft.medication.doseQuantity ?? 1, unitLabel: draft.medication.unitLabel?.trim() || "واحد" });
    }
    if (!editingLocalReminderId && draft.frequencyMode === "onceDaily" && draft.times.length === 0) setTimes(["08:00"]);
    // Initialization is deliberately once per screen entry; later edits are user-owned.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const errors = validateStep4(draft);
  const setTimeAt = (index: number, value: string) => {
    const next = Array.from({ length: required }, (_, i) => draft.times[i] ?? "");
    if (index >= 0 && index < required) next[index] = value;
    setTimes(next);
  };
  const toggleWeekend = (enabled: boolean) => setWeekendOverride({
    enabled, days: weekend?.days ?? [], timesCount: weekend?.timesCount ?? (enabled ? (required > 0 ? required : 1) : undefined),
  });
  const toggleWeekendDay = (iso: string) => {
    if (!weekend) return;
    setWeekendOverride({ ...weekend, days: weekend.days.includes(iso) ? weekend.days.filter((d) => d !== iso) : [...weekend.days, iso] });
  };
  const stepWeekendCount = (delta: number) => {
    if (weekend) setWeekendOverride({ ...weekend, timesCount: Math.min(10, Math.max(1, (weekend.timesCount ?? 1) + delta)) });
  };
  const setWeekendTimeAt = (index: number, value: string) => {
    const next = Array.from({ length: weekendCount }, (_, i) => draft.weekendTimes?.[i] ?? "");
    if (index >= 0 && index < weekendCount) next[index] = value;
    setWeekendTimes(next);
  };
  const openDose = () => {
    setDoseOpen(true);
  };
  const confirmDose = (next: number) => {
    if (draft.medication) setMedication({ ...draft.medication, doseQuantity: next });
    setDoseOpen(false);
  };
  const showTimeError = Boolean(errors.times) && draft.times.length === required && draft.times.every(Boolean);
  const visibleErrors = Object.entries(errors).filter(([key]) => key !== "dose" && (key !== "times" || showTimeError));
  const dateValue = dateField === "start" ? draft.startDate : draft.endDate;
  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <MedicationSelectionHeader title="جزئیات برنامه" onBack={() => navigation.goBack()} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.titleSection}>
          {draft.medication?.medicationName ? <AppText variant="captionMd" weight="medium" style={styles.medicationName}>{draft.medication.medicationName}</AppText> : null}
          <AppText variant="headingMd" weight="bold" style={styles.question}>چه زمانی می‌خواهید به شما یادآوری شود؟</AppText>
        </View>
        <View style={styles.group}>
          <ActionRow label="تاریخ شروع" value={draft.startDate ? toPersianDigits(formatJalaliDisplayDate(isoDateToCalendarDate(draft.startDate))) : "انتخاب تاریخ"} onPress={() => setDateField("start")} />
          <View style={styles.separator} />
          <View style={styles.row}>
            <AppText variant="bodyMd" weight="medium" style={styles.rowLabel}>تاریخ پایان دارد</AppText>
            <AnimatedSwitch label="تاریخ پایان دارد" value={Boolean(draft.endDate)}
              onValueChange={(enabled) => setEndDate(enabled ? draft.startDate ?? todayLocal() : null)} />
          </View>
          <Collapse expanded={Boolean(draft.endDate)}><View style={styles.separator} /><ActionRow label="تاریخ پایان" value={toPersianDigits(formatJalaliDisplayDate(isoDateToCalendarDate(draft.endDate ?? draft.startDate ?? todayLocal())))} onPress={() => setDateField("end")} /></Collapse>
        </View>
        {required > 0 ? <View style={styles.group}>
          {Array.from({ length: required }).map((_, i) => {
            const label = required === 1 ? "ساعت هر روز" : `دوز ${toPersianDigits(i + 1)}`;
            return <React.Fragment key={i}>{i > 0 ? <View style={styles.separator} /> : null}
              <ActionRow label={label} value={draft.times[i] ? toPersianDigits(draft.times[i]) : "انتخاب ساعت"} onPress={() => setTimeField({ kind: "regular", index: i })} />
            </React.Fragment>;
          })}
        </View> : <AppText variant="bodySm" color="secondary" align="right">این برنامه «در صورت نیاز» است — ساعتی تعیین نمی‌شود.</AppText>}
        <View style={styles.group}>
          <ActionRow label="مقدار هر دوز" value={`${toPersianDigits(dose ?? 1)} ${unit}`} onPress={openDose} />
        </View>
        {errors.dose && dose != null ? <AppText variant="bodySm" color="error" align="right">{errors.dose}</AppText> : null}
        {weekendSupported ? <View style={styles.group}>
          <View style={styles.row}>
            <AppText variant="bodyMd" weight="medium" style={styles.rowLabel}>ساعت متفاوت در روزهای آخرهفته</AppText>
            <AnimatedSwitch label="ساعت متفاوت در روزهای آخرهفته" value={Boolean(weekend?.enabled)} onValueChange={toggleWeekend} />
          </View>
          <Collapse expanded={Boolean(weekend?.enabled)}>{weekend ? <View style={styles.weekendDetails}>
            <AppText variant="labelLg" align="right">روزهای آخرهفته</AppText>
            <View style={styles.chipRow}>{WEEKDAY_OPTIONS.map((option) => {
              const selected = weekend.days.includes(option.iso);
              return <Pressable key={option.iso} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={option.label}
                onPress={() => toggleWeekendDay(option.iso)} style={[styles.chip, selected && styles.chipSelected]}>
                <AppText variant="bodySm" color={selected ? "inverse" : "primary"}>{option.label}</AppText>
              </Pressable>;
            })}</View>
            <View style={styles.row}>
              <AppText variant="bodyMd" style={styles.rowLabel}>تعداد دوز در هر روز آخرهفته</AppText>
              <View style={styles.counter}>
                <Pressable style={styles.counterButton} accessibilityRole="button" accessibilityLabel="کم کردن تعداد دوز آخرهفته" onPress={() => stepWeekendCount(-1)}><AppText>−</AppText></Pressable>
                <AppText variant="headingMd">{toPersianDigits(weekendCount)}</AppText>
                <Pressable style={styles.counterButton} accessibilityRole="button" accessibilityLabel="زیاد کردن تعداد دوز آخرهفته" onPress={() => stepWeekendCount(1)}><AppText>+</AppText></Pressable>
              </View>
            </View>
            {Array.from({ length: weekendCount }).map((_, i) => <ActionRow key={i} label={`دوز ${toPersianDigits(i + 1)} در آخرهفته`} value={draft.weekendTimes?.[i] ? toPersianDigits(draft.weekendTimes[i]) : "انتخاب ساعت"} onPress={() => setTimeField({ kind: "weekend", index: i })} />)}
          </View> : null}</Collapse>
        </View> : weekend?.enabled ? <View style={styles.warning}>
          <AppText variant="bodySm" color="error">ساعت متفاوت آخرهفته برای این الگوی برنامه قابل اعمال نیست.</AppText>
          <Pressable accessibilityRole="button" accessibilityLabel="خاموش کردن ساعت متفاوت آخرهفته" onPress={() => toggleWeekend(false)}><AppText variant="bodyMd" color="primary">خاموش کردن ساعت متفاوت آخرهفته</AppText></Pressable>
        </View> : null}
        {visibleErrors.map(([key, msg]) => <AppText key={key} color="error" variant="bodySm" align="right">{msg}</AppText>)}
      </ScrollView>
      <View style={styles.footer}><Button title="ادامه" onPress={() => { goToStep(5); navigation.navigate(Routes.Reminder.Inventory); }} disabled={Object.keys(errors).length > 0} fullWidth /><MedicationWizardProgress step={4} /></View>
      <CalendarPickerModal visible={dateField !== null} value={dateValue ? isoDateToCalendarDate(dateValue) : undefined} onCancel={() => setDateField(null)} onConfirm={(date) => {
        if (dateField === "start") setStartDate(calendarDateToIsoDate(date));
        else if (dateField === "end") setEndDate(calendarDateToIsoDate(date));
        setDateField(null);
      }} />
      <ReminderTimePickerModal visible={timeField !== null} value={timeField ? (timeField.kind === "regular" ? draft.times[timeField.index] : draft.weekendTimes?.[timeField.index]) : undefined}
        title={timeField?.kind === "weekend" ? `انتخاب ساعت — دوز ${toPersianDigits(timeField.index + 1)} در آخرهفته` : required === 1 ? "انتخاب ساعت" : `انتخاب ساعت — دوز ${toPersianDigits((timeField?.index ?? 0) + 1)}`}
        onCancel={() => setTimeField(null)} onConfirm={(value) => {
          if (timeField?.kind === "regular") setTimeAt(timeField.index, timeValueToString(value));
          else if (timeField?.kind === "weekend") setWeekendTimeAt(timeField.index, timeValueToString(value));
          setTimeField(null);
        }} />
      <MedicationQuantityDialog visible={doseOpen} title="مقدار هر دوز" value={Number.isInteger(dose) && dose! >= 1 && dose! <= 10 ? dose! : 1} minimum={1} maximum={10} unit={unit} decreaseLabel="کم کردن مقدار دوز" increaseLabel="زیاد کردن مقدار دوز" confirmLabel="تأیید مقدار" onClose={() => setDoseOpen(false)} onConfirm={confirmDose} />
    </Screen>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    scroll: { flex: 1 },
    content: { paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.md, paddingBottom: theme.layout.footerClearance, gap: theme.spacing.md },
    titleSection: { marginTop: theme.spacing.lg, marginBottom: theme.spacing.sm, gap: theme.spacing.xs },
    medicationName: { color: theme.colors.text.tertiary, textAlign: "right" },
    question: { color: theme.colors.text.primary, textAlign: "right" },
    group: { overflow: "hidden" },
    row: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.sm, minHeight: theme.spacing[64], paddingHorizontal: theme.spacing.xs },
    rowLabel: { flex: 1, textAlign: "right" },
    separator: { height: StyleSheet.hairlineWidth, backgroundColor: theme.colors.border.secondary, marginHorizontal: theme.spacing.md },
    weekendDetails: { gap: theme.spacing.md, padding: theme.spacing.md },
    chipRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.xs },
    chip: { paddingHorizontal: theme.spacing.sm, minHeight: theme.accessibility.touchTarget, justifyContent: "center", borderRadius: theme.radius.md, borderWidth: theme.borders.thin, borderColor: theme.colors.border.primary, backgroundColor: theme.colors.background.surface },
    chipSelected: { backgroundColor: theme.colors.action.primary },
    counter: { flexDirection: "row", alignItems: "center", gap: theme.spacing.xs },
    counterButton: { width: theme.accessibility.touchTarget, height: theme.accessibility.touchTarget, borderRadius: theme.radius.md, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.background.secondary },
    warning: { gap: theme.spacing.sm, padding: theme.spacing.md },
    footer: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: theme.borders.thin,
      borderTopColor: theme.colors.border.secondary,
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
      paddingBottom: Platform.OS === "ios" ? theme.spacing.md : theme.spacing.sm,
    },
  });
}
