import React, { useLayoutEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from "@react-navigation/native-stack";
import { useQueryClient } from "@tanstack/react-query";

import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { MedicationDetailBox } from "@/src/features/treatment/components/MedicationDetailBox";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useTreatmentPlanStore } from "@/src/features/treatment/state/treatmentPlanStore";
import { useCustomMeasurementStore } from "@/src/features/treatment/state/customMeasurementStore";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { measurementCategoryIcon } from "@/src/features/treatment/utils/catalogSearchPresentation";
import { reminderKeys } from "@/src/features/today/hooks/useReminders";
import { measurementKeys } from "@/src/features/treatment/hooks/useMeasurements";

type MeasurementDetailRouteProp = NativeStackScreenProps<
  TreatmentStackParamList,
  typeof Routes.Treatment.MeasurementDetail
>["route"];

export function MeasurementDetailScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation =
    useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();
  const route = useRoute<MeasurementDetailRouteProp>();
  let queryClient: ReturnType<typeof useQueryClient> | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    queryClient = useQueryClient();
  } catch {
    queryClient = null;
  }

  const itemId = route.params?.itemId;
  const activePerson = useAccountStore((s) => s.activePerson);
  const plans = useTreatmentPlanStore((s) => s.plans);
  const removePlan = useTreatmentPlanStore((s) => s.removePlan);
  const customMeasurements = useCustomMeasurementStore(
    (s) => s.customMeasurements,
  );
  const removeCustomMeasurement = useCustomMeasurementStore(
    (s) => s.removeCustomMeasurement,
  );

  // Hide bottom tab bar
  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({ tabBarStyle: { display: "none" } });
    return () => {
      parent?.setOptions?.({ tabBarStyle: undefined });
    };
  }, [navigation]);

  const targetPlan = useMemo(() => {
    const found = plans.find((p) => p.id === itemId);
    if (found) return found;

    // Check if itemId is a custom measurement
    const custom = customMeasurements.find((cm) => cm.id === itemId);
    if (custom) {
      return {
        id: custom.id,
        sectionId: "measurement" as const,
        title: custom.displayName,
        unitCode: custom.unitCode,
        scheduleLabel: "در صورت نیاز",
        createdAt: custom.createdAt,
      };
    }

    return null;
  }, [plans, customMeasurements, itemId]);

  const [isPaused, setIsPaused] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const title = targetPlan?.title || "شاخص سلامت";
  const unitCode = targetPlan?.unitCode || "%";
  const recipientName =
    activePerson?.type === "self" || !activePerson?.displayName
      ? "من"
      : activePerson.displayName;
  const scheduleText = targetPlan?.scheduleLabel || "روزانه، ۰۸:۰۰ صبح";
  const icon = measurementCategoryIcon(title);

  const editSchedule = () => {
    navigation.navigate(Routes.Reminder.Pattern, {
      targetType: "measurement",
      measurementDetails: {
        displayName: title,
        unitCode,
        isCustom: true,
      },
      recipientId: activePerson?.id || "me",
      recipientName,
    });
  };

  const togglePauseReminder = () => {
    setIsPaused((prev) => !prev);
  };

  const handleDelete = () => {
    Alert.alert(
      "حذف اندازه‌گیری",
      "این شاخص و تمامی یادآورهای آن حذف خواهند شد. آیا مطمئن هستید؟",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "حذف اندازه‌گیری",
          style: "destructive",
          onPress: () => {
            void (async () => {
              setIsBusy(true);
              try {
                if (itemId) {
                  await removePlan(itemId);
                  await removeCustomMeasurement(itemId);
                }
                void queryClient?.invalidateQueries({
                  queryKey: reminderKeys.all,
                });
                void queryClient?.invalidateQueries({
                  queryKey: measurementKeys.all,
                });
                navigation.goBack();
              } catch (e) {
                console.warn("Failed to delete measurement plan", e);
                setIsBusy(false);
              }
            })();
          },
        },
      ],
    );
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <MedicationSelectionHeader
        title="جزئیات اندازه‌گیری"
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Box 1: Measurement Info */}
        <MedicationDetailBox
          icon={icon}
          iconSize={theme.icons.xl}
          iconBackgroundColor={theme.colors.action.primaryFaint}
          title={title}
          subtitle={`واحد: ${unitCode}`}
          box1Recipient={`دریافت‌کننده: ${recipientName}`}
          badgeText={isPaused ? "یادآوری متوقف شده" : undefined}
          testID="measurement-detail-info-box"
        />

        {/* Box 2: Measurement Schedule */}
        <MedicationDetailBox
          icon="AlarmClock"
          iconSize={theme.icons.xl}
          iconBackgroundColor={theme.colors.action.primaryFaint}
          title="برنامه زمان‌بندی"
          subtitle={scheduleText}
          badgeText="برای تغییر برنامه ضربه بزنید"
          onPress={editSchedule}
          testID="measurement-detail-schedule-box"
        />

        {/* Action Controls — Text Buttons */}
        <View style={styles.actionsContainer}>
          <Button
            title={isPaused ? "ادامه یادآوری" : "توقف یادآوری"}
            variant="ghost"
            size="md"
            fullWidth
            rightIcon={isPaused ? "Play" : "Pause"}
            onPress={togglePauseReminder}
            accessibilityLabel={
              isPaused ? "ادامه یادآوری شاخص" : "توقف یادآوری شاخص"
            }
            testID="measurement-toggle-pause-button"
          />

          <Pressable
            onPress={handleDelete}
            disabled={isBusy}
            hitSlop={12}
            role="button"
            accessibilityLabel="حذف شاخص اندازه‌گیری"
            testID="measurement-delete-button"
            style={({ pressed }) => [
              styles.deleteTextButton,
              { opacity: pressed || isBusy ? 0.6 : 1 },
            ]}
          >
            <AppIcon
              name="Trash2"
              size={theme.icons.sm}
              color={theme.colors.status.error}
            />
            <AppText
              variant="labelLg"
              weight="medium"
              style={{ color: theme.colors.status.error }}
            >
              حذف اندازه‌گیری
            </AppText>
          </Pressable>
        </View>
      </ScrollView>
    </Screen>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    scroll: {
      flex: 1,
      backgroundColor: theme.colors.background.primary,
    },
    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.layout.footerClearance + theme.spacing.xxxl,
      gap: theme.spacing.sm,
    },
    actionsContainer: {
      marginTop: theme.spacing.xl,
      gap: theme.spacing.md,
      alignItems: "center",
    },
    deleteTextButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
    },
  });
}
