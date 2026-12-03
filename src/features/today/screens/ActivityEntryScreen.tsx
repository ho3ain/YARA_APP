import React, { useState, useMemo, useCallback, useRef } from "react";
import {
  View,
  StyleSheet,
  Pressable,
  ScrollView,
  Modal,
  TextInput,
  PanResponder,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import type { TodayStackParamList } from "@/src/navigation/types";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { celebrate } from "@/src/lib/celebration";
import { haptics } from "@/src/lib/haptics";
import { useLogActivity } from "@/src/features/treatment/hooks/useActivities";
import {
  useTodayReminders,
  useSkipOccurrence,
  useSnoozeOccurrence,
  useUndoOccurrence,
} from "@/src/features/today/hooks/useReminders";
import { ReminderTimePickerModal } from "@/src/features/reminder/components/time-picker/ReminderTimePickerModal";
import { ReminderSnoozeModal } from "@/src/features/today/components/ReminderSnoozeModal";
import { ReminderSkipModal } from "@/src/features/today/components/ReminderSkipModal";
import { entryLogError } from "@/src/features/treatment/utils/planSubmitErrors";
import { toLatinDigits, toPersianDigits } from "@/src/utils/digits";
import { activityCategoryIcon } from "@/src/features/treatment/utils/catalogSearchPresentation";

const NOTE_MAX_LENGTH = 150;

function isOccurrenceDone(status?: string): boolean {
  if (!status) return false;
  const s = status.toUpperCase();
  return s === "COMPLETED" || s === "TAKEN" || s === "RECORDED" || s === "SKIPPED";
}

export function ActivityEntryScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation();
  const route =
    useRoute<RouteProp<TodayStackParamList, "Today.ActivityEntry">>();
  const { occurrenceId, metadata, patientId, planId, localDate } =
    route.params;

  const targetDateParam = localDate;
  const { data: reminders } = useTodayReminders(patientId, targetDateParam);
  const occurrence = useMemo(
    () => reminders?.find((r) => r.occurrence_id === occurrenceId),
    [reminders, occurrenceId],
  );

  const isCompleted = occurrence ? isOccurrenceDone(occurrence.status) : false;

  const title =
    metadata?.title ||
    metadata?.activity_name ||
    metadata?.displayName ||
    occurrence?.reminder?.title ||
    "فعالیت سلامت";

  const rawUnit =
    metadata?.unit ||
    metadata?.unit_code ||
    occurrence?.reminder?.entity?.unit ||
    "";

  const isCompletionOnly = metadata?.metric_type === "completion";

  // Initial numeric value
  const initialNumeric = useMemo(() => {
    if (metadata?.target_value) return Number(metadata.target_value);
    if (rawUnit.includes("آب") || rawUnit.includes("لیوان") || title.includes("آب")) return 1;
    if (rawUnit.includes("قدم") || title.includes("قدم") || title.includes("پیاده")) return 1000;
    if (rawUnit.includes("دقیقه") || title.includes("ورزش")) return 30;
    return 1;
  }, [metadata, rawUnit, title]);

  const [numericValue, setNumericValue] = useState<number>(initialNumeric);
  const [note, setNote] = useState(occurrence?.note || "");
  const [draftNote, setDraftNote] = useState("");
  const [noteModalVisible, setNoteModalVisible] = useState(false);

  // Time state & picker
  const [timeValue, setTimeValue] = useState<{ hour: number; minute: number }>(
    () => {
      const date = occurrence?.override_time
        ? new Date(occurrence.override_time)
        : occurrence?.due_at
          ? new Date(occurrence.due_at)
          : new Date();
      return { hour: date.getHours(), minute: date.getMinutes() };
    },
  );
  const [timePickerVisible, setTimePickerVisible] = useState(false);

  // Modals for snooze and skip
  const [snoozeModalVisible, setSnoozeModalVisible] = useState(false);
  const [skipModalVisible, setSkipModalVisible] = useState(false);
  const [undoModalVisible, setUndoModalVisible] = useState(false);

  const [saveError, setSaveError] = useState<string | null>(null);

  // Mutations
  const { mutateAsync: logActivity, isPending } = useLogActivity();
  const skipMutation = useSkipOccurrence();
  const snoozeMutation = useSnoozeOccurrence();
  const undoMutation = useUndoOccurrence();

  const formattedTimeLabel = useMemo(() => {
    const { hour, minute } = timeValue;
    const isPM = hour >= 12;
    const hour12 = hour % 12 === 0 ? 12 : hour % 12;
    const minuteStr = String(minute).padStart(2, "0");
    const period = isPM ? "بعدازظهر" : "قبل‌ازظهر";
    return `${toPersianDigits(hour12)}:${toPersianDigits(minuteStr)} ${period}`;
  }, [timeValue]);

  const step = useMemo(() => {
    if (rawUnit.includes("قدم") || title.includes("قدم")) return 500;
    if (rawUnit.includes("دقیقه")) return 5;
    return 1;
  }, [rawUnit, title]);

  const handleSave = async () => {
    setSaveError(null);
    try {
      await logActivity({
        occurrenceId,
        record: {
          activity_plan_id: planId,
          patient_id: patientId,
          value: isCompletionOnly ? undefined : numericValue,
          unit: isCompletionOnly ? undefined : rawUnit || undefined,
        },
      });

      celebrate("activitySaved");
      haptics.success();
      navigation.goBack();
    } catch (e) {
      setSaveError(entryLogError(e));
    }
  };

  const handleConfirmSkip = async (reason?: string) => {
    try {
      await skipMutation.mutateAsync({ id: occurrenceId, reason });
      setSkipModalVisible(false);
      navigation.goBack();
    } catch {
      setSkipModalVisible(false);
    }
  };

  const handleConfirmSnooze = async (minutes: any) => {
    try {
      await snoozeMutation.mutateAsync({ id: occurrenceId, minutes });
      setSnoozeModalVisible(false);
      navigation.goBack();
    } catch {
      setSnoozeModalVisible(false);
    }
  };

  const handleConfirmUndo = async () => {
    try {
      await undoMutation.mutateAsync({ id: occurrenceId });
      setUndoModalVisible(false);
      navigation.goBack();
    } catch {
      setUndoModalVisible(false);
    }
  };

  const iconName = activityCategoryIcon(metadata?.category || title);

  return (
    <Screen contentPadding={0} edges={["top", "bottom"]}>
      {/* Header */}
      <View style={styles.topHeader}>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="بستن"
          style={styles.closeBtn}
        >
          <AppIcon name="X" size={24} color={theme.colors.text.primary} />
        </Pressable>

        <AppText variant="headingSm" weight="bold" style={styles.topHeaderTitle}>
          ثبت فعالیت
        </AppText>

        {isCompleted ? (
          <Pressable
            onPress={() => setUndoModalVisible(true)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="حذف ثبت این فعالیت"
            style={styles.trashBtn}
          >
            <AppIcon name="Trash2" size={22} color={theme.colors.status.error} />
          </Pressable>
        ) : (
          <View style={styles.headerPlaceholder} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {saveError ? (
          <View style={styles.errorWrap}>
            <ErrorBanner
              message={saveError}
              actionLabel="تلاش دوباره"
              onAction={handleSave}
              onDismiss={() => setSaveError(null)}
            />
          </View>
        ) : null}

        {/* Card Box */}
        <View style={styles.cardContainer}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.activityIconBox}>
              <AppIcon name={iconName} size={20} color="#8D3B2E" />
            </View>
            <AppText variant="bodyLg" weight="bold" style={styles.activityTitleText}>
              {title}
            </AppText>
          </View>

          {/* Value Picker / Checkmark Area */}
          {!isCompletionOnly ? (
            <View style={styles.wheelSectionWrapper}>
              <View style={styles.highlightBar} />
              <View style={styles.wheelsRowSingle}>
                {/* Previous Number */}
                <Pressable
                  onPress={() => {
                    setNumericValue((v) => Math.max(0, v - step));
                    haptics.selection();
                  }}
                  style={styles.numberSlot}
                >
                  <AppText style={styles.mutedNumberText}>
                    {numericValue - step >= 0 ? numericValue - step : ""}
                  </AppText>
                </Pressable>

                {/* Selected Number */}
                <View style={styles.centerSlot}>
                  <AppText style={styles.activeNumberText}>
                    {numericValue}
                  </AppText>
                  <View style={styles.underlineBar} />
                </View>

                {/* Next Number */}
                <Pressable
                  onPress={() => {
                    setNumericValue((v) => v + step);
                    haptics.selection();
                  }}
                  style={styles.numberSlot}
                >
                  <AppText style={styles.mutedNumberText}>
                    {numericValue + step}
                  </AppText>
                </Pressable>

                {rawUnit ? (
                  <AppText style={styles.unitText}>{rawUnit}</AppText>
                ) : null}
              </View>
            </View>
          ) : (
            <View style={styles.completionPromptBox}>
              <View style={styles.completionCircle}>
                <AppIcon name="CircleCheck" size={48} color={theme.colors.action.primary} />
              </View>
              <AppText variant="bodyMd" weight="medium" color="primary" align="center">
                آیا این فعالیت را انجام داده‌اید؟
              </AppText>
            </View>
          )}

          {/* + Note Box */}
          <Pressable
            onPress={() => {
              setDraftNote(note);
              setNoteModalVisible(true);
            }}
            style={styles.dashedNoteBox}
            accessibilityRole="button"
            accessibilityLabel="افزودن یادداشت فعالیت"
          >
            <AppText style={styles.noteBoxText} numberOfLines={1}>
              {note ? note : "+ یادداشت"}
            </AppText>
          </Pressable>
        </View>

        {/* Time Row */}
        <View style={styles.timeRowContainer}>
          <AppText style={styles.timeRowLabel}>زمان ثبت</AppText>
          <Pressable
            onPress={() => setTimePickerVisible(true)}
            style={styles.timeValueBtn}
            accessibilityRole="button"
            disabled={isCompleted}
          >
            <AppText style={styles.timeValueText}>{formattedTimeLabel}</AppText>
            <AppIcon name="ChevronDown" size={16} color="#4B5563" />
          </Pressable>
        </View>
      </ScrollView>

      {/* Footer Actions */}
      {!isCompleted && (
        <View style={styles.footerContainer}>
          <View style={styles.secondaryActionRow}>
            <Pressable
              onPress={() => setSkipModalVisible(true)}
              disabled={isPending}
              style={({ pressed }) => [
                styles.halfSecondaryBtn,
                pressed && { opacity: 0.8 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="رد کردن فعالیت"
            >
              <View style={styles.btnContentRow}>
                <View style={styles.circleIconBadge}>
                  <AppIcon name="X" size={13} color="#FFFFFF" />
                </View>
                <AppText style={styles.secondaryBtnText}>رد کردن</AppText>
              </View>
            </Pressable>

            <Pressable
              onPress={() => setSnoozeModalVisible(true)}
              disabled={isPending}
              style={({ pressed }) => [
                styles.halfSecondaryBtn,
                pressed && { opacity: 0.8 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="به تعویق انداختن"
            >
              <View style={styles.btnContentRow}>
                <AppIcon name="Bell" size={16} color="#8D3B2E" />
                <AppText style={styles.secondaryBtnText}>به تعویق انداختن</AppText>
              </View>
            </Pressable>
          </View>

          <Pressable
            onPress={handleSave}
            disabled={isPending}
            style={({ pressed }) => [
              styles.confirmPrimaryBtn,
              pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel="تأیید و ثبت فعالیت"
          >
            <View style={styles.btnContentRow}>
              <View style={styles.whiteCheckCircle}>
                <AppIcon name="Check" size={14} color="#00C48C" />
              </View>
              <AppText style={styles.confirmBtnText}>تأیید و ثبت</AppText>
            </View>
          </Pressable>
        </View>
      )}

      {/* Time Picker Modal */}
      <ReminderTimePickerModal
        visible={timePickerVisible}
        value={timeValue}
        title="زمان فعالیت"
        onCancel={() => setTimePickerVisible(false)}
        onConfirm={(val) => {
          setTimeValue(val);
          setTimePickerVisible(false);
        }}
      />

      {/* Snooze Modal */}
      <ReminderSnoozeModal
        visible={snoozeModalVisible}
        onClose={() => setSnoozeModalVisible(false)}
        onConfirmSnooze={handleConfirmSnooze}
        medicationName={title}
        loading={snoozeMutation.isPending}
      />

      {/* Skip Modal */}
      <ReminderSkipModal
        visible={skipModalVisible}
        onClose={() => setSkipModalVisible(false)}
        onConfirmSkip={handleConfirmSkip}
        medicationName={title}
        loading={skipMutation.isPending}
      />

      {/* Note Modal */}
      <Modal
        visible={noteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setNoteModalVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setNoteModalVisible(false)}
        >
          <Pressable
            style={styles.noteModalCard}
            onPress={(e) => e.stopPropagation()}
          >
            <AppText variant="headingSm" weight="bold" color="primary" align="right">
              یادداشت فعالیت
            </AppText>
            <TextInput
              style={styles.modalTextInput}
              placeholder="یادداشت خود را وارد کنید..."
              placeholderTextColor={theme.colors.text.tertiary}
              value={draftNote}
              onChangeText={setDraftNote}
              multiline
              maxLength={NOTE_MAX_LENGTH}
              autoFocus
              textAlign="right"
            />
            <View style={styles.modalActionRow}>
              <Pressable
                onPress={() => setNoteModalVisible(false)}
                style={styles.modalTextBtn}
                accessibilityRole="button"
              >
                <AppText variant="bodyMd" weight="bold" style={styles.modalCancelText}>
                  لغو
                </AppText>
              </Pressable>
              <Pressable
                onPress={() => {
                  setNote(draftNote.trim());
                  setNoteModalVisible(false);
                }}
                style={styles.modalTextBtn}
                accessibilityRole="button"
              >
                <AppText variant="bodyMd" weight="bold" style={styles.modalConfirmText}>
                  تأیید
                </AppText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Undo Modal */}
      <Modal
        visible={undoModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setUndoModalVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setUndoModalVisible(false)}
        >
          <Pressable
            style={styles.noteModalCard}
            onPress={(e) => e.stopPropagation()}
          >
            <AppText variant="headingSm" weight="bold" color="error" align="right">
              لغو ثبت فعالیت
            </AppText>
            <AppText variant="bodySm" color="secondary" align="right" style={styles.modalSubtitle}>
              آیا از لغو ثبت این فعالیت اطمینان دارید؟
            </AppText>
            <View style={styles.modalActionRow}>
              <Pressable
                onPress={() => setUndoModalVisible(false)}
                style={styles.modalTextBtn}
              >
                <AppText variant="bodyMd" weight="bold" color="secondary">
                  انصراف
                </AppText>
              </Pressable>
              <Pressable
                onPress={handleConfirmUndo}
                style={styles.modalTextBtn}
              >
                <AppText variant="bodyMd" weight="bold" style={styles.modalCancelText}>
                  حذف ثبت
                </AppText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    topHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      backgroundColor: theme.colors.background.primary,
    },
    topHeaderTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: theme.colors.text.primary,
    },
    closeBtn: { padding: theme.spacing.xs },
    trashBtn: { padding: theme.spacing.xs },
    headerPlaceholder: { width: 32 },
    scrollContent: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing[32],
    },
    errorWrap: { marginBottom: theme.spacing.md },

    cardContainer: {
      backgroundColor: "#FFFFFF",
      borderRadius: 24,
      paddingHorizontal: 20,
      paddingVertical: 20,
      borderWidth: 1,
      borderColor: "#F0F0F0",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 8,
      elevation: 2,
      marginTop: 8,
    },
    cardHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
      marginBottom: 8,
    },
    activityIconBox: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: "#FEEAE5",
      justifyContent: "center",
      alignItems: "center",
    },
    activityTitleText: {
      fontSize: 17,
      fontWeight: "700",
      color: "#1F2937",
    },

    wheelSectionWrapper: {
      position: "relative",
      paddingVertical: 12,
      alignItems: "center",
      justifyContent: "center",
      minHeight: 140,
    },
    highlightBar: {
      position: "absolute",
      left: 6,
      right: 6,
      top: 46,
      height: 48,
      backgroundColor: "#FEEAE5",
      borderRadius: 14,
    },
    wheelsRowSingle: {
      flexDirection: "row-reverse",
      justifyContent: "center",
      alignItems: "center",
      gap: 16,
      width: "100%",
    },
    numberSlot: {
      height: 34,
      justifyContent: "center",
      alignItems: "center",
      minWidth: 44,
    },
    centerSlot: {
      height: 48,
      justifyContent: "center",
      alignItems: "center",
      minWidth: 50,
    },
    mutedNumberText: {
      fontSize: 16,
      color: "#9E9E9E",
      fontWeight: "400",
    },
    activeNumberText: {
      fontSize: 26,
      fontWeight: "700",
      color: "#1F2937",
      textAlign: "center",
    },
    underlineBar: {
      height: 1.8,
      width: 60,
      backgroundColor: "#1F2937",
      marginTop: 2,
    },
    unitText: {
      fontSize: 20,
      fontWeight: "700",
      color: "#1F2937",
      marginEnd: 12,
    },

    completionPromptBox: {
      paddingVertical: theme.spacing.lg,
      alignItems: "center",
      gap: 12,
    },
    completionCircle: {
      marginBottom: 4,
    },

    dashedNoteBox: {
      borderWidth: 1.2,
      borderColor: "#9E9E9E",
      borderStyle: "dashed",
      borderRadius: 10,
      paddingVertical: 10,
      paddingHorizontal: 16,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 16,
    },
    noteBoxText: {
      fontSize: 14,
      fontWeight: "600",
      color: "#1F2937",
    },

    timeRowContainer: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 6,
      paddingVertical: 20,
      marginTop: 8,
    },
    timeRowLabel: {
      fontSize: 16,
      fontWeight: "600",
      color: "#1F2937",
    },
    timeValueBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    timeValueText: {
      fontSize: 16,
      fontWeight: "700",
      color: "#1F2937",
    },

    footerContainer: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      gap: 12,
    },
    secondaryActionRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      gap: 12,
    },
    halfSecondaryBtn: {
      flex: 1,
      height: 48,
      backgroundColor: "#FEEAE5",
      borderRadius: 24,
      justifyContent: "center",
      alignItems: "center",
    },
    btnContentRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    circleIconBadge: {
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: "#8D3B2E",
      justifyContent: "center",
      alignItems: "center",
    },
    whiteCheckCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: "#FFFFFF",
      justifyContent: "center",
      alignItems: "center",
    },
    secondaryBtnText: {
      fontSize: 15,
      fontWeight: "700",
      color: "#8D3B2E",
    },
    confirmPrimaryBtn: {
      width: "100%",
      height: 52,
      backgroundColor: "#00C48C",
      borderRadius: 26,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: "#00C48C",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      elevation: 4,
    },
    confirmBtnText: {
      fontSize: 17,
      fontWeight: "700",
      color: "#FFFFFF",
    },

    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.45)",
      justifyContent: "center",
      alignItems: "center",
      padding: theme.spacing.lg,
    },
    noteModalCard: {
      width: "100%",
      maxWidth: 380,
      backgroundColor: theme.colors.background.primary,
      borderRadius: 20,
      padding: theme.spacing.lg,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.15,
      shadowRadius: 16,
      elevation: 8,
    },
    modalSubtitle: {
      marginTop: 4,
      marginBottom: 12,
    },
    modalTextInput: {
      minHeight: 90,
      maxHeight: 140,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: 12,
      padding: theme.spacing.md,
      fontSize: 14,
      color: theme.colors.text.primary,
      backgroundColor: theme.colors.background.secondary,
      textAlignVertical: "top",
      marginBottom: 12,
    },
    modalActionRow: {
      flexDirection: "row-reverse",
      justifyContent: "flex-start",
      gap: theme.spacing.lg,
      marginTop: theme.spacing.sm,
    },
    modalTextBtn: {
      paddingVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.xs,
    },
    modalCancelText: {
      color: theme.colors.status.error,
    },
    modalConfirmText: {
      color: theme.colors.action.primary,
    },
  });
