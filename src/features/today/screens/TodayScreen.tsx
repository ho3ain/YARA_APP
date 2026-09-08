import { ErrorState } from "@/src/components/feedback/ErrorState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { Spinner } from "@/src/components/ui/Spinner";
import type { AppTheme } from "@/src/theme/types";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React, { useState } from "react";
import { StyleSheet, View, ScrollView, RefreshControl, Pressable } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { TodayStackParamList } from "@/src/navigation/types";
import { navigationRef } from "@/src/navigation/navigationRef";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { TodayHeader } from "../components/TodayHeader";
import { PersianWeekCalendar } from "../components/PersianWeekCalendar";
import { ReminderTimelineItem } from "../components/ReminderTimelineItem";
import { TodayContentSection } from "@/src/features/content/components/TodayContentSection";

import { useNetInfo } from "@react-native-community/netinfo";
import { useOfflineSync } from "@/src/app/offline/useOfflineSync";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";

import { 
  useTodayReminders, 
  useReminderStreak, 
  useCompleteOccurrence, 
  useSkipOccurrence 
} from "../hooks/useReminders";
import { Routes } from "@/src/navigation";

export function TodayScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<NativeStackNavigationProp<TodayStackParamList, "Today.Home">>();

  useOfflineSync();
  const { isConnected } = useNetInfo();
  const { queue } = useOfflineQueue();

  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showCompleted, setShowCompleted] = useState(false);

  const todayStart = new Date();
  todayStart.setHours(0,0,0,0);
  
  const selectedStart = new Date(selectedDate);
  selectedStart.setHours(0,0,0,0);

  const isToday = selectedStart.getTime() === todayStart.getTime();
  const isFuture = selectedStart.getTime() > todayStart.getTime();
  const isPast = selectedStart.getTime() < todayStart.getTime();

  const dateParam = selectedStart.toISOString().split('T')[0];

  const { data: reminders = [], isLoading, isError, refetch, isRefetching } = useTodayReminders(undefined, dateParam);
  const { data: streakData } = useReminderStreak();

  const completeMutation = useCompleteOccurrence();
  const skipMutation = useSkipOccurrence();

  const handleComplete = (id: string) => {
    const item = reminders.find(r => r.occurrence_id === id);
    if (item?.reminder?.entity_type === "measurement_plan") {
      navigation.navigate(Routes.Today.MeasurementEntry, { occurrenceId: id, metadata: item.reminder.metadata, patientId: item.patient_id });
    } else if (item?.reminder?.entity_type === "activity_plan") {
      if (item.reminder.metadata?.metric_type === "completion") {
         completeMutation.mutate({ id });
      } else {
         navigation.navigate(Routes.Today.ActivityEntry, { occurrenceId: id, metadata: item.reminder.metadata, patientId: item.patient_id, planId: item.reminder.entity_id });
      }
    } else if (item?.reminder?.entity_type === "symptom_plan") {
      navigation.navigate(Routes.Today.SymptomEntry, { occurrenceId: id, metadata: item.reminder.metadata, patientId: item.patient_id, planId: item.reminder.entity_id });
    } else {
      completeMutation.mutate({ id });
    }
  };
  const handleSkip = (id: string) => skipMutation.mutate({ id });

  const pendingReminders = reminders.filter(r => r.status !== "COMPLETED");
  const completedReminders = reminders.filter(r => r.status === "COMPLETED");

  const renderEmptyState = () => {
    if (isLoading) {
      return (
        <View style={styles.center}>
          <Spinner size="large"/>
        </View>
      );
    }
    if (isError) {
      return (
        <ErrorState
          message="خطا در دریافت اطلاعات"
          onRetry={() => refetch()}
          retryLabel="تلاش مجدد"
        />
      );
    }
    if (reminders.length === 0) {
      if (isFuture) {
        return (
          <EmptyState
            icon="Calendar"
            title="برای این روز یادآوری ثبت نشده است"
            message="از بخش درمان می‌توانید برنامه‌های خود را اضافه کنید."
            actionLabel="رفتن به برنامه‌های درمان"
            onAction={() => navigationRef.navigate(Routes.Tabs.Treatment, { screen: Routes.Treatment.Home })}
          />
        );
      }
      if (isPast) {
        return (
          <EmptyState
            icon="Clock"
            title="در این روز یادآوری ثبت نشده بود"
          />
        );
      }
      return (
        <EmptyState
          icon="CircleCheck"
          title="برنامه‌ای برای امروز ندارید"
          message="همه‌چیز انجام شده است. روز خوبی داشته باشید."
        />
      );
    }
    return null;
  };

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <TodayHeader 
        streak={streakData?.currentStreak || 0}
        onPressCalendar={() => navigation.navigate(Routes.Today.Calendar)}
        onPressMessages={() => navigation.navigate(Routes.Today.Messages)}
        onPressProfile={() => navigationRef.navigate(Routes.Tabs.Profile, { screen: Routes.Account.Home })}
      />

      {!isConnected && (
        <View style={[styles.offlineBanner, { backgroundColor: theme.colors.status.warning }]}>
          <AppText variant="captionMd" color="inverse" align="center" weight="medium">
            اتصال اینترنت برقرار نیست؛ اطلاعات ممکن است به‌روز نباشد.
          </AppText>
        </View>
      )}

      {isConnected && queue.length > 0 && (
        <View style={[styles.offlineBanner, { backgroundColor: theme.colors.status.info }]}>
          <AppText variant="captionMd" color="inverse" align="center" weight="medium">
            در حال همگام‌سازی... ({queue.length})
          </AppText>
        </View>
      )}

      <PersianWeekCalendar 
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        onGoToToday={() => setSelectedDate(new Date())}
      />

      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
      >
        {reminders.length === 0 || isLoading || isError ? (
          renderEmptyState()
        ) : (
          <>
            {completedReminders.length > 0 && (
              <View style={styles.completedSection}>
                <Pressable 
                  style={styles.completedHeader} 
                  onPress={() => setShowCompleted(!showCompleted)}
                >
                  <AppText variant="bodyMd" color="secondary">موارد انجام شده ({completedReminders.length})</AppText>
                  <AppIcon name={showCompleted ? "ChevronUp" : "ChevronDown"} size={20} color={theme.colors.text.secondary} />
                </Pressable>
                
                {showCompleted && completedReminders.map(r => (
                  <ReminderTimelineItem
                    key={r.occurrence_id}
                    item={r}
                    onPress={() => navigation.navigate(Routes.Today.ReminderDetail, { occurrenceId: r.occurrence_id })}
                    onComplete={() => handleComplete(r.occurrence_id)}
                    onSkip={() => handleSkip(r.occurrence_id)}
                  />
                ))}
              </View>
            )}

            {pendingReminders.map(r => (
              <ReminderTimelineItem
                key={r.occurrence_id}
                item={r}
                onPress={() => navigation.navigate(Routes.Today.ReminderDetail, { occurrenceId: r.occurrence_id })}
                onComplete={isPast ? () => {} : () => handleComplete(r.occurrence_id)}
                onSkip={isPast ? () => {} : () => handleSkip(r.occurrence_id)}
                isLoadingAction={completeMutation.isPending || skipMutation.isPending}
                hideActions={isPast} // Custom prop to hide buttons on past days
              />
            ))}
          </>
        )}

        {/*
          Personalised content, and only on today's own view: the feed endpoint has no date
          parameter, so showing it under another day would imply the backend chose articles
          for a date it was never asked about. It sits below the day's reminders, and it
          disappears by itself when the backend has nothing — Today stays a utility first.
        */}
        {isToday ? <TodayContentSection /> : null}
      </ScrollView>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    scrollContent: { padding: theme.spacing.lg, flexGrow: 1 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    ctaBtn: { marginTop: theme.spacing.xxl, paddingVertical: theme.spacing.md, paddingHorizontal: theme.spacing.xxl, borderRadius: theme.radius.md },
    completedSection: { marginBottom: theme.spacing.lg },
    completedHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', paddingVertical: theme.spacing.md, paddingHorizontal: theme.spacing.sm },
    offlineBanner: { paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.lg }
  });
