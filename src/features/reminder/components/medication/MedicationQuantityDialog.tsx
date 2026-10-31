import React, { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Dialog } from "@/src/components/ui/Dialog";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toLatinDigits, toPersianDigits } from "@/src/utils/digits";

type Props = { visible: boolean; title: string; value: number; minimum: number; maximum?: number; unit?: string; allowInput?: boolean; decreaseLabel?: string; increaseLabel?: string; confirmLabel?: string; onClose: () => void; onConfirm: (value: number) => void };
export function MedicationQuantityDialog({ visible, title, value, minimum, maximum = Number.MAX_SAFE_INTEGER, unit, allowInput = false, decreaseLabel, increaseLabel, confirmLabel, onClose, onConfirm }: Props) {
  return <Dialog visible={visible} onClose={onClose} title={title}>
    {visible ? <QuantitySession title={title} value={value} minimum={minimum} maximum={maximum} unit={unit} allowInput={allowInput} decreaseLabel={decreaseLabel} increaseLabel={increaseLabel} confirmLabel={confirmLabel} onClose={onClose} onConfirm={onConfirm} /> : null}
  </Dialog>;
}
function QuantitySession({ title, value, minimum, maximum = Number.MAX_SAFE_INTEGER, unit, allowInput = false, decreaseLabel, increaseLabel, confirmLabel, onClose, onConfirm }: Omit<Props, "visible">) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const [text, setText] = useState(String(value));
  const number = text === "" ? NaN : Number(text);
  const valid = Number.isSafeInteger(number) && number >= minimum && number <= maximum;
  const move = (delta: number) => {
    const base = valid ? number : minimum;
    setText(String(Math.min(maximum, Math.max(minimum, base + delta))));
  };
  return <View style={styles.body}>
      <View style={styles.counter}>
        <Pressable style={[styles.counterButton, (!valid || number <= minimum) && styles.muted]} accessibilityRole="button" accessibilityLabel={decreaseLabel ?? `کم کردن ${title}`} accessibilityState={{ disabled: !valid || number <= minimum }} onPress={() => move(-1)}><AppIcon name="Minus" size={theme.icons.md} color={theme.colors.action.primary} /></Pressable>
        <View style={styles.valueRow}>
          {allowInput ? <TextInput accessibilityLabel={`مقدار ${title}`} value={toPersianDigits(text)} keyboardType="number-pad" onChangeText={(v) => setText(toLatinDigits(v).replace(/[^0-9]/g, ""))} style={styles.input} /> : <AppText variant="headingLg" weight="semibold">{toPersianDigits(text)}</AppText>}
          {unit ? <AppText variant="headingMd">{unit}</AppText> : null}
        </View>
        <Pressable style={[styles.counterButton, (!valid || number >= maximum) && styles.muted]} accessibilityRole="button" accessibilityLabel={increaseLabel ?? `زیاد کردن ${title}`} accessibilityState={{ disabled: !valid || number >= maximum }} onPress={() => move(1)}><AppIcon name="Plus" size={theme.icons.md} color={theme.colors.action.primary} /></Pressable>
      </View>
      <View style={styles.footer}>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="لغو" hitSlop={theme.accessibility.hitSlop} style={({ pressed }) => pressed && styles.pressed}><AppText color="error" style={styles.footerText}>لغو</AppText></Pressable>
        <Pressable onPress={() => { if (valid) onConfirm(number); }} accessibilityRole="button" accessibilityLabel={confirmLabel ?? `تأیید ${title}`} accessibilityState={{ disabled: !valid }} hitSlop={theme.accessibility.hitSlop} style={({ pressed }) => pressed && valid && styles.pressed}><AppText weight="semibold" style={[styles.footerText, valid ? styles.confirm : styles.disabled]}>تأیید</AppText></Pressable>
      </View>
    </View>;
}
function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    body: { paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.md, gap: theme.spacing.sm },
    counter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: theme.spacing.lg, paddingHorizontal: theme.spacing.md, backgroundColor: theme.colors.background.secondary, borderRadius: theme.radius.lg },
    valueRow: { flexDirection: "row", alignItems: "center", gap: theme.spacing.xs, flexShrink: 1 },
    input: { color: theme.colors.text.primary, fontFamily: theme.typography.fontFamily.persian, fontSize: theme.typography.heading.lg.fontSize, minWidth: theme.spacing[48], flexShrink: 1, textAlign: "center", padding: theme.spacing.xs },
    counterButton: { width: theme.accessibility.touchTarget, height: theme.accessibility.touchTarget, borderRadius: theme.radius.pill, backgroundColor: theme.colors.action.primarySoft, alignItems: "center", justifyContent: "center" },
    footer: { flexDirection: "row", justifyContent: "flex-end", gap: theme.spacing.lg, marginTop: theme.spacing.sm, padding: theme.spacing.md },
    footerText: { marginHorizontal: theme.spacing.sm }, confirm: { color: theme.colors.action.primary }, disabled: { color: theme.colors.text.disabled },
    muted: { opacity: theme.motion.pressed.opacity }, pressed: { opacity: theme.motion.pressed.opacity },
  });
}
