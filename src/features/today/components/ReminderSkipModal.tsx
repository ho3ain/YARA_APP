import React, { useState } from "react";
import {
  Modal,
  View,
  StyleSheet,
  Pressable,
  TouchableWithoutFeedback,
  ScrollView,
} from "react-native";
import type { AppTheme } from "@/src/theme/types";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { useAppTheme } from "@/src/theme/useAppTheme";

export interface SkipReasonOption {
  id: string;
  label: string;
  isOther?: boolean;
}

export const SKIP_REASON_OPTIONS: SkipReasonOption[] = [
  { id: "forgot", label: "فراموش کردم" },
  { id: "not_available", label: "دارو را همراه نداشتم" },
  { id: "felt_unwell", label: "حالم خوب نبود" },
  { id: "unable_to_take", label: "نتوانستم مصرف کنم" },
  { id: "prefer_not_to_say", label: "تمایلی به گفتن ندارم" },
  { id: "other", label: "سایر دلایل", isOther: true },
];

interface Props {
  visible: boolean;
  onClose: () => void;
  onConfirmSkip: (reason?: string) => void;
  medicationName?: string;
  loading?: boolean;
}

export function ReminderSkipModal({
  visible,
  onClose,
  onConfirmSkip,
  medicationName,
  loading = false,
}: Props) {
  const theme = useAppTheme();
  const styles = createStyles(theme);

  const [selectedReasonId, setSelectedReasonId] = useState<string | null>(null);
  const [customReason, setCustomReason] = useState("");

  const handleConfirm = () => {
    let finalReason: string | undefined;
    if (selectedReasonId === "other") {
      finalReason = customReason.trim() || "سایر دلایل";
    } else if (selectedReasonId && selectedReasonId !== "prefer_not_to_say") {
      const option = SKIP_REASON_OPTIONS.find((o) => o.id === selectedReasonId);
      finalReason = option?.label;
    }
    onConfirmSkip(finalReason);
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
                    رد کردن نوبت دارو
                  </AppText>
                  {medicationName && (
                    <AppText variant="captionMd" color="secondary">
                      {medicationName}
                    </AppText>
                  )}
                </View>
                <View style={styles.closeBtn} />
              </View>

              {/* Informative notice */}
              <View style={styles.noticeBox}>
                <AppIcon
                  name="Info"
                  size={theme.icons.sm}
                  color={theme.colors.status.info}
                />
                <AppText variant="captionMd" color="secondary" style={styles.noticeText}>
                  این نوبت رد می‌شود، یادآور آن متوقف شده و از موجودی دارو کسر نخواهد شد.
                </AppText>
              </View>

              <AppText variant="bodyMd" weight="bold" style={styles.reasonLabel}>
                دلیل رد کردن (اختیاری):
              </AppText>

              {/* Predefined reasons list */}
              <ScrollView style={styles.reasonsList} keyboardShouldPersistTaps="handled">
                {SKIP_REASON_OPTIONS.map((opt) => {
                  const isSelected = selectedReasonId === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() =>
                        setSelectedReasonId(isSelected ? null : opt.id)
                      }
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={opt.label}
                      style={[
                        styles.reasonRow,
                        isSelected && styles.reasonRowSelected,
                      ]}
                    >
                      <View style={styles.radioOuter}>
                        {isSelected && <View style={styles.radioInner} />}
                      </View>
                      <AppText
                        variant="bodyMd"
                        weight={isSelected ? "bold" : "regular"}
                        color={isSelected ? "primary" : "secondary"}
                      >
                        {opt.label}
                      </AppText>
                    </Pressable>
                  );
                })}

                {/* Custom reason input if "other" is selected */}
                {selectedReasonId === "other" && (
                  <View style={styles.customInputWrap}>
                    <Input
                      placeholder="علت را بنویسید..."
                      value={customReason}
                      onChangeText={setCustomReason}
                      multiline
                      maxLength={150}
                    />
                  </View>
                )}
              </ScrollView>

              {/* Action buttons */}
              <View style={styles.actionsWrap}>
                <Button
                  title="تأیید و رد کردن نوبت"
                  variant="primary"
                  onPress={handleConfirm}
                  loading={loading}
                  disabled={loading}
                  fullWidth
                  size="lg"
                />
              </View>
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
      maxHeight: "85%",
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
      marginBottom: theme.spacing.md,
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
    noticeBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.status.infoSoft,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      marginBottom: theme.spacing.md,
    },
    noticeText: {
      flex: 1,
      textAlign: "right",
    },
    reasonLabel: {
      textAlign: "right",
      marginBottom: theme.spacing.sm,
    },
    reasonsList: {
      maxHeight: 240,
    },
    reasonRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.primary,
      marginBottom: theme.spacing.xs,
    },
    reasonRowSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.background.surface,
    },
    radioOuter: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: theme.colors.action.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    radioInner: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: theme.colors.action.primary,
    },
    customInputWrap: {
      marginTop: theme.spacing.xs,
      marginBottom: theme.spacing.sm,
    },
    actionsWrap: {
      marginTop: theme.spacing.md,
    },
  });
