import React, { useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { Dialog } from "@/src/components/ui/Dialog";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";

const DAYS = Array.from({ length: 365 }, (_, i) => i + 1);
type Props = { visible: boolean; onDays?: number; offDays?: number; onClose: () => void; onConfirm: (onDays: number, offDays: number) => void };
export function MedicationCycleDialog({ visible, onDays, offDays, onClose, onConfirm }: Props) {
  return <Dialog visible={visible} title="تنظیم چرخهٔ مصرف" onClose={onClose}>
    {visible ? <CycleSession onDays={onDays} offDays={offDays} onClose={onClose} onConfirm={onConfirm} /> : null}
  </Dialog>;
}
function CycleSession({ onDays, offDays, onClose, onConfirm }: Omit<Props, "visible">) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const valid = (v?: number) => v != null && Number.isInteger(v) && v >= 1 && v <= 365 ? v : null;
  const [on, setOn] = useState<number | null>(() => valid(onDays));
  const [off, setOff] = useState<number | null>(() => valid(offDays));
  return <View style={styles.body}>
    <View style={styles.wheels}>
      <MedicationValueWheel title="روزهای مصرف" values={DAYS} value={on} onChange={setOn} unit="روز" />
      <MedicationValueWheel title="روزهای استراحت" values={DAYS} value={off} onChange={setOff} unit="روز" />
    </View>
    {on === null || off === null ? <AppText variant="bodySm" color="secondary" align="center">برای تغییر مقدار قبلی، یک عدد بین ۱ تا ۳۶۵ انتخاب کنید.</AppText> : null}
    <View style={styles.footer}>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="لغو"><AppText color="error" weight="semibold">لغو</AppText></Pressable>
      <Pressable onPress={() => { if (on !== null && off !== null) onConfirm(on, off); }} accessibilityRole="button" accessibilityLabel="تأیید چرخه" accessibilityState={{ disabled: on === null || off === null }}><AppText weight="semibold" style={{ color: on === null || off === null ? theme.colors.text.disabled : theme.colors.action.primary }}>تأیید</AppText></Pressable>
    </View>
  </View>;
}
export function MedicationValueWheel({ title, values, value, onChange, unit, standalone = false }: { title: string; values: number[]; value: number | null; onChange: (value: number) => void; unit: string; standalone?: boolean }) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const list = useRef<FlatList<number>>(null);
  const interacted = useRef(false);
  const height = theme.accessibility.touchTarget;
  const choose = (index: number) => { const i = Math.max(0, Math.min(values.length - 1, index)); onChange(values[i]); list.current?.scrollToOffset({ offset: i * height, animated: (theme.motion.normal as number) !== 0 }); };
  return <View style={[styles.wheelColumn, standalone && styles.singleWheel]}>
    <AppText variant="bodySm" weight="semibold" align="center">{title}</AppText>
    <View style={[styles.wheelFrame, { height: height * 3 }]}>
      <View pointerEvents="none" style={[styles.highlight, { top: height, height }]} />
      <FlatList ref={list} data={values} keyExtractor={item => String(item)} initialScrollIndex={Math.max(0, values.indexOf(value ?? values[0]))} getItemLayout={(_, index) => ({ length: height, offset: height * index, index })} showsVerticalScrollIndicator={false} snapToInterval={height} decelerationRate="fast" contentContainerStyle={{ paddingVertical: height }}
        onScrollBeginDrag={() => { interacted.current = true; }} onScroll={event => { if (value === null && !interacted.current) return; const next = values[Math.max(0, Math.min(values.length - 1, Math.round(event.nativeEvent.contentOffset.y / height)))]; if (next !== value) onChange(next); }} scrollEventThrottle={16}
        accessibilityRole="adjustable" accessibilityLabel={title} accessibilityValue={{ min: values[0], max: values[values.length - 1], now: value ?? undefined, text: value === null ? "انتخاب نشده" : `${toPersianDigits(value)} ${unit}` }} accessibilityActions={[{ name: "increment", label: "افزایش" }, { name: "decrement", label: "کاهش" }]} onAccessibilityAction={event => { const index = values.indexOf(value ?? values[0]); if (event.nativeEvent.actionName === "increment") choose(index + 1); if (event.nativeEvent.actionName === "decrement") choose(index - 1); }}
        renderItem={({ item, index }) => <Pressable onPress={() => choose(index)} style={[styles.wheelItem, { height }]} accessibilityLabel={`${title}: ${toPersianDigits(item)} ${unit}`}><AppText variant={item === value ? "headingLg" : "bodyMd"} color={item === value ? "primary" : "tertiary"} align="center">{toPersianDigits(item)}</AppText></Pressable>} />
    </View>
  </View>;
}
function makeStyles(theme: ReturnType<typeof useAppTheme>) { return StyleSheet.create({
  body: { paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.md, gap: theme.spacing.md },
  wheels: { flexDirection: "row-reverse", gap: theme.spacing.md }, wheelColumn: { flex: 1, gap: theme.spacing.sm },
  singleWheel: { flex: 0 },
  wheelFrame: { overflow: "hidden", borderRadius: theme.radius.lg, backgroundColor: theme.colors.background.secondary },
  highlight: { position: "absolute", left: 0, right: 0, backgroundColor: theme.colors.action.primarySoft, borderRadius: theme.radius.md },
  wheelItem: { alignItems: "center", justifyContent: "center" }, footer: { flexDirection: "row", justifyContent: "flex-end", gap: theme.spacing.xl, padding: theme.spacing.md },
}); }
