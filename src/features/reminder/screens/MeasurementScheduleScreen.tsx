import React, { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { AnimatedSwitchCard } from "@/src/components/motion/AnimatedSwitchCard";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Dialog } from "@/src/components/ui/Dialog";
import { localTodayKey } from "@/src/shared/calendar/localDate";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";
import { MedicationValueWheel } from "../components/medication/MedicationCycleDialog";
import { MedicationDetailRow } from "../components/medication/MedicationDetailRow";
import { ReminderTimePickerModal } from "../components/time-picker/ReminderTimePickerModal";
import { nextMeasurementEntryTime } from "../engine/measurementEntryTimes";
import { ReminderScreenLayout } from "../forms/ui/layout/ReminderScreenLayout";
import { timeStringToTimeOfDay } from "../forms/utils/draftPatternMapping";
import { timeValueToString } from "../forms/utils/timeAdapter";
import { WEEKDAYS } from "../forms/utils/weekday.helpers";
import { useReminderDraftStore } from "../state/reminderDraftStore";

type Mode = "daily" | "interval" | "weekdays" | "demand";
const WEEKDAY_NAMES = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه", "شنبه"];
const OPTIONS: { id: Mode; title: string; subtitle: string }[] = [
  { id: "daily", title: "هر روز", subtitle: "هر روز در ساعت‌های انتخابی" },
  { id: "interval", title: "هر چند روز یک‌بار", subtitle: "با فاصلهٔ مشخص بین روزها" },
  { id: "weekdays", title: "روزهای مشخص هفته", subtitle: "فقط در روزهای انتخابی" },
  { id: "demand", title: "در صورت نیاز", subtitle: "بدون یادآور زمان‌بندی‌شده" },
];
export function MeasurementScheduleScreen({ onBack, onContinue }: { onBack: () => void; onContinue: () => void }) {
  const theme = useAppTheme(); const styles = useMemo(() => createStyles(theme), [theme]);
  const { draft, setPattern, setSchedule, setStartDate, setMeasurementDetails } = useReminderDraftStore();
  const [mode, setMode] = useState<Mode>("daily");
  const [dayCount, setDayCount] = useState(3);
  const [days, setDays] = useState<number[]>([6, 1, 3]);
  const [times, setTimes] = useState<string[]>(["08:00"]);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [wheelValue, setWheelValue] = useState(3);
  const [timeIndex, setTimeIndex] = useState<number | null>(null);
  const [unitOpen, setUnitOpen] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState("");
  const [clearTarget, setClearTarget] = useState(false);
  const details = draft.measurementDetails;
  // Child mounts before the route-to-draft effect on a new wizard; use the
  // authoritative server default once details arrive, not an invented unit.
  const unit = selectedUnit || details?.unitCode || "";
  const units = details?.allowedUnitCodes?.length ? details.allowedUnitCodes : details?.unitCode ? [details.unitCode] : [];
  const parsed = times.map(timeStringToTimeOfDay);
  const valid = !!unit && (mode === "demand" || (times.length > 0 && times.length <= 24 && (mode !== "weekdays" || days.length > 0) && parsed.every(Boolean) && new Set(times).size === times.length));
  const chooseUnit = (next: string) => {
    if (next === unit) { setUnitOpen(false); return; }
    const apply = () => { setSelectedUnit(next); setClearTarget(true); setUnitOpen(false); };
    if (details?.targetConfig && !clearTarget) Alert.alert("تغییر واحد", "هدف قبلی با واحد دیگری وارد شده است. با تغییر واحد، هدف پاک می‌شود تا مقدار اشتباه ثبت نشود.", [{ text: "انصراف", style: "cancel" }, { text: "تغییر واحد و پاک کردن هدف", onPress: apply }]);
    else apply();
  };
  const submit = () => {
    if (!valid || !details) return;
    setMeasurementDetails({ ...details, unitCode: unit, targetConfig: clearTarget ? undefined : details.targetConfig });
    setPattern(mode === "demand" ? "none" : mode === "weekdays" ? "weekly" : mode === "interval" && dayCount > 1 ? "everyXDays" : "daily");
    setSchedule(mode === "demand" ? {} : { times: parsed.filter((t): t is NonNullable<typeof t> => t !== null), ...(mode === "weekdays" ? { daysOfWeek: days } : mode === "interval" && dayCount > 1 ? { everyXDays: dayCount } : {}) });
    setStartDate(draft.startDate ?? localTodayKey());
    onContinue();
  };
  return <ReminderScreenLayout title="الگوی تکرار" onBack={onBack} onSubmit={submit} submitDisabled={!valid} submitLabel="ادامه" wizardStep={2} wizardTotal={3} wizardLabel="پیشرفت ثبت یادآور">
    <View style={styles.heading}><AppText variant="captionMd" color="tertiary" align="right">{details?.displayName}</AppText><AppText variant="headingMd" weight="bold" align="right">این شاخص را چه زمانی ثبت می‌کنید؟</AppText></View>
    <AppText variant="headingSm" weight="bold" align="right">الگوی تکرار</AppText>
    <View style={styles.list}>{OPTIONS.map(option => <AnimatedSwitchCard key={option.id} title={option.title} subtitle={option.subtitle} selected={mode === option.id} onChange={enabled => { if (enabled) setMode(option.id); }}>
      {option.id === "interval" ? <MedicationDetailRow label="فاصلهٔ تکرار" value={`هر ${toPersianDigits(dayCount)} روز`} onPress={() => { setWheelValue(dayCount); setWheelOpen(true); }} /> : option.id === "weekdays" ? <View style={styles.row}>{WEEKDAYS.map(day => <Pressable key={day.id} accessibilityRole="checkbox" accessibilityLabel={`روز ${WEEKDAY_NAMES[day.id]}`} accessibilityState={{ checked: days.includes(day.id) }} onPress={() => setDays(previous => previous.includes(day.id) ? previous.filter(id => id !== day.id) : [...previous, day.id])} style={[styles.dayChip, days.includes(day.id) && styles.chipSelected]}><AppText variant="bodySm" weight="medium" style={days.includes(day.id) ? styles.selectedText : undefined}>{day.label}</AppText></Pressable>)}</View> : null}
    </AnimatedSwitchCard>)}</View>
    <View style={styles.card}><AppText variant="headingSm" weight="bold" align="right">جزئیات یادآور</AppText>
      {mode !== "demand" ? <><AppText variant="bodySm" color="secondary" align="right">ساعت‌های یادآوری</AppText>
        {times.map((time, index) => <View key={index} style={styles.entry}><View style={styles.entryField}><MedicationDetailRow label={`نوبت ${toPersianDigits(index + 1)}`} value={toPersianDigits(time)} onPress={() => setTimeIndex(index)} /></View>{times.length > 1 ? <Pressable accessibilityRole="button" accessibilityLabel={`حذف نوبت ${toPersianDigits(index + 1)}`} onPress={() => setTimes(previous => previous.filter((_, i) => i !== index))} style={styles.delete}><AppIcon name="Trash2" size={theme.icons.md} color={theme.colors.status.error} /></Pressable> : null}</View>)}
        <Pressable accessibilityRole="button" accessibilityLabel="افزودن ساعت یادآوری" accessibilityState={{ disabled: times.length >= 24 }} disabled={times.length >= 24} onPress={() => setTimes(previous => [...previous, nextMeasurementEntryTime(previous)])} style={styles.add}><AppText variant="bodyMd" weight="bold" style={styles.addText}>افزودن ساعت یادآوری</AppText></Pressable>
        <AppText variant="captionMd" color="secondary" align="right">به‌دلیل محدودیت اعلان دستگاه، دریافت همهٔ یادآورها بدون باز کردن برنامه تضمین نمی‌شود.</AppText>
        {new Set(times).size !== times.length ? <AppText variant="bodySm" color="error" align="right">ساعت‌های تکراری را تغییر دهید.</AppText> : null}
      </> : <AppText variant="bodySm" color="secondary" align="right">برای این برنامه یادآوری زمان‌بندی‌شده ساخته نمی‌شود. مسیر ثبت دستی این برنامه در اپ هنوز در دسترس نیست.</AppText>}
      <MedicationDetailRow label="واحد اندازه‌گیری" value={unit || "—"} disabled={units.length <= 1} onPress={() => setUnitOpen(true)} />
      {clearTarget ? <AppText variant="captionMd" color="secondary" align="right">هدف قبلی به‌دلیل تغییر واحد حذف خواهد شد.</AppText> : null}
    </View>
    <Dialog visible={wheelOpen} title="فاصلهٔ تکرار" onClose={() => setWheelOpen(false)}>{wheelOpen ? <View style={styles.wheel}><MedicationValueWheel standalone title="فاصلهٔ تکرار" values={Array.from({ length: 365 }, (_, i) => i + 1)} value={wheelValue} onChange={setWheelValue} unit="روز" /><Button title="تأیید" onPress={() => { setDayCount(wheelValue); setWheelOpen(false); }} fullWidth /></View> : null}</Dialog>
    <Dialog visible={unitOpen} title="انتخاب واحد" onClose={() => setUnitOpen(false)}><View style={styles.wheel}>{units.map(code => <Pressable key={code} accessibilityRole="radio" accessibilityLabel={code} accessibilityState={{ checked: code === unit }} onPress={() => chooseUnit(code)} style={styles.unitOption}><AppText variant="bodyMd" weight={code === unit ? "bold" : "regular"}>{code}</AppText>{code === unit ? <AppIcon name="Check" size={theme.icons.md} color={theme.colors.action.primary} /> : null}</Pressable>)}</View></Dialog>
    <ReminderTimePickerModal visible={timeIndex !== null} value={timeIndex === null ? undefined : times[timeIndex]} title="ساعت یادآوری" onCancel={() => setTimeIndex(null)} onConfirm={value => { if (timeIndex !== null) setTimes(previous => previous.map((time, i) => i === timeIndex ? timeValueToString(value) : time)); setTimeIndex(null); }} />
  </ReminderScreenLayout>;
}
function createStyles(theme: AppTheme) { return StyleSheet.create({
  heading: { marginTop: theme.spacing.lg, gap: theme.spacing.xs }, list: { gap: theme.spacing.md },
  card: { gap: theme.spacing.md, padding: theme.spacing.lg, borderWidth: theme.borders.thin, borderColor: theme.colors.border.secondary, borderRadius: theme.radius.xl, backgroundColor: theme.colors.background.surface },
  row: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.xs }, dayChip: { flex: 1, minHeight: theme.accessibility.touchTarget, alignItems: "center", justifyContent: "center", borderRadius: theme.radius.md, borderWidth: theme.borders.thin, borderColor: theme.colors.border.primary }, chipSelected: { borderColor: theme.colors.action.primary, backgroundColor: theme.colors.action.primary }, selectedText: { color: theme.colors.text.inverse },
  entry: { flexDirection: "row-reverse", alignItems: "center" }, entryField: { flex: 1 }, delete: { minWidth: theme.accessibility.touchTarget, minHeight: theme.accessibility.touchTarget, alignItems: "center", justifyContent: "center" }, add: { alignSelf: "flex-end", minHeight: theme.accessibility.touchTarget, justifyContent: "center", paddingHorizontal: theme.spacing.sm }, addText: { color: theme.colors.action.primary },
  wheel: { paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.md, gap: theme.spacing.md }, unitOption: { minHeight: theme.accessibility.touchTarget, flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", paddingHorizontal: theme.spacing.md },
}); }
