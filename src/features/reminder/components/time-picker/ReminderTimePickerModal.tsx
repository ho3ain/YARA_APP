import React, { useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import {
  TimePickerMode,
  TimePickerStep,
  TimeValue,
} from "@/src/features/treatment/types/timePicker";
import {
  cloneTimeValue,
  createDefaultTimeValue,
} from "@/src/features/treatment/utils/timePicker";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { TimePickerClock } from "./TimePickerClock";
import { TimePickerFooter } from "./TimePickerFooter";
import { TimePickerHeader } from "./TimePickerHeader";

type ReminderTimePickerModalProps = {
  visible: boolean;
  value?: TimeValue;
  onCancel: () => void;
  onConfirm: (value: TimeValue) => void;
};

export function ReminderTimePickerModal({
  visible,
  value,
  onCancel,
  onConfirm,
}: ReminderTimePickerModalProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const initialValue = value ?? createDefaultTimeValue();

  const [draftValue, setDraftValue] = useState<TimeValue>(initialValue);
  const [mode, setMode] = useState<TimePickerMode>("clock");
  const [step, setStep] = useState<TimePickerStep>("hour");

  useEffect(() => {
    if (visible) {
      const nextValue = value ?? createDefaultTimeValue();
      setDraftValue(cloneTimeValue(nextValue));
      setMode("clock");
      setStep("hour");
    }
  }, [visible, value]);

  const handleSelectHour = (hour: number) => {
    setDraftValue((prev) => ({
      ...prev,
      hour,
    }));
    setStep("minute");
  };

  const handleSelectMinute = (minute: number) => {
    setDraftValue((prev) => ({
      ...prev,
      minute,
    }));
  };

  const modalCardStyle = useMemo(() => {
    return [styles.modalCard, mode === "input" && styles.modalCardCompact];
  }, [mode, styles.modalCard, styles.modalCardCompact]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={styles.backdrop} onPress={onCancel} />

        <View style={modalCardStyle}>
          <View style={styles.content}>
            <TimePickerHeader
              value={draftValue}
              activeStep={step}
              mode={mode}
              onPressHour={() => setStep("hour")}
              onPressMinute={() => setStep("minute")}
              onSelectMeridiem={(meridiem) =>
                setDraftValue((prev) => ({
                  ...prev,
                  meridiem,
                }))
              }
              onChangeHour={(hour) =>
                setDraftValue((prev) => ({
                  ...prev,
                  hour,
                }))
              }
              onChangeMinute={(minute) =>
                setDraftValue((prev) => ({
                  ...prev,
                  minute,
                }))
              }
            />

            {mode === "clock" ? (
              <TimePickerClock
                value={draftValue}
                step={step}
                onSelectHour={handleSelectHour}
                onSelectMinute={handleSelectMinute}
              />
            ) : null}
          </View>

          <TimePickerFooter
            mode={mode}
            onToggleMode={() =>
              setMode((prev) => (prev === "clock" ? "input" : "clock"))
            }
            onCancel={onCancel}
            onConfirm={() => onConfirm(draftValue)}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.3)",
      justifyContent: "center",
      padding: theme.spacing.lg,
    },

    backdrop: {
      ...StyleSheet.absoluteFillObject,
    },

    modalCard: {
      width: "100%",
      maxWidth: 380,
      alignSelf: "center",
      padding: theme.spacing.sm,
      overflow: "visible",
    },

    modalCardCompact: {
      maxWidth: 360,
    },

    content: {
      minHeight: 220,
    },
  });
