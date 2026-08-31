import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { TimePickerMode, TimePickerStep, TimeValue } from "@/src/features/treatment/types/timePicker";
import {
  cloneTimeValue,
  createDefaultTimeValue,
  formatTimeValue,
  normalizeHour,
  normalizeMinute,
  stepTime,
} from "@/src/features/treatment/utils/timePicker";
import { toPersianDigits } from "@/src/utils/digits";
import { TimePickerClock } from "./TimePickerClock";
import { TimePickerFooter } from "./TimePickerFooter";
import { TimePickerHeader } from "./TimePickerHeader";

type ReminderTimePickerModalProps = {
  visible: boolean;
  /** Current value, as a `TimeValue` or as the form's "HH:mm" string. */
  value?: TimeValue | string | null;
  title?: string;
  onCancel: () => void;
  onConfirm: (value: TimeValue) => void;
  /** Read-only: the dialog can be closed but nothing can be selected. */
  disabled?: boolean;
};

function toTimeValue(input: TimeValue | string | null | undefined): TimeValue {
  if (!input) return createDefaultTimeValue();
  if (typeof input === "string") {
    const [rawHour, rawMinute] = input.split(":");
    if (rawHour === undefined || rawMinute === undefined) return createDefaultTimeValue();
    const hour = Number(rawHour);
    const minute = Number(rawMinute);
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return createDefaultTimeValue();
    return { hour: normalizeHour(hour), minute: normalizeMinute(minute) };
  }
  return { hour: input.hour, minute: input.minute };
}

/**
 * The time dialog used by every Medication Wizard / reminder time field.
 *
 * Behaviour contract, all of it asserted by `timePicker.test.tsx`:
 *  - the draft is seeded **once per open**, from `value`, and never while the
 *    dialog is already visible: parents re-render with a fresh `value` object on
 *    every keystroke elsewhere, and the previous effect reset the draft mid
 *    -edit;
 *  - ✕/backdrop/Android-back cancel and emit **nothing**;
 *  - ✓ emits the draft as a `TimeValue`, which the field converts to "HH:mm";
 *  - 24-hour throughout, Persian digits on the dial, plus ±5/±1 minute steppers
 *    for exact entry and keyboard-only use;
 *  - switching to keyboard mode focuses the hour field, and typing two digits
 *    advances to the minute field (the header owns that hop).
 */
export function ReminderTimePickerModal({
  visible,
  value,
  title = "انتخاب ساعت",
  onCancel,
  onConfirm,
  disabled,
}: ReminderTimePickerModalProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [draft, setDraft] = useState<TimeValue>(() => toTimeValue(value));
  const [mode, setMode] = useState<TimePickerMode>("clock");
  const [step, setStep] = useState<TimePickerStep>("hour");

  // Only the `false → true` edge may reset the draft. Comparing the *formatted*
  // value (not object identity) keeps a re-rendering parent from wiping edits.
  const openRef = useRef(false);
  const seedRef = useRef<string>(formatTimeValue(toTimeValue(value)));
  useEffect(() => {
    if (!visible) {
      openRef.current = false;
      return;
    }
    if (openRef.current) return;
    openRef.current = true;
    const incoming = toTimeValue(value);
    seedRef.current = formatTimeValue(incoming);
    setDraft(cloneTimeValue(incoming));
    setMode("clock");
    setStep("hour");
  }, [visible, value]);

  const selectHour = useCallback((hour: number) => {
    setDraft((prev) => ({ ...prev, hour }));
    setStep("minute");
  }, []);

  const selectMinute = useCallback((minute: number) => {
    setDraft((prev) => ({ ...prev, minute }));
  }, []);

  const nudge = useCallback((deltaMinutes: number) => {
    setDraft((prev) => stepTime(prev, deltaMinutes));
  }, []);

  const confirm = useCallback(() => {
    onConfirm(cloneTimeValue(draft));
  }, [draft, onConfirm]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable
          style={styles.backdrop}
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel="بستن بدون تغییر"
        />

        <View style={styles.card}>
          <View style={styles.content}>
            <View style={styles.titleRow}>
              <AppText variant="headingMd" style={{ flex: 1 }} accessibilityRole="header">
                {title}
              </AppText>
              <AppText variant="captionMd" color="secondary">
                {`مقدار: ${toPersianDigits(formatTimeValue(draft))}`}
              </AppText>
            </View>

            <TimePickerHeader
              value={draft}
              activeStep={step}
              mode={mode}
              onPressHour={() => setStep("hour")}
              onPressMinute={() => setStep("minute")}
              onChangeHour={selectHour}
              onChangeMinute={selectMinute}
              disabled={disabled}
            />

            {mode === "clock" ? (
              <>
                <TimePickerClock
                  value={draft}
                  step={step}
                  onSelectHour={selectHour}
                  onSelectMinute={selectMinute}
                  disabled={disabled}
                  testID="time-picker-clock"
                />

                <View style={styles.stepperRow} pointerEvents={disabled ? "none" : "auto"}>
                  <StepButton label="−۱ دقیقه" onPress={() => nudge(-1)} />
                  <StepButton label="+۱ دقیقه" onPress={() => nudge(1)} />
                  <StepButton label="+۵ دقیقه" onPress={() => nudge(5)} />
                  <StepButton label="−۱ ساعت" onPress={() => nudge(-60)} />
                  <StepButton label="+۱ ساعت" onPress={() => nudge(60)} />
                </View>
              </>
            ) : null}
          </View>

          <TimePickerFooter
            mode={mode}
            onToggleMode={() => setMode((prev) => (prev === "clock" ? "input" : "clock"))}
            onCancel={onCancel}
            onConfirm={confirm}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function StepButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.stepButton, pressed && styles.stepButtonPressed]}
    >
      <AppText variant="captionMd">{label}</AppText>
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.32)",
      justifyContent: "center",
      padding: theme.spacing.lg,
    },

    backdrop: { ...StyleSheet.absoluteFillObject },

    card: {
      width: "100%",
      maxWidth: 380,
      alignSelf: "center",
      padding: theme.spacing.md,
      borderRadius: theme.radius["2xl"],
      backgroundColor: theme.colors.background.surface,
      ...theme.shadows.lg,
    },

    content: { gap: theme.spacing.xs },

    titleRow: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },

    stepperRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "center",
      gap: theme.spacing.xs,
      marginTop: theme.spacing.xs,
    },

    stepButton: {
      minHeight: 32,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.primary,
      alignItems: "center",
      justifyContent: "center",
    },

    stepButtonPressed: { opacity: theme.motion.pressed.opacity },
  });
