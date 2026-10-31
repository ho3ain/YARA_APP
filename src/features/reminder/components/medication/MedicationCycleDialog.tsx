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
      <Wheel title="روزهای مصرف" value={on} onChange={setOn} />
      <Wheel title="روزهای استراحت" value={off} onChange={setOff} />
    </View>
    {on === null || off === null ? <AppText variant="bodySm" color="secondary" align="center">برای تغییر مقدار قبلی، یک عدد بین ۱ تا ۳۶۵ انتخاب کنید.</AppText> : null}
    <View style={styles.footer}>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="لغو"><AppText color="error" weight="semibold">لغو</AppText></Pressable>
      <Pressable onPress={() => { if (on !== null && off !== null) onConfirm(on, off); }} accessibilityRole="button" accessibilityLabel="تأیید چرخه" accessibilityState={{ disabled: on === null || off === null }}><AppText weight="semibold" style={{ color: on === null || off === null ? theme.colors.text.disabled : theme.colors.action.primary }}>تأیید</AppText></Pressable>
    </View>
  </View>;
}
function Wheel({ title, value, onChange }: { title: string; value: number | null; onChange: (value: number) => void }) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const list = useRef<FlatList<number>>(null);
  const interacted = useRef(false);
  const height = theme.accessibility.touchTarget;
  const choose = (number: number) => { const next = Math.max(1, Math.min(365, number)); onChange(next); list.current?.scrollToOffset({ offset: (next - 1) * height, animated: (theme.motion.normal as number) !== 0 }); };
  return <View style={styles.wheelColumn}>
    <AppText variant="bodySm" weight="semibold" align="center">{title}</AppText>
    <View style={[styles.wheelFrame, { height: height * 3 }]}>
      <View pointerEvents="none" style={[styles.highlight, { top: height, height }]} />
      <FlatList ref={list} data={DAYS} keyExtractor={item => String(item)} initialScrollIndex={(value ?? 1) - 1} getItemLayout={(_, index) => ({ length: height, offset: height * index, index })} showsVerticalScrollIndicator={false} snapToInterval={height} decelerationRate="fast" contentContainerStyle={{ paddingVertical: height }}
        onScrollBeginDrag={() => { interacted.current = true; }} onScroll={event => { if (value === null && !interacted.current) return; const next = Math.max(1, Math.min(365, Math.round(event.nativeEvent.contentOffset.y / height) + 1)); if (next !== value) onChange(next); }} scrollEventThrottle={16}
        accessibilityRole="adjustable" accessibilityLabel={title} accessibilityValue={{ min: 1, max: 365, now: value ?? undefined, text: value === null ? "انتخاب نشده" : `${toPersianDigits(value)} روز` }} accessibilityActions={[{ name: "increment", label: "افزایش" }, { name: "decrement", label: "کاهش" }]} onAccessibilityAction={event => { if (event.nativeEvent.actionName === "increment") choose((value ?? 0) + 1); if (event.nativeEvent.actionName === "decrement") choose((value ?? 2) - 1); }}
        renderItem={({ item }) => <Pressable onPress={() => choose(item)} style={[styles.wheelItem, { height }]} accessibilityLabel={`${title}: ${toPersianDigits(item)} روز`}><AppText variant={item === value ? "headingLg" : "bodyMd"} color={item === value ? "primary" : "tertiary"} align="center">{toPersianDigits(item)}</AppText></Pressable>} />
    </View>
  </View>;
}
function makeStyles(theme: ReturnType<typeof useAppTheme>) { return StyleSheet.create({
  body: { paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.md, gap: theme.spacing.md },
  wheels: { flexDirection: "row-reverse", gap: theme.spacing.md }, wheelColumn: { flex: 1, gap: theme.spacing.sm },
  wheelFrame: { overflow: "hidden", borderRadius: theme.radius.lg, backgroundColor: theme.colors.background.secondary },
  highlight: { position: "absolute", left: 0, right: 0, backgroundColor: theme.colors.action.primarySoft, borderRadius: theme.radius.md },
  wheelItem: { alignItems: "center", justifyContent: "center" }, footer: { flexDirection: "row", justifyContent: "flex-end", gap: theme.spacing.xl, padding: theme.spacing.md },
}); }
