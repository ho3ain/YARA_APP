import React from "react";
import { View, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Ionicons } from "@expo/vector-icons";
import { ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";
import {
  deviceIs24Hour,
  formatClockTime,
  selectRecordedAt,
  toPersianDigits,
} from "@/src/lib/settings/format";
import { useSettingsStore } from "@/src/app/state/settingsStore";

interface Props {
  item: ReminderOccurrence;
  onPress: () => void;
  onComplete: () => void;
  onSkip: () => void;
  isLoadingAction?: boolean;
  hideActions?: boolean;
}

export function ReminderTimelineItem({ item, onPress, onComplete, onSkip, isLoadingAction, hideActions }: Props) {
  const theme = useAppTheme();
  const clockFormat = useSettingsStore((state) => state.server.clock_format);
  const timePolicy = useSettingsStore((state) => state.server.recorded_time_policy);

  // «مبنای زمان ثبت» (SET-006). A moved or late-recorded dose carries two
  // instants: the plan as it now stands (`override_time`, else `due_at`) and the
  // moment the patient recorded it (`actioned_at`, set by the server). A planned
  // account sees the first, an actual account the second, and the caption says
  // which. `selectRecordedAt` is the single place that decides, so the row, the
  // detail sheet and the offline reminders cannot drift apart.
  const recordTime =
    selectRecordedAt(
      {
        scheduled_at: item.override_time ?? item.due_at,
        taken_at: item.actioned_at ?? undefined,
      },
      timePolicy,
    ) ?? item.due_at;
  const shownTime = recordTime !== (item.override_time ?? item.due_at);

  // The hour the row shows is the *account's* clock format, not the device
  // locale's: a Tehran account opened on a Berlin-configured phone used to read
  // the wrong meridiem for the same dose. `formatClockTime` returns the digits
  // and the marker separately so the existing layout (and its RTL mirroring) is
  // untouched.
  const { time, period } = formatClockTime(recordTime, {
    clockFormat,
    deviceIs24Hour: deviceIs24Hour(),
  });
  const isMeasurement = item.reminder?.entity_type === "measurement_plan";
  const isActivity = item.reminder?.entity_type === "activity_plan";
  const isSymptom = item.reminder?.entity_type === "symptom_plan";
  
  let title = item.reminder?.entity?.custom_name || item.reminder?.entity?.medication?.name || "یادآور";
  
  if (isMeasurement || isActivity || isSymptom) {
    title = item.reminder?.metadata?.title || (isMeasurement ? "ثبت اندازه‌گیری" : isActivity ? "ثبت فعالیت" : "بررسی علائم");
  }

  // Try to parse schedule config for dose, though it's typically in the medication plan or metadata
  const dose = item.override_dose || item.reminder?.schedule_config?.quantity_per_dose || "";

  const isPending = item.status === "DUE" || item.status === "PENDING";
  const isCompleted = item.status === "COMPLETED";
  const isSkipped = item.status === "SKIPPED";
  const isMissed = item.status === "MISSED";

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.container,
        { backgroundColor: theme.colors.background.secondary, borderColor: theme.colors.border.secondary }
      ]}
    >
      <View style={styles.timeLine}>
        <AppText variant="bodyMd" weight="bold" color="primary">{toPersianDigits(time)}{period ? ` ${period}` : ""}</AppText>
        {shownTime ? (
          <AppText variant="captionSm" color="tertiary" align="right">
            زمان ثبت
          </AppText>
        ) : null}
      </View>
      
      <View style={styles.content}>
        <View style={styles.header}>
          <AppText variant="bodyMd" weight="bold" color={isMissed ? "error" : "primary"}>
            {title}
          </AppText>
          {item.note && <Ionicons name="document-text" size={16} color={theme.colors.text.tertiary} />}
        </View>
        
        {!!dose && !isMeasurement && <AppText variant="captionMd" color="secondary">{dose}</AppText>}
        
        <View style={styles.statusRow}>
          {isCompleted && <AppText variant="captionMd" style={{ color: theme.colors.status?.success || 'green' }}>انجام شد</AppText>}
          {isSkipped && <AppText variant="captionMd" color="tertiary">رد شد</AppText>}
          {isMissed && <AppText variant="captionMd" color="error">فراموش شد</AppText>}
          
          {isPending && !hideActions && (
            <View style={styles.actions}>
              {isLoadingAction ? (
                <ActivityIndicator size="small" color={theme.colors.primary} />
              ) : (
                <>
                  <Pressable onPress={onSkip} style={[styles.actionBtn, { backgroundColor: theme.colors.background.primary }]}>
                    <AppText variant="captionMd" color="secondary">رد کردن</AppText>
                  </Pressable>
                  <View style={{ width: 8 }} />
                  <Pressable onPress={onComplete} style={[styles.actionBtn, { backgroundColor: theme.colors.action.primary }]}>
                    <AppText variant="captionMd" color="inverse">{isMeasurement ? "ورود مقدار" : (isActivity ? "ثبت فعالیت" : isSymptom ? "ثبت علائم" : "مصرف کردم")}</AppText>
                  </Pressable>
                </>
              )}
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row-reverse',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  timeLine: {
    width: 60,
    alignItems: 'center',
    borderLeftWidth: 2,
    borderLeftColor: 'rgba(0,0,0,0.05)',
    paddingLeft: 12,
  },
  content: {
    flex: 1,
    paddingRight: 12,
  },
  header: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  statusRow: {
    marginTop: 12,
    flexDirection: 'row-reverse',
    alignItems: 'center',
  },
  actions: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
  },
  actionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  }
});
