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
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { activityCategoryIcon } from "@/src/features/treatment/utils/catalogSearchPresentation";
import { reminderKeys } from "@/src/features/today/hooks/useReminders";
import { activityKeys } from "@/src/features/treatment/hooks/useActivities";

type ActivityDetailRouteProp = NativeStackScreenProps<
  TreatmentStackParamList,
  typeof Routes.Treatment.ActivityDetail
>["route"];

export function ActivityDetailScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation =
    useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();
  const route = useRoute<ActivityDetailRouteProp>();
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
    return null;
  }, [plans, itemId]);

  const [isPaused, setIsPaused] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const title = targetPlan?.title || "فعالیت ورزشی";
  const unitCode = targetPlan?.unitCode;
  const recipientName =
    activePerson?.type === "self" || !activePerson?.displayName
      ? "من"
      : activePerson.displayName;
  const scheduleText = targetPlan?.scheduleLabel || "روزانه، ۰۸:۰۰ صبح";
  const icon = activityCategoryIcon(title);

  const editSchedule = () => {
    navigation.navigate(Routes.Reminder.Pattern, {
      targetType: "activity",
      activityDetails: {
        customName: title,
        displayName: title,
        metricType: "completion",
        unitCode: unitCode ?? null,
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
      "حذف فعالیت",
      "این فعالیت و تمامی یادآورهای آن حذف خواهند شد. آیا مطمئن هستید؟",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "حذف فعالیت",
          style: "destructive",
          onPress: () => {
            void (async () => {
              setIsBusy(true);
              try {
                if (itemId) {
                  await removePlan(itemId);
                }
                void queryClient?.invalidateQueries({
                  queryKey: reminderKeys.all,
                });
                void queryClient?.invalidateQueries({
                  queryKey: activityKeys.all,
                });
                navigation.goBack();
              } catch (e) {
                console.warn("Failed to delete activity plan", e);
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
        title="جزئیات فعالیت"
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Box 1: Activity Info */}
        <MedicationDetailBox
          icon={icon}
          iconSize={theme.icons.xl}
          iconBackgroundColor={theme.colors.action.primaryFaint}
          title={title}
          subtitle={unitCode ? `هدف: ${unitCode}` : undefined}
          box1Recipient={`دریافت‌کننده: ${recipientName}`}
          badgeText={isPaused ? "یادآوری متوقف شده" : undefined}
          testID="activity-detail-info-box"
        />

        {/* Box 2: Activity Schedule */}
        <MedicationDetailBox
          icon="AlarmClock"
          iconSize={theme.icons.xl}
          iconBackgroundColor={theme.colors.action.primaryFaint}
          title="برنامه زمان‌بندی"
          subtitle={scheduleText}
          badgeText="برای تغییر برنامه ضربه بزنید"
          onPress={editSchedule}
          testID="activity-detail-schedule-box"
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
              isPaused ? "ادامه یادآوری فعالیت" : "توقف یادآوری فعالیت"
            }
            testID="activity-toggle-pause-button"
          />

          <Pressable
            onPress={handleDelete}
            disabled={isBusy}
            hitSlop={12}
            role="button"
            accessibilityLabel="حذف فعالیت"
            testID="activity-delete-button"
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
              حذف فعالیت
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
