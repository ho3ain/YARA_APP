import { useRoute } from "@react-navigation/native";
import React, { useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import {
  CalendarPickerModal,
  DateSelectionField,
  MedicationReminderFormLayout,
  ReminderDosePickerModal,
  ReminderDoseTimeSection,
  ReminderTimePickerModal,
} from "@/src/features/treatment/components/reminder";

import { CalendarDateValue } from "@/src/features/treatment/types/calendar";
import {
  ActiveReminderPicker,
  MedicationReminderDetailsFormValue,
  ReminderFrequencyType,
} from "@/src/features/treatment/types/medicationReminderDetails";
import { TimeValue } from "@/src/features/treatment/types/timePicker";

import {
  buildMedicationReminderDetailsPayload,
  formatReminderDate,
  getDefaultDoseValue,
  isMedicationReminderDetailsValid,
  validateMedicationReminderDetails,
} from "@/src/features/treatment/utils/medicationReminderDetails";

type MedicationReminderDetailsRouteParams = {
  medicationName?: string;
};

type MedicationReminderDetailsScreenProps = {
  frequencyType: ReminderFrequencyType;
  medicationName?: string;
  medicationUnitLabel?: string;
  initialValue?: Partial<MedicationReminderDetailsFormValue>;
  onSubmit?: (
    payload: ReturnType<typeof buildMedicationReminderDetailsPayload>,
  ) => void;
};

export function MedicationReminderDetailsScreen({
  frequencyType,
  medicationName: medicationNameProp,
  medicationUnitLabel = "قرص",
  initialValue,
  onSubmit,
}: MedicationReminderDetailsScreenProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const route = useRoute();

  const routeParams =
    (route.params as MedicationReminderDetailsRouteParams | undefined) ?? {};

  const medicationName = medicationNameProp ?? routeParams.medicationName;

  const [activePicker, setActivePicker] = useState<ActiveReminderPicker>(null);
  const [showErrors, setShowErrors] = useState(false);

  const [formValue, setFormValue] =
    useState<MedicationReminderDetailsFormValue>({
      frequencyType,
      startDate: initialValue?.startDate ?? null,
      firstEntry: {
        time: initialValue?.firstEntry?.time ?? null,
        dose: initialValue?.firstEntry?.dose ?? null,
      },
      secondEntry:
        frequencyType === "twice_daily"
          ? {
              time: initialValue?.secondEntry?.time ?? null,
              dose: initialValue?.secondEntry?.dose ?? null,
            }
          : null,
    });

  const errors = useMemo(() => {
    return showErrors ? validateMedicationReminderDetails(formValue) : {};
  }, [formValue, showErrors]);

  const allValidationErrors = useMemo(() => {
    return validateMedicationReminderDetails(formValue);
  }, [formValue]);

  const isFormValid = useMemo(() => {
    return isMedicationReminderDetailsValid(formValue);
  }, [formValue]);

  const startDateValueText = useMemo(() => {
    return formatReminderDate(formValue.startDate) || undefined;
  }, [formValue.startDate]);

  const errorMessages = useMemo(() => {
    return Object.values(errors).filter(Boolean);
  }, [errors]);

  const isDateModalVisible = activePicker === "start_date";
  const isFirstTimeModalVisible = activePicker === "first_time";
  const isSecondTimeModalVisible = activePicker === "second_time";
  const isFirstDoseModalVisible = activePicker === "first_dose";
  const isSecondDoseModalVisible = activePicker === "second_dose";

  const handleSubmit = () => {
    setShowErrors(true);

    const payload = buildMedicationReminderDetailsPayload(formValue);

    if (!payload) {
      return;
    }

    if (onSubmit) {
      onSubmit(payload);
      return;
    }

    Alert.alert("فرم آماده است", JSON.stringify(payload, null, 2));
  };

  return (
    <>
      <MedicationReminderFormLayout>
        <ScrollView
          contentContainerStyle={styles.contentContainer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            {medicationName ? (
              <AppText
                variant="titleMd"
                color="primary"
                style={styles.medicationName}
              >
                {medicationName}
              </AppText>
            ) : null}

            <AppText
              variant="bodyMd"
              color="secondary"
              style={styles.headerText}
            >
              {frequencyType === "once_daily"
                ? "تاریخ شروع، زمان مصرف و دوز دارو را برای نوبت روزانه مشخص کنید."
                : "تاریخ شروع، زمان و دوز هر دو نوبت مصرف دارو را مشخص کنید."}
            </AppText>
          </View>

          {showErrors && errorMessages.length > 0 ? (
            <View style={styles.errorSummary}>
              <AppText variant="labelMd" color="danger">
                لطفاً موارد زیر را تکمیل یا اصلاح کنید:
              </AppText>

              <View style={styles.errorList}>
                {errorMessages.map((message, index) => (
                  <AppText
                    key={`${message}-${index}`}
                    variant="bodySm"
                    color="danger"
                  >
                    • {message}
                  </AppText>
                ))}
              </View>
            </View>
          ) : null}

          <DateSelectionField
            label=""
            value={startDateValueText}
            placeholder="انتخاب تاریخ شروع"
            errorText={errors.startDate}
            hintText="از این تاریخ یادآوری دارو شروع می‌شود."
            onPress={() => setActivePicker("start_date")}
          />

          <ReminderDoseTimeSection
            title=""
            timeValue={formValue.firstEntry.time}
            doseValue={formValue.firstEntry.dose}
            timeErrorText={errors.firstTime}
            doseErrorText={errors.firstDose}
            timeHintText="زمان مصرف نوبت اول را انتخاب کنید."
            doseHintText={`مقدار مصرف هر نوبت بر حسب ${medicationUnitLabel}.`}
            onPressTime={() => setActivePicker("first_time")}
            onPressDose={() => setActivePicker("first_dose")}
          />

          {frequencyType === "twice_daily" ? (
            <ReminderDoseTimeSection
              title=""
              timeValue={formValue.secondEntry?.time ?? null}
              doseValue={formValue.secondEntry?.dose ?? null}
              unitLabel={medicationUnitLabel}
              timeErrorText={errors.secondTime}
              doseErrorText={errors.secondDose}
              timeHintText="زمان نوبت دوم باید بعد از نوبت اول باشد."
              doseHintText={`مقدار مصرف هر نوبت بر حسب ${medicationUnitLabel}.`}
              onPressTime={() => setActivePicker("second_time")}
              onPressDose={() => setActivePicker("second_dose")}
            />
          ) : null}

          <View style={styles.footerSpacer} />
        </ScrollView>

        <View style={styles.submitContainer}>
          <Button
            title="ادامه"
            onPress={handleSubmit}
            disabled={!isFormValid}
          />
        </View>
      </MedicationReminderFormLayout>

      <CalendarPickerModal
        visible={isDateModalVisible}
        value={formValue.startDate ?? undefined}
        onCancel={() => setActivePicker(null)}
        onConfirm={(value: CalendarDateValue) => {
          setFormValue((prev) => ({
            ...prev,
            startDate: value,
          }));
          setActivePicker(null);
        }}
      />

      <ReminderTimePickerModal
        visible={isFirstTimeModalVisible}
        value={formValue.firstEntry.time ?? undefined}
        onCancel={() => setActivePicker(null)}
        onConfirm={(value: TimeValue) => {
          setFormValue((prev) => ({
            ...prev,
            firstEntry: {
              ...prev.firstEntry,
              time: value,
            },
          }));

          setShowErrors(false);
          setActivePicker(null);
        }}
      />

      <ReminderTimePickerModal
        visible={isSecondTimeModalVisible}
        value={formValue.secondEntry?.time ?? undefined}
        onCancel={() => setActivePicker(null)}
        onConfirm={(value: TimeValue) => {
          setFormValue((prev) => ({
            ...prev,
            secondEntry: prev.secondEntry
              ? {
                  ...prev.secondEntry,
                  time: value,
                }
              : {
                  time: value,
                  dose: null,
                },
          }));

          setShowErrors(false);
          setActivePicker(null);
        }}
      />

      <ReminderDosePickerModal
        visible={isFirstDoseModalVisible}
        value={getDefaultDoseValue(formValue.firstEntry.dose)}
        minValue={1}
        onCancel={() => setActivePicker(null)}
        onConfirm={(value: number) => {
          setFormValue((prev) => ({
            ...prev,
            firstEntry: {
              ...prev.firstEntry,
              dose: value,
            },
          }));

          setShowErrors(false);
          setActivePicker(null);
        }}
      />

      <ReminderDosePickerModal
        visible={isSecondDoseModalVisible}
        value={getDefaultDoseValue(formValue.secondEntry?.dose)}
        minValue={1}
        onCancel={() => setActivePicker(null)}
        onConfirm={(value: number) => {
          setFormValue((prev) => ({
            ...prev,
            secondEntry: prev.secondEntry
              ? {
                  ...prev.secondEntry,
                  dose: value,
                }
              : {
                  time: null,
                  dose: value,
                },
          }));

          setShowErrors(false);
          setActivePicker(null);
        }}
      />
    </>
  );
}

const createStyles = (theme: AppTheme) => {
  const errorColors = theme?.colors?.status ?? {
    errorSoft: "#FEF2F2",
    error: "#EF4444",
  };

  return StyleSheet.create({
    contentContainer: {
      paddingBottom: theme.spacing.xxl,
      gap: theme.spacing.lg,
      flexGrow: 1,
    },

    header: {
      gap: theme.spacing.sm,
    },

    medicationName: {
      textAlign: "right",
      writingDirection: "rtl",
    },

    headerText: {
      lineHeight: 24,
      direction: "rtl",
      fontSize: 18,
    },

    errorSummary: {
      borderRadius: theme.radius.xl,
      padding: theme.spacing.md,
      backgroundColor: errorColors.errorSoft,
      borderColor: errorColors.error,
      borderWidth: 1,
      gap: theme.spacing.sm,
    },

    errorList: {
      gap: theme.spacing.xs,
    },

    submitContainer: {
      paddingTop: theme.spacing.md,
    },

    footerSpacer: {
      height: theme.spacing.xl,
    },
  });
};

export default MedicationReminderDetailsScreen;
