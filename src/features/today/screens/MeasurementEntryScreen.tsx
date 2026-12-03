import React, { useState, useMemo, useCallback, useRef, useEffect } from "react";
import {
  View,
  StyleSheet,
  Pressable,
  ScrollView,
  Modal,
  TextInput,
  PanResponder,
  Animated,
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
import { useLogMeasurement } from "@/src/features/treatment/hooks/useMeasurements";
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
import { toLatinDigits, toPersianDigits, formatPersianTime } from "@/src/utils/digits";

const NOTE_MAX_LENGTH = 150;

function isOccurrenceDone(status?: string): boolean {
  if (!status) return false;
  const s = status.toUpperCase();
  return s === "COMPLETED" || s === "TAKEN" || s === "RECORDED" || s === "SKIPPED";
}

/**
 * Animated Interactive Number Wheel Column
 * Renders top (decremented), center (selected with spring animation and underline), and bottom (incremented) values.
 * Supports tap and smooth vertical drag gestures with haptic feedback.
 */
interface WheelColumnProps {
  value: number;
  onChange: (val: number) => void;
  min: number;
  max: number;
  step?: number;
  label?: string;
  padZero?: boolean;
  underlineWidth?: number;
  disabled?: boolean;
}

function WheelColumn({
  value,
  onChange,
  min,
  max,
  step = 1,
  label,
  padZero = false,
  underlineWidth = 60,
  disabled = false,
}: WheelColumnProps) {
  const accumulatedDy = useRef(0);
  const DRAG_THRESHOLD = 18;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(1)).current;

  // Trigger smooth elastic animation on value change
  useEffect(() => {
    scaleAnim.setValue(1.12);
    opacityAnim.setValue(0.75);
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 100,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 120,
        useNativeDriver: true,
      }),
    ]).start();
  }, [value, scaleAnim, opacityAnim]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !disabled,
        onMoveShouldSetPanResponder: (_, gesture) =>
          !disabled && Math.abs(gesture.dy) > 4,
        onPanResponderGrant: () => {
          accumulatedDy.current = 0;
        },
        onPanResponderMove: (_, gesture) => {
          if (disabled) return;
          const delta = gesture.dy - accumulatedDy.current;
          if (delta < -DRAG_THRESHOLD) {
            // Dragged upwards -> increment value
            accumulatedDy.current = gesture.dy;
            onChange(Math.min(max, value + step));
            haptics.selection();
          } else if (delta > DRAG_THRESHOLD) {
            // Dragged downwards -> decrement value
            accumulatedDy.current = gesture.dy;
            onChange(Math.max(min, value - step));
            haptics.selection();
          }
        },
      }),
    [disabled, value, min, max, step, onChange],
  );

  const topValue = value - step >= min ? value - step : null;
  const bottomValue = value + step <= max ? value + step : null;

  const formatNum = (n: number | null) => {
    if (n === null) return "";
    if (padZero) {
      return String(n).padStart(2, "0");
    }
    return String(n);
  };

  return (
    <View style={wheelStyles.columnWrapper} {...panResponder.panHandlers}>
      {/* Top Value (Previous) */}
      <Pressable
        onPress={() => {
          if (disabled) return;
          if (topValue !== null) {
            onChange(topValue);
            haptics.selection();
          }
        }}
        hitSlop={8}
        style={wheelStyles.numberSlot}
        accessibilityRole="button"
        accessibilityLabel={`کاهش مقدار به ${topValue ?? ""}`}
      >
        <AppText style={wheelStyles.mutedNumberText}>
          {topValue !== null ? formatNum(topValue) : ""}
        </AppText>
      </Pressable>

      {/* Center Value (Selected with spring scale animation) */}
      <Animated.View
        style={[
          wheelStyles.centerSlot,
          {
            transform: [{ scale: scaleAnim }],
            opacity: opacityAnim,
          },
        ]}
      >
        <AppText style={wheelStyles.activeNumberText}>
          {formatNum(value)}
        </AppText>
        <View style={[wheelStyles.underlineBar, { width: underlineWidth }]} />
      </Animated.View>

      {/* Bottom Value (Next) */}
      <Pressable
        onPress={() => {
          if (disabled) return;
          if (bottomValue !== null) {
            onChange(bottomValue);
            haptics.selection();
          }
        }}
        hitSlop={8}
        style={wheelStyles.numberSlot}
        accessibilityRole="button"
        accessibilityLabel={`افزایش مقدار به ${bottomValue ?? ""}`}
      >
        <AppText style={wheelStyles.mutedNumberText}>
          {bottomValue !== null ? formatNum(bottomValue) : ""}
        </AppText>
      </Pressable>

      {/* Column Sub-label (e.g. sys / سیستولیک, dia / دیاستولیک, pulse / ضربان) */}
      {label ? (
        <AppText style={wheelStyles.columnLabelText}>{label}</AppText>
      ) : null}
    </View>
  );
}

const wheelStyles = StyleSheet.create({
  columnWrapper: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 64,
  },
  numberSlot: {
    height: 34,
    justifyContent: "center",
    alignItems: "center",
  },
  centerSlot: {
    height: 48,
    justifyContent: "center",
    alignItems: "center",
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
    backgroundColor: "#1F2937",
    marginTop: 2,
  },
  columnLabelText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#4B5563",
    marginTop: 6,
    textAlign: "center",
  },
});

export function MeasurementEntryScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation();
  const route =
    useRoute<RouteProp<TodayStackParamList, "Today.MeasurementEntry">>();
  const { occurrenceId, metadata, patientId, localDate } = route.params;

  const targetDateParam = localDate;
  const { data: reminders } = useTodayReminders(patientId, targetDateParam);
  const occurrence = useMemo(
    () => reminders?.find((r) => r.occurrence_id === occurrenceId),
    [reminders, occurrenceId],
  );

  const isCompleted = occurrence ? isOccurrenceDone(occurrence.status) : false;

  const title =
    metadata?.title ||
    metadata?.display_name ||
    metadata?.measurement_name ||
    occurrence?.reminder?.title ||
    "اندازه‌گیری سلامت";

  const rawUnit =
    metadata?.unit_code ||
    metadata?.unitCode ||
    metadata?.unit ||
    occurrence?.reminder?.entity?.unit ||
    "";

  const normalizedTitle = title.toLowerCase();
  const normalizedUnit = rawUnit.toLowerCase();

  const isBloodPressure =
    metadata?.value_type === "compound" ||
    normalizedTitle.includes("فشار") ||
    normalizedTitle.includes("blood pressure") ||
    normalizedTitle.includes("bp") ||
    normalizedUnit === "mmhg" ||
    metadata?.category === "cardiovascular";

  const isDecimal =
    !isBloodPressure &&
    (metadata?.value_type === "decimal" ||
      metadata?.allow_decimals ||
      ["%", "kg", "lb", "°c", "celsius", "cm", "m", "mmol/l"].includes(
        normalizedUnit,
      ) ||
      normalizedTitle.includes("وزن") ||
      normalizedTitle.includes("دما") ||
      normalizedTitle.includes("رتت") ||
      normalizedUnit === "%");

  // State: Blood Pressure values
  const [systolic, setSystolic] = useState(120);
  const [diastolic, setDiastolic] = useState(70);
  const [pulse, setPulse] = useState(65);

  // State: Single Integer value
  const [singleValue, setSingleValue] = useState(
    normalizedUnit === "cal" || normalizedTitle === "کنت" ? 100 : 100,
  );

  // State: Decimal values
  const [decimalInt, setDecimalInt] = useState(
    normalizedTitle.includes("وزن")
      ? 70
      : normalizedTitle.includes("دما")
        ? 37
        : 80,
  );
  const [decimalFraction, setDecimalFraction] = useState(0);

  // Note state & dialog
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
  const { mutateAsync: logMeasurement, isPending } = useLogMeasurement();
  const skipMutation = useSkipOccurrence();
  const snoozeMutation = useSnoozeOccurrence();
  const undoMutation = useUndoOccurrence();

  useEffect(() => {
    if (occurrence?.note) {
      setNote(occurrence.note);
    }
  }, [occurrence?.note]);

  const formattedTimeLabel = useMemo(() => {
    const { hour, minute } = timeValue;
    const isPM = hour >= 12;
    const hour12 = hour % 12 === 0 ? 12 : hour % 12;
    const minuteStr = String(minute).padStart(2, "0");
    const period = isPM ? "بعدازظهر" : "قبل‌ازظهر";
    return `${toPersianDigits(hour12)}:${toPersianDigits(minuteStr)} ${period}`;
  }, [timeValue]);

  const displayUnit = useMemo(() => {
    if (rawUnit) return rawUnit;
    if (isDecimal) return "%";
    return "cal";
  }, [rawUnit, isDecimal]);

  const openNoteDialog = () => {
    setDraftNote(note);
    setNoteModalVisible(true);
  };

  const handleConfirmNote = () => {
    setNote(draftNote.trim());
    setNoteModalVisible(false);
  };

  const handleConfirm = async () => {
    setSaveError(null);
    let components: { component_key: string; value: number }[] = [];

    if (isBloodPressure) {
      components = [
        { component_key: "systolic", value: systolic },
        { component_key: "diastolic", value: diastolic },
        { component_key: "pulse", value: pulse },
      ];
    } else if (isDecimal) {
      const total = Number(
        (decimalInt + decimalFraction / 100).toFixed(2),
      );
      components = [{ component_key: "value", value: total }];
    } else {
      components = [{ component_key: "value", value: singleValue }];
    }

    try {
      await logMeasurement({
        occurrenceId,
        patientId,
        record: {
          measurement_definition_id:
            metadata?.definition_id || metadata?.id || "custom-measurement",
          measurement_plan_id: metadata?.plan_id || metadata?.entity_id,
          source: "REMINDER_CONFIRMED",
          entered_unit_code: rawUnit || (isBloodPressure ? "mmHg" : displayUnit),
          note: note || undefined,
          components,
        },
      });

      celebrate("measurementSaved");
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

  return (
    <Screen contentPadding={0} edges={["top", "bottom"]}>
      {/* Top Header */}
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
          ثبت اندازه‌گیری
        </AppText>

        {isCompleted ? (
          <Pressable
            onPress={() => setUndoModalVisible(true)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="حذف ثبت این نوبت"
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
              onAction={handleConfirm}
              onDismiss={() => setSaveError(null)}
            />
          </View>
        ) : null}

        {/* Measurement Main Card */}
        <View style={styles.cardContainer}>
          {/* Card Header (Icon + Title) */}
          <View style={styles.cardHeaderRow}>
            <View style={styles.metricIconBox}>
              <AppIcon name="Activity" size={20} color="#8D3B2E" />
            </View>
            <AppText variant="bodyLg" weight="bold" style={styles.metricTitleText}>
              {title}
            </AppText>
          </View>

          {/* Wheel Picker Section */}
          <View style={styles.wheelSectionWrapper}>
            {/* Highlight Horizontal Background Bar */}
            <View style={styles.highlightBar} />

            {/* Mode 1: Blood Pressure (3 Columns: sys, dia, pulse) */}
            {isBloodPressure && (
              <View style={styles.wheelsRowBP}>
                <WheelColumn
                  value={systolic}
                  onChange={setSystolic}
                  min={50}
                  max={260}
                  step={1}
                  label="سیستولیک (sys)"
                  underlineWidth={64}
                  disabled={isCompleted || isPending}
                />
                <WheelColumn
                  value={diastolic}
                  onChange={setDiastolic}
                  min={30}
                  max={180}
                  step={1}
                  label="دیاستولیک (dia)"
                  underlineWidth={64}
                  disabled={isCompleted || isPending}
                />
                <WheelColumn
                  value={pulse}
                  onChange={setPulse}
                  min={30}
                  max={220}
                  step={1}
                  label="ضربان (pulse)"
                  underlineWidth={64}
                  disabled={isCompleted || isPending}
                />
              </View>
            )}

            {/* Mode 2: Decimal (Integer . Decimal Unit) */}
            {isDecimal && (
              <View style={styles.wheelsRowDecimal}>
                <WheelColumn
                  value={decimalInt}
                  onChange={setDecimalInt}
                  min={0}
                  max={500}
                  step={1}
                  underlineWidth={60}
                  disabled={isCompleted || isPending}
                />
                <AppText style={styles.dotSeparatorText}>.</AppText>
                <WheelColumn
                  value={decimalFraction}
                  onChange={setDecimalFraction}
                  min={0}
                  max={99}
                  step={1}
                  padZero
                  underlineWidth={60}
                  disabled={isCompleted || isPending}
                />
                <AppText style={styles.unitText}>{displayUnit}</AppText>
              </View>
            )}

            {/* Mode 3: Single Integer + Unit */}
            {!isBloodPressure && !isDecimal && (
              <View style={styles.wheelsRowSingle}>
                <WheelColumn
                  value={singleValue}
                  onChange={setSingleValue}
                  min={0}
                  max={1000}
                  step={1}
                  underlineWidth={70}
                  disabled={isCompleted || isPending}
                />
                <AppText style={styles.unitText}>{displayUnit}</AppText>
              </View>
            )}
          </View>

          {/* + Note Dashed Box */}
          <Pressable
            onPress={openNoteDialog}
            style={styles.dashedNoteBox}
            accessibilityRole="button"
            accessibilityLabel="افزودن یا ویرایش یادداشت"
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
            accessibilityLabel={`تنظیم زمان ثبت، مقدار فعلی: ${formattedTimeLabel}`}
            disabled={isCompleted}
          >
            <AppText style={styles.timeValueText}>{formattedTimeLabel}</AppText>
            <AppIcon name="ChevronDown" size={16} color="#4B5563" />
          </Pressable>
        </View>
      </ScrollView>

      {/* Footer Action Buttons (Only for active occurrences) */}
      {!isCompleted && (
        <View style={styles.footerContainer}>
          {/* Top row: 2 Half-width pill buttons */}
          <View style={styles.secondaryActionRow}>
            <Pressable
              onPress={() => setSkipModalVisible(true)}
              disabled={isPending}
              style={({ pressed }) => [
                styles.halfSecondaryBtn,
                pressed && { opacity: 0.8 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="رد کردن این نوبت"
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

          {/* Bottom row: Full-width vibrant green Confirm button */}
          <Pressable
            onPress={handleConfirm}
            disabled={isPending}
            style={({ pressed }) => [
              styles.confirmPrimaryBtn,
              pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel="تأیید و ثبت اندازه‌گیری"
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
        title="زمان اندازه‌گیری"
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
              یادداشت اندازه‌گیری
            </AppText>
            <AppText variant="captionMd" color="secondary" align="right" style={styles.modalSubtitle}>
              یادداشت خود را وارد کنید (حداکثر ۱۵۰ نویسه):
            </AppText>

            <TextInput
              style={styles.modalTextInput}
              placeholder="مثال: بعد از ۲۰ دقیقه استراحت..."
              placeholderTextColor={theme.colors.text.tertiary}
              value={draftNote}
              onChangeText={setDraftNote}
              multiline
              maxLength={NOTE_MAX_LENGTH}
              autoFocus
              textAlign="right"
            />

            <View style={styles.charCountRow}>
              <AppText variant="captionSm" color="tertiary">
                {`${toPersianDigits(draftNote.length)} / ${toPersianDigits(NOTE_MAX_LENGTH)}`}
              </AppText>
            </View>

            {/* Right-aligned Text Action Buttons (Cancel in red, Confirm in primary) */}
            <View style={styles.modalActionRow}>
              <Pressable
                onPress={() => setNoteModalVisible(false)}
                style={styles.modalTextBtn}
                accessibilityRole="button"
                accessibilityLabel="لغو"
              >
                <AppText variant="bodyMd" weight="bold" style={styles.modalCancelText}>
                  لغو
                </AppText>
              </Pressable>

              <Pressable
                onPress={handleConfirmNote}
                style={styles.modalTextBtn}
                accessibilityRole="button"
                accessibilityLabel="تأیید"
              >
                <AppText variant="bodyMd" weight="bold" style={styles.modalConfirmText}>
                  تأیید
                </AppText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Undo Confirmation Modal */}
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
              لغو ثبت اندازه‌گیری
            </AppText>
            <AppText variant="bodySm" color="secondary" align="right" style={styles.modalSubtitle}>
              آیا از حذف ثبت این نوبت اطمینان دارید؟ وضعیت نوبت به حالت ثبت‌نشده بازمی‌گردد.
            </AppText>

            <View style={styles.modalActionRow}>
              <Pressable
                onPress={() => setUndoModalVisible(false)}
                style={styles.modalTextBtn}
                accessibilityRole="button"
                accessibilityLabel="انصراف"
              >
                <AppText variant="bodyMd" weight="bold" color="secondary">
                  انصراف
                </AppText>
              </Pressable>

              <Pressable
                onPress={handleConfirmUndo}
                style={styles.modalTextBtn}
                accessibilityRole="button"
                accessibilityLabel="حذف ثبت"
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
    closeBtn: {
      padding: theme.spacing.xs,
    },
    trashBtn: {
      padding: theme.spacing.xs,
    },
    headerPlaceholder: {
      width: 32,
    },
    scrollContent: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing[32],
    },
    errorWrap: {
      marginBottom: theme.spacing.md,
    },

    /* Card Box */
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
    metricIconBox: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: "#FEEAE5",
      justifyContent: "center",
      alignItems: "center",
    },
    metricTitleText: {
      fontSize: 17,
      fontWeight: "700",
      color: "#1F2937",
    },

    /* Wheel Section */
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
    wheelsRowBP: {
      flexDirection: "row-reverse",
      justifyContent: "space-around",
      alignItems: "center",
      width: "100%",
    },
    wheelsRowDecimal: {
      flexDirection: "row-reverse",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
      width: "100%",
    },
    wheelsRowSingle: {
      flexDirection: "row-reverse",
      justifyContent: "center",
      alignItems: "center",
      gap: 16,
      width: "100%",
    },
    dotSeparatorText: {
      fontSize: 28,
      fontWeight: "700",
      color: "#1F2937",
      marginHorizontal: 4,
      marginTop: -8,
    },
    unitText: {
      fontSize: 22,
      fontWeight: "700",
      color: "#1F2937",
      marginEnd: 12,
    },

    /* Dashed Note Box */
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

    /* Time Row */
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

    /* Footer Container */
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

    /* Modal Styles */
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
    },
    charCountRow: {
      flexDirection: "row-reverse",
      marginTop: 6,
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
