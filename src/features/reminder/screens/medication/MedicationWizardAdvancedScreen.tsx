import React, { useMemo, useState } from "react";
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
import { MedicationQuantityDialog } from "../../components/medication/MedicationQuantityDialog";
import { CYCLIC_PHASE_MAX_DAYS, INTERVAL_LIMITS, MULTIPLE_TIMES_MAX, MULTIPLE_TIMES_MIN, PERSIAN_WEEK, validateStep3 } from "../../engine/medicationWizardValidation";
import { useMedicationWizardStore } from "../../state/medicationWizardStore";
import type { WizardAdvancedKind, WizardIntervalUnit } from "../../types/medicationWizard.types";

type NavigationProp = NativeStackNavigationProp<TreatmentStackParamList, typeof Routes.Reminder.Advanced>;
type Field = "interval" | "multiple" | "specificTimes" | "onDays" | "offDays" | "cyclicTimes";

export function MedicationWizardAdvancedScreen() {
  const navigation = useNavigation<NavigationProp>();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { draft, setAdvancedKind, clearAdvancedKind, setInterval, setMultipleTimes, setSpecificDays, setCyclic, goToStep } = useMedicationWizardStore();
  const [intervalUnit, setIntervalUnit] = useState<WizardIntervalUnit | null>(draft.interval?.unit ?? null);
  const [pendingUnit, setPendingUnit] = useState(false);
  const [field, setField] = useState<Field | null>(null);
  const cfg = draft.interval;
  const currentUnit = intervalUnit && cfg?.unit === intervalUnit && !pendingUnit ? cfg : null;
  const select = (kind: WizardAdvancedKind, enabled: boolean) => {
    if (!enabled) { if (draft.advancedKind === kind) clearAdvancedKind(); return; }
    if (kind === "multipleTimes" && !draft.multipleTimes) setMultipleTimes({ timesCount: MULTIPLE_TIMES_MIN });
    else setAdvancedKind(kind);
  };
  const toggleDay = (day: string) => {
    const days = draft.specificDays?.days ?? [];
    setSpecificDays({ days: days.includes(day) ? days.filter(value => value !== day) : [...days, day], timesCount: draft.specificDays?.timesCount });
  };
  const hasErrors = Object.keys(validateStep3(draft)).length > 0 || (draft.advancedKind === "interval" && pendingUnit);
  const labels: Record<WizardIntervalUnit, string> = { hour: "هر چند ساعت", day: "هر چند روز", month: "هر چند ماه" };
  const limits = intervalUnit ? INTERVAL_LIMITS[intervalUnit] : INTERVAL_LIMITS.hour;
  const title = field === "interval" ? "فاصله زمانی" : field === "multiple" ? "تعداد دفعات روزانه" : field === "specificTimes" ? "تعداد دفعات در روز انتخاب‌شده" : field === "onDays" ? "روزهای مصرف" : field === "offDays" ? "روزهای استراحت" : "تعداد دفعات در روز مصرف";
  const value = field === "interval" ? currentUnit?.value ?? limits.min : field === "multiple" ? draft.multipleTimes?.timesCount ?? MULTIPLE_TIMES_MIN : field === "specificTimes" ? draft.specificDays?.timesCount ?? 1 : field === "onDays" ? draft.cyclic?.onDays ?? 1 : field === "offDays" ? draft.cyclic?.offDays ?? 1 : draft.cyclic?.timesCount ?? 1;
  const min = field === "multiple" ? MULTIPLE_TIMES_MIN : 1;
  const max = field === "interval" ? limits.max : field === "onDays" || field === "offDays" ? CYCLIC_PHASE_MAX_DAYS : MULTIPLE_TIMES_MAX;
  const confirm = (number: number) => {
    if (field === "interval" && intervalUnit) { setInterval({ unit: intervalUnit, value: number }); setPendingUnit(false); }
    else if (field === "multiple") setMultipleTimes({ timesCount: number });
    else if (field === "specificTimes") setSpecificDays({ days: draft.specificDays?.days ?? [], timesCount: number });
    else if (field === "onDays") setCyclic({ ...(draft.cyclic ?? {}), onDays: number });
    else if (field === "offDays") setCyclic({ ...(draft.cyclic ?? {}), offDays: number });
    else if (field === "cyclicTimes") setCyclic({ ...(draft.cyclic ?? {}), timesCount: number });
    setField(null);
  };
  const card = (kind: WizardAdvancedKind, label: string, subtitle: string, body: React.ReactNode) => <AnimatedSwitchCard key={kind} title={label} subtitle={subtitle} selected={draft.advancedKind === kind} onChange={value => select(kind, value)}>{body}</AnimatedSwitchCard>;
  return <ReminderScreenLayout title="برنامه پیشرفته" onBack={() => navigation.goBack()} onSubmit={() => { if (!hasErrors) { goToStep(4); navigation.navigate(Routes.Reminder.MedicationDetails); } }} submitLabel="ادامه" submitDisabled={hasErrors}>
    <View style={styles.heading}>
      {draft.medication?.medicationName ? <AppText variant="captionMd" weight="medium" style={styles.medicationName}>{draft.medication.medicationName}</AppText> : null}
      <AppText variant="headingMd" weight="bold" style={styles.title}>کدام‌یک از این گزینه‌ها با برنامهٔ مصرف داروی شما هماهنگ است؟</AppText>
    </View>
    <View style={styles.list}>
      {card("interval", "فاصله زمانی", "مثلاً یک روز در میان، هر ۸ ساعت یا هر سه ماه یک‌بار", <>
        <View style={styles.unitRow}>
          {(["hour", "day", "month"] as const).map(unit => <Pressable key={unit} accessibilityRole="radio" accessibilityLabel={labels[unit]} accessibilityState={{ checked: intervalUnit === unit }} onPress={() => { setIntervalUnit(unit); setPendingUnit(cfg?.unit !== unit || !cfg); }} style={[styles.unitChip, intervalUnit === unit && styles.unitChipActive]}><AppText variant="bodySm" weight="medium" style={intervalUnit === unit ? styles.unitTextActive : styles.unitText}>{labels[unit]}</AppText></Pressable>)}
        </View>
        {intervalUnit ? <MedicationDetailRow label="فاصله تکرار" value={currentUnit ? `هر ${toPersianDigits(currentUnit.value)} ${limits.unitLabel}` : "انتخاب مقدار"} onPress={() => setField("interval")} /> : null}
      </>)}
      {card("multipleTimes", "چندین بار در روز", "مصرف دارو چند مرتبه در هر روز", <MedicationDetailRow label="تعداد دفعات" value={`${toPersianDigits(draft.multipleTimes?.timesCount ?? MULTIPLE_TIMES_MIN)} بار در روز`} onPress={() => setField("multiple")} />)}
      {card("specificDays", "روزهای مشخص هفته", "مصرف دارو در روزهای انتخابی هفته", <>
        <View style={styles.weekRow}>{PERSIAN_WEEK.map(({ iso, label }) => { const selected = (draft.specificDays?.days ?? []).includes(iso); return <Pressable key={iso} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: selected }} onPress={() => toggleDay(iso)} style={[styles.weekBox, selected && styles.weekBoxSelected]}><AppText variant="captionSm" style={selected ? styles.unitTextActive : styles.unitText}>{label.slice(0, 3)}</AppText></Pressable>; })}</View>
        <MedicationDetailRow label="تعداد دفعات" value={`${toPersianDigits(draft.specificDays?.timesCount ?? 1)} بار در روز انتخاب‌شده`} onPress={() => setField("specificTimes")} />
      </>)}
      {card("cyclic", "چرخه‌ای", "چند روز مصرف و سپس چند روز استراحت، به‌صورت تکراری", <>
        <MedicationDetailRow label="روزهای روشن" value={draft.cyclic?.onDays != null ? `${toPersianDigits(draft.cyclic.onDays)} روز` : "انتخاب مقدار"} onPress={() => setField("onDays")} />
        <MedicationDetailRow label="روزهای خاموش" value={draft.cyclic?.offDays != null ? `${toPersianDigits(draft.cyclic.offDays)} روز` : "انتخاب مقدار"} onPress={() => setField("offDays")} />
        <MedicationDetailRow label="تعداد دفعات" value={`${toPersianDigits(draft.cyclic?.timesCount ?? 1)} بار در روز مصرف`} onPress={() => setField("cyclicTimes")} />
        {draft.cyclic?.onDays != null && draft.cyclic?.offDays != null ? <AppText variant="bodySm" color="secondary" align="right">{`طول چرخه: ${toPersianDigits(draft.cyclic.onDays + draft.cyclic.offDays)} روز`}</AppText> : null}
      </>)}
    </View>
    <MedicationQuantityDialog visible={field !== null} title={title} value={value} minimum={min} maximum={max} unit={field === "interval" ? limits.unitLabel : field === "onDays" || field === "offDays" ? "روز" : "بار"} allowInput onClose={() => setField(null)} onConfirm={confirm} />
  </ReminderScreenLayout>;
}
function createStyles(theme: AppTheme) { return StyleSheet.create({
  heading: { marginTop: theme.spacing.lg, marginBottom: theme.spacing.lg, gap: theme.spacing.xs },
  medicationName: { color: theme.colors.text.tertiary, textAlign: "right" }, title: { textAlign: "right" },
  list: { gap: theme.spacing.md }, unitRow: { flexDirection: "row-reverse", gap: theme.spacing.xs },
  unitChip: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: theme.accessibility.touchTarget, padding: theme.spacing.xs, borderWidth: theme.borders.thin, borderColor: theme.colors.border.primary, borderRadius: theme.radius.md, backgroundColor: theme.colors.background.surface },
  unitChipActive: { borderColor: theme.colors.action.primary, backgroundColor: theme.colors.action.primary },
  unitText: { color: theme.colors.text.primary, textAlign: "center" }, unitTextActive: { color: theme.colors.text.inverse, textAlign: "center" },
  weekRow: { flexDirection: "row-reverse", gap: theme.spacing.xs }, weekBox: { flex: 1, minHeight: theme.accessibility.touchTarget, borderRadius: theme.radius.sm, borderWidth: theme.borders.thin, borderColor: theme.colors.border.primary, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.background.surface }, weekBoxSelected: { backgroundColor: theme.colors.action.primary, borderColor: theme.colors.action.primary },
}); }
