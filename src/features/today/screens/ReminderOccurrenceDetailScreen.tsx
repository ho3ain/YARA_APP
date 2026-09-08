import { Spinner } from "@/src/components/ui/Spinner";
import type { AppTheme } from "@/src/theme/types";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React, { useState } from "react";
import { View, StyleSheet, TextInput, Pressable, Alert } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useTodayReminders, useUpdateOccurrence } from "../hooks/useReminders";
import {
  deviceIs24Hour,
  formatClockTime,
  selectRecordedAt,
  toPersianDigits,
} from "@/src/lib/settings/format";
import { useSettingsStore } from "@/src/app/state/settingsStore";

export function ReminderOccurrenceDetailScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation();
  const route = useRoute<any>();
  const { occurrenceId } = route.params;

  const { data: reminders } = useTodayReminders(); // should probably fetch from cache
  const occurrence = reminders?.find(r => r.occurrence_id === occurrenceId);

  const [note, setNote] = useState(occurrence?.note || occurrence?.action_reason || "");
  const [dose, setDose] = useState(occurrence?.override_dose || "");
  const clockFormat = useSettingsStore((state) => state.server.clock_format);
  const timePolicy = useSettingsStore((state) => state.server.recorded_time_policy);

  // Two different instants live in this sheet and they must not be confused.
  // The field the patient edits is the plan (a moved dose defaults to where it
  // was moved to), while the readable line underneath follows the account's
  // «مبنای زمان ثبت»: a planned account sees that plan hour, an actual account
  // sees the moment the dose was recorded (`actioned_at`, set by the server).
  const planTime = occurrence?.override_time ?? occurrence?.due_at;
  const recordTime = occurrence
    ? selectRecordedAt(
        {
          scheduled_at: planTime,
          taken_at: occurrence.actioned_at ?? undefined,
        },
        timePolicy,
      ) ?? planTime
    : undefined;
  // The field edits a 24-hour value because that is what the parser below
  // accepts; what the user is *shown* as the readable form is their own clock
  // format — previously this read `toLocaleTimeString('fa-IR')`, i.e. the device
  // locale, which ignored the setting entirely.
  const [time, setTime] = useState(() => {
    if (!planTime) return "";
    const date = new Date(planTime);
    if (Number.isNaN(date.getTime())) return "";
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  });
  const readableTime = recordTime
    ? formatClockTime(recordTime, {
        clockFormat,
        deviceIs24Hour: deviceIs24Hour(),
      })
    : null;

  const updateMutation = useUpdateOccurrence();

  if (!occurrence) {
    return (
      <Screen contentPadding={0} edges={["top"]}>
        <LoadingState />
      </Screen>
    );
  }

  const handleSave = () => {
    if (note.length > 150) {
      Alert.alert("خطا", "طول یادداشت نمی‌تواند بیشتر از 150 کاراکتر باشد");
      return;
    }

    let parsedTime = undefined;
    if (time.match(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)) {
      const [h, m] = time.split(':');
      // Editing starts from the instant the row is actually about, so an
      // "actual"-time account does not overwrite its own record time with a
      // shifted version of the scheduled one.
      const d = new Date(recordTime ?? occurrence.due_at);
      d.setHours(parseInt(h, 10), parseInt(m, 10), 0, 0);
      parsedTime = d.toISOString();
    } else if (time) {
      Alert.alert("خطا", "فرمت زمان نامعتبر است (ساعت:دقیقه)");
      return;
    }

    updateMutation.mutate(
      {
        id: occurrenceId,
        payload: {
          note,
          override_dose: dose,
          override_time: parsedTime
        }
      },
      {
        onSuccess: () => navigation.goBack(),
        onError: () => Alert.alert("خطا", "ذخیره تغییرات با مشکل مواجه شد")
      }
    );
  };

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="بستن">
          <AppIcon name="X" size={24} color={theme.colors.text.primary} />
        </Pressable>
        <AppText variant="headingMd" weight="bold">ویرایش یادآور</AppText>
        <Pressable onPress={handleSave} disabled={updateMutation.isPending}>
          {updateMutation.isPending ? (
            <Spinner />
          ) : (
            <AppText variant="bodyMd" weight="bold" color="primary">ذخیره</AppText>
          )}
        </Pressable>
      </View>

      <View style={styles.content}>
        <AppText variant="bodyMd" weight="bold" style={styles.label}>زمان مصرف</AppText>
        <TextInput
          style={[styles.input, { backgroundColor: theme.colors.background.secondary, color: theme.colors.text.primary, height: 48, minHeight: 48, marginBottom: theme.spacing.xxl, textAlign: 'center' }]}
          placeholder="HH:mm"
          placeholderTextColor={theme.colors.text.tertiary}
          value={time}
          onChangeText={setTime}
          keyboardType="numbers-and-punctuation"
        />
        {readableTime ? (
          <AppText
            variant="captionMd"
            color="tertiary"
            align="center"
            style={{ marginTop: -18, marginBottom: theme.spacing.md }}
          >
            {`نمایش در برنامه: ${toPersianDigits(readableTime.time)}${readableTime.period ? ` ${readableTime.period}` : ""}`}
            {timePolicy === "actual"
              ? " · بر پایهٔ زمان ثبت"
              : " · بر پایهٔ زمان برنامه‌ریزی"}
          </AppText>
        ) : null}

        <AppText variant="bodyMd" weight="bold" style={styles.label}>مقدار مصرف</AppText>
        <TextInput
          style={[styles.input, { backgroundColor: theme.colors.background.secondary, color: theme.colors.text.primary, height: 48, minHeight: 48, marginBottom: theme.spacing.xxl }]}
          placeholder="مثلاً: ۱ قرص"
          placeholderTextColor={theme.colors.text.tertiary}
          value={dose}
          onChangeText={setDose}
        />

        <AppText variant="bodyMd" weight="bold" style={styles.label}>یادداشت</AppText>
        <TextInput
          style={[
            styles.input, 
            { 
              backgroundColor: theme.colors.background.secondary,
              color: theme.colors.text.primary,
              borderColor: note.length > 150 ? theme.colors.status?.error : theme.colors.border.secondary
            }
          ]}
          multiline
          textAlignVertical="top"
          placeholder="یادداشت خود را بنویسید..."
          placeholderTextColor={theme.colors.text.tertiary}
          value={note}
          onChangeText={setNote}
        />
        <AppText 
          variant="captionSm" 
          color={note.length > 150 ? "error" : "tertiary"} 
          align="left"
          style={{ marginTop: theme.spacing.xs }}
        >
          {note.length} / 150
        </AppText>
      </View>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row-reverse',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: theme.spacing.lg,
      borderBottomWidth: 1,
      borderBottomColor: 'rgba(0,0,0,0.05)'
    },
    iconBtn: { padding: theme.spacing.xs },
    content: { padding: theme.spacing.lg },
    label: { marginBottom: theme.spacing.sm, textAlign: 'right' },
    input: {
      borderWidth: 1,
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      textAlign: 'right',
      fontFamily: 'IRANSansX', // or proper theme font
      minHeight: 100,
    }
  });
