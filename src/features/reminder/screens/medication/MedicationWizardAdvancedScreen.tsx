import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Routes } from "@/src/navigation";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { ReminderScreenLayout } from "../../forms/ui/layout/ReminderScreenLayout";
import {
  CYCLIC_TOTAL_DAYS,
  INTERVAL_LIMITS,
  MULTIPLE_TIMES_MAX,
  MULTIPLE_TIMES_MIN,
  PERSIAN_WEEK,
  validateStep3,
} from "../../engine/medicationWizardValidation";
import { useMedicationWizardStore } from "../../state/medicationWizardStore";
import {
  WizardAdvancedKind,
  WizardIntervalUnit,
} from "../../types/medicationWizard.types";

type NavigationProp = NativeStackNavigationProp<
  TreatmentStackParamList,
  typeof Routes.Reminder.Advanced
>;

type ModalKind = "interval" | "multipleTimes" | "cyclic" | null;

/**
 * Step 3 — advanced schedule. Exactly ONE of the four cards is active:
 *  - INTERVAL: every X hours/days/months (X via modal)
 *  - MULTIPLE TIMES DAILY: 3..10 administrations (count via modal)
 *  - SPECIFIC DAYS: 7 weekday boxes in one row (شنبه → جمعه), 1..7
 *  - CYCLIC: ON days + OFF days, sum MUST be 30 (via modal)
 */
export function MedicationWizardAdvancedScreen() {
  const navigation = useNavigation<NavigationProp>();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const { draft, setAdvancedKind, setInterval, setMultipleTimes, setSpecificDays, setCyclic, goToStep } =
    useMedicationWizardStore();

  const [openCard, setOpenCard] = useState<WizardAdvancedKind | null>(
    draft.advancedKind,
  );
  const [modal, setModal] = useState<ModalKind>(null);
  const [numericInput, setNumericInput] = useState("");

  const errors = validateStep3(draft);

  const openNumericModal = (
    kind: Exclude<ModalKind, null>,
    current: number | undefined,
  ) => {
    setNumericInput(current !== undefined ? String(current) : "");
    setModal(kind);
  };

  const confirmNumericModal = () => {
    const value = Number(numericInput);
    if (!Number.isInteger(value)) return;
    if (modal === "interval") {
      const unit = draft.interval?.unit ?? "hour";
      const limits = INTERVAL_LIMITS[unit];
      if (value < limits.min || value > limits.max) return;
      setInterval({ unit, value });
    } else if (modal === "multipleTimes") {
      if (value < MULTIPLE_TIMES_MIN || value > MULTIPLE_TIMES_MAX) return;
      setMultipleTimes({ timesCount: value });
    } else if (modal === "cyclic") {
      // pair entry: first tap sets ON days (OFF derived), second sets OFF
      const onDays = draft.cyclic?.onDays;
      if (onDays === undefined) {
        const offDays = CYCLIC_TOTAL_DAYS - value;
        if (offDays < 1) return;
        setCyclic({ onDays: value, offDays });
      } else {
        const offDays = value;
        if (CYCLIC_TOTAL_DAYS - offDays < 1) return;
        setCyclic({ onDays: CYCLIC_TOTAL_DAYS - offDays, offDays });
      }
    }
    setModal(null);
  };

  const toggleWeekday = (iso: string) => {
    const current = draft.specificDays?.days ?? [];
    const next = current.includes(iso)
      ? current.filter((d) => d !== iso)
      : [...current, iso];
    setSpecificDays({ days: next });
  };

  const handleContinue = () => {
    goToStep(4);
    navigation.navigate(Routes.Reminder.MedicationDetails);
  };

  const card = (
    kind: WizardAdvancedKind,
    title: string,
    body: React.ReactNode,
  ) => (
    <Pressable
      key={kind}
      accessibilityRole="button"
      accessibilityState={{ expanded: openCard === kind }}
      onPress={() => setOpenCard(openCard === kind ? null : kind)}
      style={[
        styles.card,
        draft.advancedKind === kind && styles.cardActive,
      ]}
    >
      <View style={styles.cardHeader}>
        <AppText variant="bodyLg">
          {title}
        </AppText>
        <AppText color="tertiary">{openCard === kind ? "▲" : "▼"}</AppText>
      </View>
      {openCard === kind && <View style={styles.cardBody}>{body}</View>}
    </Pressable>
  );

  const intervalLimits = INTERVAL_LIMITS[draft.interval?.unit ?? "hour"];

  return (
    <ReminderScreenLayout
      onBack={() => navigation.goBack()}
      onSubmit={handleContinue}
      submitLabel="ادامه"
      submitDisabled={Object.keys(errors).length > 0}
    >
      <View style={styles.header}>
        <AppText variant="headingMd">
          برنامه پیشرفته
        </AppText>
        <AppText variant="bodyMd" color="secondary">
          دقیقاً یکی از کارت‌ها را انتخاب و تکمیل کنید
        </AppText>
      </View>

      <View style={styles.list}>
        {card(
          "interval",
          "فاصله زمانی",
          <>
            <View style={styles.unitRow}>
              {(Object.keys(INTERVAL_LIMITS) as WizardIntervalUnit[]).map(
                (unit) => (
                  <Pressable
                    key={unit}
                    onPress={() => {
                      const value = draft.interval?.value;
                      setAdvancedKind("interval");
                      setInterval({
                        unit,
                        value:
                          value &&
                          value >= INTERVAL_LIMITS[unit].min &&
                          value <= INTERVAL_LIMITS[unit].max
                        ? value
                        : INTERVAL_LIMITS[unit].min,
                      });
                    }}
                    style={[
                      styles.unitChip,
                      (draft.interval?.unit ?? "hour") === unit &&
                        styles.unitChipActive,
                    ]}
                  >
                    <AppText>{INTERVAL_LIMITS[unit].unitLabel}</AppText>
                  </Pressable>
                ),
              )}
            </View>
            <Pressable
              style={styles.inputTrigger}
              onPress={() =>
                openNumericModal(
                  "interval",
                  draft.interval?.value,
                )
              }
            >
              <AppText>
                {draft.interval?.value
                  ? `هر ${draft.interval.value} ${intervalLimits.unitLabel}`
                  : "انتخاب فاصله"}
              </AppText>
            </Pressable>
            <AppText variant="bodySm" color="tertiary">
              {intervalLimits.min} تا {intervalLimits.max}{" "}
              {intervalLimits.unitLabel}
            </AppText>
            {errors.interval && (
              <AppText color="error" variant="bodySm">
                {errors.interval}
              </AppText>
            )}
          </>,
        )}

        {card(
          "multipleTimes",
          "چندین بار در روز",
          <>
            <Pressable
              style={styles.inputTrigger}
              onPress={() =>
                openNumericModal("multipleTimes", draft.multipleTimes?.timesCount)
              }
            >
              <AppText>
                {draft.multipleTimes?.timesCount
                  ? `${draft.multipleTimes.timesCount} بار در روز`
                  : "انتخاب تعداد"}
              </AppText>
            </Pressable>
            <AppText variant="bodySm" color="tertiary">
              {MULTIPLE_TIMES_MIN} تا {MULTIPLE_TIMES_MAX} بار در روز —
              ساعت هر بار در مرحله بعد مشخص می‌شود
            </AppText>
            {errors.multiple && (
              <AppText color="error" variant="bodySm">
                {errors.multiple}
              </AppText>
            )}
          </>,
        )}

        {card(
          "specificDays",
          "روزهای مشخص هفته",
          <>
            <View style={styles.weekRow}>
              {PERSIAN_WEEK.map(({ iso, label }) => {
                const selected = (draft.specificDays?.days ?? []).includes(
                  iso,
                );
                return (
                  <Pressable
                    key={iso}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setAdvancedKind("specificDays");
                      toggleWeekday(iso);
                    }}
                    style={[
                      styles.weekBox,
                      selected && styles.weekBoxSelected,
                    ]}
                  >
                    <AppText variant="captionSm">
                      {label.slice(0, 3)}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
            <AppText variant="bodySm" color="tertiary">
              {draft.specificDays?.days.length
                ? `${draft.specificDays.days.length} روز انتخاب شده`
                : "حداقل یک روز"}
            </AppText>
            {errors.days && (
              <AppText color="error" variant="bodySm">
                {errors.days}
              </AppText>
            )}
          </>,
        )}

        {card(
          "cyclic",
          "چرخه‌ای (۳۰ روزه)",
          <>
            <View style={styles.cycleRow}>
              <Pressable
                style={styles.cycleCell}
                onPress={() =>
                  openNumericModal(
                    "cyclic",
                    draft.cyclic?.onDays,
                  )
                }
              >
                <AppText variant="bodySm" color="secondary">
                  روزهای روشن
                </AppText>
                <AppText>
                  {draft.cyclic?.onDays ?? "—"}
                </AppText>
              </Pressable>
              <Pressable
                style={styles.cycleCell}
                onPress={() =>
                  openNumericModal(
                    "cyclic",
                    draft.cyclic?.offDays,
                  )
                }
              >
                <AppText variant="bodySm" color="secondary">
                  روزهای خاموش
                </AppText>
                <AppText>
                  {draft.cyclic?.offDays ?? "—"}
                </AppText>
              </Pressable>
            </View>
            <AppText variant="bodySm" color="tertiary">
              مجموع روشن + خاموش باید دقیقاً {CYCLIC_TOTAL_DAYS} باشد
            </AppText>
            {errors.cyclic && (
              <AppText color="error" variant="bodySm">
                {errors.cyclic}
              </AppText>
            )}
          </>,
        )}
      </View>

      {errors.kind && (
        <AppText color="error" variant="bodySm">
          {errors.kind}
        </AppText>
      )}

      {/* Numeric modal (interval value / multiple count / cyclic days) */}
      <Modal
        visible={modal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setModal(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setModal(null)}
        >
          <Pressable
            style={styles.modalCard}
            onPress={() => undefined}
          >
            <AppText variant="headingSm" style={styles.modalTitle}>
              {modal === "interval" && "فاصله"}
              {modal === "multipleTimes" && "تعداد بار در روز"}
              {modal === "cyclic" &&
                (draft.cyclic?.onDays === undefined
                  ? "روزهای روشن"
                  : "روزهای خاموش")}
            </AppText>
            <TextInput
              style={styles.modalInput}
              keyboardType="number-pad"
              value={numericInput}
              onChangeText={setNumericInput}
              placeholder={
                modal === "cyclic"
                  ? `1 تا ${CYCLIC_TOTAL_DAYS - 1}`
                  : modal === "multipleTimes"
                    ? `${MULTIPLE_TIMES_MIN} تا ${MULTIPLE_TIMES_MAX}`
                    : `1 تا ${intervalLimits.max}`
              }
              placeholderTextColor={theme.colors.text.tertiary}
            />
            <View style={styles.modalActions}>
              <Pressable style={[styles.modalBtn, styles.modalBtnCancel]} onPress={() => setModal(null)}>
                <AppText color="secondary">انصراف</AppText>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, styles.modalBtnConfirm]}
                onPress={confirmNumericModal}
              >
                <AppText color="inverse">
                  تأیید
                </AppText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ReminderScreenLayout>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.md,
    },
    list: {
      gap: theme.spacing.sm,
    },
    card: {
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.lg,
      borderWidth: 1.5,
      borderColor: theme.colors.border.primary,
      padding: theme.spacing.md,
    },
    cardActive: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primarySoft,
    },
    cardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    cardBody: {
      marginTop: theme.spacing.sm,
      gap: theme.spacing.sm,
    },
    unitRow: {
      flexDirection: "row",
      gap: theme.spacing.xs,
    },
    unitChip: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.full ?? 999,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
    },
    unitChipActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    inputTrigger: {
      minHeight: 48,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.background.surface,
    },
    weekRow: {
      flexDirection: "row",
      gap: theme.spacing.xs,
    },
    weekBox: {
      flex: 1,
      aspectRatio: 1,
      borderRadius: theme.radius.sm,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.background.surface,
    },
    weekBoxSelected: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    cycleRow: {
      flexDirection: "row",
      gap: theme.spacing.sm,
    },
    cycleCell: {
      flex: 1,
      alignItems: "center",
      gap: 4,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing.lg,
    },
    modalCard: {
      width: "100%",
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
    },
    modalTitle: {
      color: theme.colors.text.primary,
      textAlign: "center",
    },
    modalInput: {
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      color: theme.colors.text.primary,
      fontSize: 18,
      textAlign: "center",
      backgroundColor: theme.colors.background.surface,
    },
    modalActions: {
      flexDirection: "row",
      gap: theme.spacing.sm,
    },
    modalBtn: {
      flex: 1,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.md,
      alignItems: "center",
      backgroundColor: theme.colors.background.surface,
    },
    modalBtnCancel: {},
    modalBtnConfirm: {
      backgroundColor: theme.colors.action.primary,
    },
  });
