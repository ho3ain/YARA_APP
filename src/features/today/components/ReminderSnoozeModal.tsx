import React, { useState } from "react";
import {
  Modal,
  View,
  StyleSheet,
  Pressable,
  TouchableWithoutFeedback,
} from "react-native";
import type { AppTheme } from "@/src/theme/types";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";
import {
  deviceIs24Hour,
  formatClockTime,
} from "@/src/lib/settings/format";
import { useSettingsStore } from "@/src/app/state/settingsStore";

export type SnoozeDurationMinutes = 10 | 30 | 45 | 60 | 90 | 180;

export interface SnoozeOption {
  minutes: SnoozeDurationMinutes;
  label: string;
}

export const SNOOZE_OPTIONS: SnoozeOption[] = [
  { minutes: 10, label: "۱۰ دقیقه" },
  { minutes: 30, label: "۳۰ دقیقه" },
  { minutes: 45, label: "۴۵ دقیقه" },
  { minutes: 60, label: "۱ ساعت" },
  { minutes: 90, label: "۱.۵ ساعت" },
  { minutes: 180, label: "۳ ساعت" },
];

interface Props {
  visible: boolean;
  onClose: () => void;
  onConfirmSnooze: (durationMinutes: SnoozeDurationMinutes, snoozeUntil: Date) => void;
  medicationName?: string;
  loading?: boolean;
}

export function ReminderSnoozeModal({
  visible,
  onClose,
  onConfirmSnooze,
  medicationName,
  loading = false,
}: Props) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const clockFormat = useSettingsStore((state) => state.server.clock_format);

  const [selectedMinutes, setSelectedMinutes] =
    useState<SnoozeDurationMinutes>(30);

  const now = new Date();
  const targetTime = new Date(now.getTime() + selectedMinutes * 60 * 1000);
  const { time, period } = formatClockTime(targetTime.toISOString(), {
    clockFormat,
    deviceIs24Hour: deviceIs24Hour(),
  });

  const handleConfirm = () => {
    onConfirmSnooze(selectedMinutes, targetTime);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheet}>
              {/* Drag handle */}
              <View style={styles.handle} />

              {/* Header */}
              <View style={styles.header}>
                <Pressable
                  onPress={onClose}
                  style={styles.closeBtn}
                  accessibilityRole="button"
                  accessibilityLabel="بستن"
                >
                  <AppIcon name="X" size={20} color={theme.colors.text.secondary} />
                </Pressable>
                <View style={styles.headerTitleWrap}>
                  <AppText variant="headingSm" weight="bold">
                    به تعویق انداختن یادآور
                  </AppText>
                  {medicationName && (
                    <AppText variant="captionMd" color="secondary">
                      {medicationName}
                    </AppText>
                  )}
                </View>
                <View style={styles.closeBtn} />
              </View>

              {/* Snooze duration grid */}
              <View style={styles.optionsGrid}>
                {SNOOZE_OPTIONS.map((opt) => {
                  const isSelected = selectedMinutes === opt.minutes;
                  return (
                    <Pressable
                      key={opt.minutes}
                      onPress={() => setSelectedMinutes(opt.minutes)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`تعویق به مدت ${opt.label}`}
                      style={[
                        styles.optionCard,
                        isSelected && styles.optionCardSelected,
                      ]}
                    >
                      <AppIcon
                        name="Clock"
                        size={theme.icons.sm}
                        color={
                          isSelected
                            ? theme.colors.action.primary
                            : theme.colors.text.secondary
                        }
                      />
                      <AppText
                        variant="bodyMd"
                        weight={isSelected ? "bold" : "medium"}
                        color={isSelected ? "primary" : "secondary"}
                      >
                        {opt.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>

              {/* Time preview callout */}
              <View style={styles.timePreviewBox}>
                <AppIcon name="Bell" size={theme.icons.md} color={theme.colors.action.primary} />
                <View style={styles.timePreviewTextWrap}>
                  <AppText variant="captionMd" color="secondary">
                    یادآوری مجدد در:
                  </AppText>
                  <AppText variant="bodyMd" weight="bold" color="primary">
                    {`ساعت ${toPersianDigits(time)}${period ? ` ${period}` : ""}`}
                  </AppText>
                </View>
              </View>

              {/* Confirm button */}
              <Button
                title="تأیید تعویق"
                onPress={handleConfirm}
                loading={loading}
                disabled={loading}
                fullWidth
                size="lg"
                style={styles.confirmBtn}
              />
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "flex-end",
    },
    sheet: {
      backgroundColor: theme.colors.background.surface,
      borderTopLeftRadius: theme.radius.xl,
      borderTopRightRadius: theme.radius.xl,
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
      borderTopWidth: 1,
      borderColor: theme.colors.border.secondary,
      ...theme.shadows.lg,
    },
    handle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: theme.colors.border.primary,
      alignSelf: "center",
      marginBottom: theme.spacing.md,
    },
    header: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: theme.spacing.lg,
    },
    headerTitleWrap: {
      alignItems: "center",
      gap: 2,
    },
    closeBtn: {
      padding: theme.spacing.xs,
      minWidth: 32,
      alignItems: "center",
    },
    optionsGrid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.lg,
    },
    optionCard: {
      flexBasis: "31%",
      flexGrow: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.primary,
    },
    optionCardSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.status.infoSoft,
    },
    timePreviewBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      backgroundColor: theme.colors.background.primary,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      marginBottom: theme.spacing.lg,
    },
    timePreviewTextWrap: {
      alignItems: "flex-end",
      gap: 2,
    },
    confirmBtn: {
      marginTop: theme.spacing.xs,
    },
  });
