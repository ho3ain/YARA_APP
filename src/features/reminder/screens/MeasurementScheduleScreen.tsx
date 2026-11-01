import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Dialog } from "@/src/components/ui/Dialog";
import { localTodayKey } from "@/src/shared/calendar/localDate";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";
import { MedicationValueWheel } from "../components/medication/MedicationCycleDialog";
import { MedicationWizardProgress } from "../components/medication/MedicationWizardProgress";
import { TimeListEditor } from "../forms/shared/TimeListEditor";
import { ReminderScreenLayout } from "../forms/ui/layout/ReminderScreenLayout";
import { timeStringToTimeOfDay } from "../forms/utils/draftPatternMapping";
import { WEEKDAYS } from "../forms/utils/weekday.helpers";
import { useReminderDraftStore } from "../state/reminderDraftStore";

const WEEKDAY_NAMES = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه", "شنبه"];

/** A single measurement schedule step; only exposes schedules the API can persist. */
export function MeasurementScheduleScreen({ onBack, onContinue }: { onBack: () => void; onContinue: () => void }) {
  const theme = useAppTheme(); const styles = useMemo(() => createStyles(theme), [theme]);
  const { draft, setPattern, setSchedule, setStartDate } = useReminderDraftStore();
  const [mode, setMode] = useState<"interval" | "weekdays">("interval");
  const [unit, setUnit] = useState<"day" | "week">("day");
  const [dayCount, setDayCount] = useState(1);
  const [weekCount, setWeekCount] = useState(1);
  const [days, setDays] = useState<number[]>([6, 1, 3]);
  const [times, setTimes] = useState<string[]>(["08:00"]);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [wheelValue, setWheelValue] = useState(1);
  const count = unit === "day" ? dayCount : weekCount;
  const intervalDays = unit === "day" ? count : count * 7;
  const intervalIsMultiDay = mode === "interval" && intervalDays > 1;
  const parsed = times.map(timeStringToTimeOfDay);
  const valid = times.length > 0 && (!intervalIsMultiDay || times.length === 1) && (mode !== "weekdays" || days.length > 0) && parsed.every(Boolean) && new Set(times).size === times.length;
  const submit = () => {
    if (!valid) return;
    setPattern(mode === "weekdays" ? "weekly" : intervalIsMultiDay ? "everyXDays" : "daily");
    setSchedule({ times: parsed.filter((t): t is NonNullable<typeof t> => t !== null), ...(mode === "weekdays" ? { daysOfWeek: days } : intervalIsMultiDay ? { everyXDays: intervalDays } : {}) });
    setStartDate(draft.startDate ?? localTodayKey());
    onContinue();
  };
  const selectUnit = (next: "day" | "week") => setUnit(next);
  return <ReminderScreenLayout title="الگوی تکرار" onBack={onBack}>
    <MedicationWizardProgress step={2} total={3} label="پیشرفت ثبت یادآور" />
    <View style={styles.heading}><AppText variant="captionMd" color="tertiary" align="right">{draft.measurementDetails?.displayName}</AppText><AppText variant="headingMd" weight="bold" align="right">چه زمانی یادآوری شود؟</AppText></View>
    <View style={styles.card}>
      <AppText variant="labelLg" weight="bold" align="right">تکرار یادآوری</AppText>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="نوع تکرار">
        {([{ id: "interval", title: "با فاصلهٔ زمانی" }, { id: "weekdays", title: "روزهای هفته" }] as const).map(option => <Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={option.title} accessibilityState={{ checked: mode === option.id }} onPress={() => setMode(option.id)} style={[styles.chip, mode === option.id && styles.chipSelected]}><AppText variant="bodySm" weight="medium" style={mode === option.id ? styles.selectedText : undefined}>{option.title}</AppText></Pressable>)}
      </View>
      {mode === "interval" ? <>
        <AppText variant="bodySm" color="secondary" align="right">فاصلهٔ بین یادآوری‌ها</AppText>
        <View style={styles.row}>
          <Pressable accessibilityRole="button" accessibilityLabel="انتخاب فاصله تکرار" onPress={() => { setWheelValue(count); setWheelOpen(true); }} style={styles.value}><AppText variant="headingSm" weight="bold">{toPersianDigits(count)}</AppText></Pressable>
          {([{ id: "day", title: "روز" }, { id: "week", title: "هفته" }] as const).map(option => <Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={option.title} accessibilityState={{ checked: unit === option.id }} onPress={() => selectUnit(option.id)} style={[styles.chip, unit === option.id && styles.chipSelected]}><AppText variant="bodySm" weight="medium" style={unit === option.id ? styles.selectedText : undefined}>{option.title}</AppText></Pressable>)}
        </View>
        <AppText variant="captionMd" color="secondary" align="right">{intervalDays === 1 ? "هر روز در ساعت‌های انتخابی" : `هر ${toPersianDigits(intervalDays)} روز، از تاریخ شروع برنامه`}</AppText>
      </> : <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="روزهای یادآوری">{WEEKDAYS.map(day => <Pressable key={day.id} accessibilityRole="checkbox" accessibilityLabel={`روز ${WEEKDAY_NAMES[day.id]}`} accessibilityState={{ checked: days.includes(day.id) }} onPress={() => setDays(previous => previous.includes(day.id) ? previous.filter(id => id !== day.id) : [...previous, day.id])} style={[styles.dayChip, days.includes(day.id) && styles.chipSelected]}><AppText variant="bodySm" weight="medium" style={days.includes(day.id) ? styles.selectedText : undefined}>{day.label}</AppText></Pressable>)}</View>}
    </View>
    <View style={styles.card}><TimeListEditor times={times} onChange={setTimes} maxTimes={intervalIsMultiDay ? 1 : 6} label="ساعت‌های یادآوری" itemLabel="ساعت یادآوری" />{intervalIsMultiDay ? <AppText variant="captionMd" color="secondary" align="right">برای فاصلهٔ بیشتر از یک روز، فقط یک ساعت قابل ثبت است.</AppText> : null}{!valid ? <AppText variant="captionMd" color="error" align="right">روز و ساعت معتبر و غیرتکراری انتخاب کنید؛ برای فاصلهٔ چندروزه تنها یک ساعت مجاز است.</AppText> : null}</View>
    <Button title="ادامه" onPress={submit} disabled={!valid} fullWidth />
    <Dialog visible={wheelOpen} title="فاصلهٔ تکرار" onClose={() => setWheelOpen(false)}>{wheelOpen ? <View style={styles.wheel}><MedicationValueWheel standalone title="فاصلهٔ تکرار" values={Array.from({ length: unit === "day" ? 365 : 52 }, (_, i) => i + 1)} value={wheelValue} onChange={setWheelValue} unit={unit === "day" ? "روز" : "هفته"} /><Button title="تأیید" onPress={() => { if (unit === "day") setDayCount(wheelValue); else setWeekCount(wheelValue); setWheelOpen(false); }} fullWidth /></View> : null}</Dialog>
  </ReminderScreenLayout>;
}
function createStyles(theme: AppTheme) { return StyleSheet.create({
  heading: { marginTop: theme.spacing.lg, gap: theme.spacing.xs },
  card: { gap: theme.spacing.md, padding: theme.spacing.lg, borderWidth: theme.borders.thin, borderColor: theme.colors.border.secondary, borderRadius: theme.radius.xl, backgroundColor: theme.colors.background.surface },
  row: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.xs },
  chip: { flex: 1, minHeight: theme.accessibility.touchTarget, justifyContent: "center", alignItems: "center", borderRadius: theme.radius.md, borderWidth: theme.borders.thin, borderColor: theme.colors.border.primary, backgroundColor: theme.colors.background.primary, paddingHorizontal: theme.spacing.sm },
  chipSelected: { borderColor: theme.colors.action.primary, backgroundColor: theme.colors.action.primarySoft }, selectedText: { color: theme.colors.action.primary },
  value: { flex: 1, minHeight: theme.accessibility.touchTarget, justifyContent: "center", alignItems: "center", borderRadius: theme.radius.md, borderWidth: theme.borders.thin, borderColor: theme.colors.border.primary, backgroundColor: theme.colors.background.primary },
  dayChip: { flex: 1, minHeight: theme.accessibility.touchTarget, alignItems: "center", justifyContent: "center", borderRadius: theme.radius.md, borderWidth: theme.borders.thin, borderColor: theme.colors.border.primary }, wheel: { paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.md, gap: theme.spacing.md },
}); }
