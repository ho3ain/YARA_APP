import React, { useMemo, useState, useLayoutEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { AnimatedSwitchCard } from "@/src/components/motion/AnimatedSwitchCard";
import { AppText } from "@/src/components/ui/AppText";
import { Routes } from "@/src/navigation";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";
import { ReminderScreenLayout } from "../../forms/ui/layout/ReminderScreenLayout";
import { MedicationDetailRow } from "../../components/medication/MedicationDetailRow";
import { Dialog } from "@/src/components/ui/Dialog";
import { MedicationCycleDialog, MedicationValueWheel } from "../../components/medication/MedicationCycleDialog";
import { INTERVAL_LIMITS, MULTIPLE_TIMES_MAX, MULTIPLE_TIMES_MIN, PERSIAN_WEEK, validateStep3 } from "../../engine/medicationWizardValidation";
import { useMedicationWizardStore } from "../../state/medicationWizardStore";
import type { WizardAdvancedKind, WizardIntervalUnit } from "../../types/medicationWizard.types";

type NavigationProp = NativeStackNavigationProp<TreatmentStackParamList, typeof Routes.Reminder.Advanced>;
type Field = "interval" | "multiple";
const INTERVAL_DEFAULTS: Record<WizardIntervalUnit, number> = { hour: 6, day: 3, month: 1 };

export function MedicationWizardAdvancedScreen() {
  const navigation = useNavigation<NavigationProp>();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { draft, setAdvancedKind, clearAdvancedKind, setInterval, setMultipleTimes, setSpecificDays, setCyclic, goToStep } = useMedicationWizardStore();

  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({ tabBarStyle: { display: "none" } });
    return () => {
      parent?.setOptions?.({ tabBarStyle: undefined });
    };
  }, [navigation]);
  const [cycleOpen, setCycleOpen] = useState(false);
  const [field, setField] = useState<Field | null>(null);
  const cfg = draft.interval;
  const intervalUnit = cfg?.unit ?? null;
  const select = (kind: WizardAdvancedKind, enabled: boolean) => {
    if (!enabled) { if (draft.advancedKind === kind) clearAdvancedKind(); return; }
    if (kind === "multipleTimes" && !draft.multipleTimes) setMultipleTimes({ timesCount: MULTIPLE_TIMES_MIN });
    else if (kind === "specificDays" && !draft.specificDays) setSpecificDays({ days: ["6", "1", "3"] });
    else if (kind === "cyclic" && !draft.cyclic) setCyclic({ onDays: 21, offDays: 7 });
    else setAdvancedKind(kind);
  };
  const toggleDay = (day: string) => {
    const days = draft.specificDays?.days ?? [];
    setSpecificDays({ days: days.includes(day) ? days.filter(value => value !== day) : [...days, day], timesCount: draft.specificDays?.timesCount });
  };
  const hasErrors = Object.keys(validateStep3(draft)).length > 0;
  const labels: Record<WizardIntervalUnit, string> = { hour: "هر چند ساعت", day: "هر چند روز", month: "هر چند ماه" };
  const limits = intervalUnit ? INTERVAL_LIMITS[intervalUnit] : INTERVAL_LIMITS.hour;
  const title = field === "interval" ? "فاصله زمانی" : "تعداد دفعات روزانه";
  const value = field === "interval" ? cfg?.value ?? limits.min : draft.multipleTimes?.timesCount ?? MULTIPLE_TIMES_MIN;
  const choices = field === "multiple" ? Array.from({ length: MULTIPLE_TIMES_MAX - MULTIPLE_TIMES_MIN + 1 }, (_, i) => i + MULTIPLE_TIMES_MIN) : intervalUnit === "hour" ? [0.5, ...Array.from({ length: 12 }, (_, i) => i + 1)] : Array.from({ length: intervalUnit === "month" ? 12 : 365 }, (_, i) => i + 1);
  const confirm = (number: number) => {
    if (field === "interval" && intervalUnit) setInterval({ unit: intervalUnit, value: number });
    else if (field === "multiple") setMultipleTimes({ timesCount: number });
    setField(null);
  };
  const card = (kind: WizardAdvancedKind, label: string, subtitle: string, body: React.ReactNode) => <AnimatedSwitchCard key={kind} title={label} subtitle={subtitle} selected={draft.advancedKind === kind} onChange={value => select(kind, value)}>{body}</AnimatedSwitchCard>;
  return <ReminderScreenLayout wizardStep={3} title="برنامه پیشرفته" onBack={() => navigation.goBack()} onSubmit={() => { if (!hasErrors) { goToStep(4); navigation.navigate(Routes.Reminder.MedicationDetails); } }} submitLabel="ادامه" submitDisabled={hasErrors}>
    <View style={styles.heading}>
      {draft.medication?.medicationName ? <AppText variant="captionMd" weight="medium" style={styles.medicationName}>{draft.medication.medicationName}</AppText> : null}
      <AppText variant="headingMd" weight="bold" style={styles.title}>کدام‌یک از این گزینه‌ها با برنامهٔ مصرف داروی شما هماهنگ است؟</AppText>
    </View>
    <View style={styles.list}>
      {card("interval", "فاصله زمانی", "مثلاً یک روز در میان، هر ۸ ساعت یا هر سه ماه یک‌بار", <>
        <View style={styles.unitRow}>
          {(["hour", "day", "month"] as const).map(unit => <Pressable key={unit} accessibilityRole="radio" accessibilityLabel={labels[unit]} accessibilityState={{ checked: intervalUnit === unit }} onPress={() => { const prior = draft.intervalValues?.[unit] ?? (cfg?.unit === unit ? cfg.value : INTERVAL_DEFAULTS[unit]); setInterval({ unit, value: prior }); }} style={[styles.unitChip, intervalUnit === unit && styles.unitChipActive]}><AppText variant="bodySm" weight="medium" style={intervalUnit === unit ? styles.unitTextActive : styles.unitText}>{labels[unit]}</AppText></Pressable>)}
        </View>
        {intervalUnit ? <MedicationDetailRow label="فاصله تکرار" value={`هر ${toPersianDigits(cfg!.value)} ${limits.unitLabel}`} onPress={() => setField("interval")} /> : null}
        {intervalUnit === "hour" && cfg?.value === 0.5 ? <AppText variant="bodySm" color="secondary" align="right">به‌دلیل محدودیت تعداد اعلان‌های دستگاه، دریافت همهٔ یادآورها در فاصله‌های طولانی بدون باز کردن برنامه تضمین نمی‌شود.</AppText> : null}
      </>)}
      {card("multipleTimes", "چندین بار در روز", "مصرف دارو چند مرتبه در هر روز", <MedicationDetailRow label="تعداد دفعات" value={`${toPersianDigits(draft.multipleTimes?.timesCount ?? MULTIPLE_TIMES_MIN)} بار در روز`} onPress={() => setField("multiple")} />)}
      {card("specificDays", "روزهای مشخص هفته", "مصرف دارو در روزهای انتخابی هفته", <>
        <View style={styles.weekRow}>{PERSIAN_WEEK.map(({ iso, label }) => { const selected = (draft.specificDays?.days ?? []).includes(iso); return <View key={iso} style={styles.weekCell}><Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: selected }} onPress={() => toggleDay(iso)} style={[styles.weekBox, selected && styles.weekBoxSelected]}><AppText variant="captionSm" style={selected ? styles.unitTextActive : styles.unitText}>{label}</AppText></Pressable></View>; })}</View>
      </>)}
      {card("cyclic", "چرخه‌ای", "چند روز مصرف و سپس چند روز استراحت، به‌صورت تکراری", <>
        <MedicationDetailRow label="چرخهٔ مصرف" value={draft.cyclic?.onDays != null && draft.cyclic?.offDays != null ? `${toPersianDigits(draft.cyclic.onDays)} روز مصرف، ${toPersianDigits(draft.cyclic.offDays)} روز استراحت` : "تنظیم چرخه"} onPress={() => setCycleOpen(true)} />
      </>)}
    </View>
    <AdvancedWheelDialog visible={field !== null} title={title} value={value} choices={choices} unit={field === "interval" ? limits.unitLabel : "بار"} onClose={() => setField(null)} onConfirm={confirm} />
    <MedicationCycleDialog visible={cycleOpen} onDays={draft.cyclic?.onDays} offDays={draft.cyclic?.offDays} onClose={() => setCycleOpen(false)} onConfirm={(onDays, offDays) => { setCyclic({ ...(draft.cyclic ?? {}), onDays, offDays }); setCycleOpen(false); }} />
  </ReminderScreenLayout>;
}
function AdvancedWheelDialog({ visible, title, value, choices, unit, onClose, onConfirm }: { visible: boolean; title: string; value: number; choices: number[]; unit: string; onClose: () => void; onConfirm: (value: number) => void }) {
  return <Dialog visible={visible} title={title} onClose={onClose}>{visible ? <AdvancedWheelSession title={title} value={value} choices={choices} unit={unit} onClose={onClose} onConfirm={onConfirm} /> : null}</Dialog>;
}
function AdvancedWheelSession({ title, value, choices, unit, onClose, onConfirm }: { title: string; value: number; choices: number[]; unit: string; onClose: () => void; onConfirm: (value: number) => void }) {
  const theme = useAppTheme();
  const [selected, setSelected] = useState<number | null>(() => choices.includes(value) ? value : null);
  return <View style={{ paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.md, gap: theme.spacing.md }}>
    <MedicationValueWheel standalone title={title} values={choices} value={selected} onChange={setSelected} unit={unit} />
    {selected === null ? <AppText variant="bodySm" color="secondary" align="center">برای تغییر مقدار قبلی، یک مقدار جدید انتخاب کنید.</AppText> : null}
    <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: theme.spacing.xl, padding: theme.spacing.md }}>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="لغو"><AppText color="error" weight="semibold">لغو</AppText></Pressable>
      <Pressable onPress={() => { if (selected !== null) onConfirm(selected); }} accessibilityRole="button" accessibilityLabel={`تأیید ${title}`} accessibilityState={{ disabled: selected === null }}><AppText weight="semibold" style={{ color: selected === null ? theme.colors.text.disabled : theme.colors.action.primary }}>تأیید</AppText></Pressable>
    </View>
  </View>;
}
function createStyles(theme: AppTheme) { return StyleSheet.create({
  heading: { marginTop: theme.spacing.lg, marginBottom: theme.spacing.lg, gap: theme.spacing.xs },
  medicationName: { color: theme.colors.text.tertiary, textAlign: "right" }, title: { textAlign: "right" },
  list: { gap: theme.spacing.md }, unitRow: { flexDirection: "row-reverse", gap: theme.spacing.xs },
  unitChip: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: theme.accessibility.touchTarget, padding: theme.spacing.xs, borderWidth: theme.borders.thin, borderColor: theme.colors.border.primary, borderRadius: theme.radius.md, backgroundColor: theme.colors.background.surface },
  unitChipActive: { borderColor: theme.colors.action.primary, backgroundColor: theme.colors.action.primary },
  unitText: { color: theme.colors.text.primary, textAlign: "center" }, unitTextActive: { color: theme.colors.text.inverse, textAlign: "center" },
  weekRow: { flexDirection: "row-reverse", flexWrap: "wrap" }, weekCell: { width: "25%", padding: theme.spacing.xxs }, weekBox: { width: "100%", minHeight: theme.accessibility.touchTarget, borderRadius: theme.radius.sm, borderWidth: theme.borders.thin, borderColor: theme.colors.border.primary, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.background.surface }, weekBoxSelected: { backgroundColor: theme.colors.action.primary, borderColor: theme.colors.action.primary },
}); }
