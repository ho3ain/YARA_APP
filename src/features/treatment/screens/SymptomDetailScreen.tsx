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
import { reminderKeys } from "@/src/features/today/hooks/useReminders";

type SymptomDetailRouteProp = NativeStackScreenProps<
  TreatmentStackParamList,
  typeof Routes.Treatment.SymptomDetail
>["route"];

export function SymptomDetailScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation =
    useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();
  const route = useRoute<SymptomDetailRouteProp>();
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

  const title = targetPlan?.title || "ثبت علائم و حال روحی";
  const recipientName =
    activePerson?.type === "self" || !activePerson?.displayName
      ? "من"
      : activePerson.displayName;
  const scheduleText = targetPlan?.scheduleLabel || "روزانه، ۰۸:۰۰ صبح";

  const editSchedule = () => {
    navigation.navigate(Routes.Reminder.Pattern, {
      targetType: "symptom",
      symptomDetails: {
        customName: title,
        displayName: title,
        metricType: "completion",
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
      "حذف علائم و حال روحی",
      "این برنامه و تمامی یادآورهای آن حذف خواهند شد. آیا مطمئن هستید؟",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "حذف برنامه",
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
                navigation.goBack();
              } catch (e) {
                console.warn("Failed to delete symptom plan", e);
                setIsBusy(false);
              }
            })();
          },
        },
      ],
      { cancelable: true },
    );
  };

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader
        title="علائم و حال روحی"
        subtitle={title}
        onBack={() => navigation.goBack()}
        showDone={false}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <MedicationDetailBox
          title={title}
          subtitle={`برنامهٔ ثبت برای: ${recipientName}`}
          icon="Smile"
        />

        {/* Schedule & Reminder Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Pressable
              onPress={editSchedule}
              style={styles.editBtn}
              accessibilityRole="button"
              accessibilityLabel="ویرایش زمان‌بندی"
            >
              <AppIcon
                name="Pencil"
                size={16}
                color={theme.colors.action.primary}
              />
              <AppText
                variant="bodySm"
                weight="bold"
                color="primary"
                style={{ color: theme.colors.action.primary }}
              >
                ویرایش
              </AppText>
            </Pressable>

            <AppText variant="headingSm" weight="bold" color="primary">
              زمان‌بندی و یادآور
            </AppText>
          </View>

          <View style={styles.divider} />

          <View style={styles.scheduleRow}>
            <View style={styles.scheduleInfo}>
              <AppText variant="bodyMd" weight="bold" color="primary">
                {scheduleText}
              </AppText>
              <AppText variant="captionMd" color="secondary">
                یادآوری از طریق اعلان گوشی
              </AppText>
            </View>
            <View style={styles.clockCircle}>
              <AppIcon
                name="Clock"
                size={20}
                color={theme.colors.action.primary}
              />
            </View>
          </View>

          <View style={styles.divider} />

          {/* Pause / Resume Toggle Row */}
          <Pressable
            onPress={togglePauseReminder}
            style={styles.toggleRow}
            accessibilityRole="button"
          >
            <AppIcon
              name={isPaused ? "Play" : "Pause"}
              size={18}
              color={theme.colors.text.secondary}
            />
            <AppText variant="bodyMd" weight="medium" color="secondary">
              {isPaused ? "فعال‌سازی مجدد یادآور" : "توقف موقت یادآور"}
            </AppText>
          </Pressable>
        </View>

        {/* Delete button */}
        <Button
          title="حذف از برنامه درمان"
          variant="outline"
          size="lg"
          onPress={handleDelete}
          loading={isBusy}
          style={styles.deleteBtn}
          textStyle={{ color: theme.colors.status.error }}
        />
      </ScrollView>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    scroll: {
      padding: theme.spacing.lg,
      gap: theme.spacing.lg,
      paddingBottom: theme.spacing[32],
    },
    card: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 6,
      elevation: 2,
    },
    cardHeader: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    editBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      backgroundColor: theme.colors.action.primaryFaint,
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.border.secondary,
    },
    scheduleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 4,
    },
    scheduleInfo: {
      alignItems: "flex-end",
      gap: 2,
    },
    clockCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: theme.colors.action.primaryFaint,
      justifyContent: "center",
      alignItems: "center",
    },
    toggleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      paddingVertical: 4,
    },
    deleteBtn: {
      marginTop: theme.spacing.md,
      borderColor: theme.colors.status.error,
    },
  });
