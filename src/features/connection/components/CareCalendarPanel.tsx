/**
 * CareCalendarPanel — the shared care calendar (user spec Phase 3:
 * «تقویم مشترک، در صورت پشتیبانی»).
 *
 * It aggregates only real, server-authorized feeds for ONE patient:
 * reminder occurrences (`/reminders/history`, gated server-side by the
 * relationship's reminder permissions) and shared care tasks with due
 * dates. If the occurrences feed is denied, the calendar still shows tasks
 * and says plainly that reminders are not visible — it never fabricates a
 * schedule.
 */

import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useQuery } from "@tanstack/react-query";
import { reminderApi } from "@/src/lib/api/endpoints/reminder";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useCareTasks } from "../hooks/useCareTasks";

type AppTheme = ReturnType<typeof useAppTheme>;

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function CareCalendarPanel({ patientId }: { patientId: string }) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const days = useMemo(() => {
    const out: Date[] = [];
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    for (let i = 0; i < 7; i++) {
      out.push(new Date(start.getTime() + i * 86_400_000));
    }
    return out;
  }, []);
  const [selected, setSelected] = useState(() => dayKey(new Date()));

  const range = useMemo(() => {
    const from = days[0].toISOString();
    const to = new Date(days[6].getTime() + 86_400_000).toISOString();
    return { from, to };
  }, [days]);

  const occurrences = useQuery({
    queryKey: ["care-calendar", "occurrences", patientId, range.from],
    queryFn: () => reminderApi.getOccurrenceRange(range.from, range.to, patientId),
    retry: false,
  });
  const tasks = useCareTasks(
    { patient_id: patientId, limit: 100 },
    Boolean(patientId && patientId !== "undefined"),
  );

  const dayOccurrences = (occurrences.data ?? []).filter(
    (o) => dayKey(new Date(o.due_at)) === selected,
  );
  const dayTasks = (tasks.data?.items ?? []).filter(
    (t) => t.due_at && dayKey(new Date(t.due_at)) === selected,
  );

  return (
    <View>
      <AppText variant="headingSm" weight="bold">
        تقویم مشترک مراقبت
      </AppText>
      <AppText variant="bodySm" color="secondary" style={styles.body}>
        یادآورها و وظایف هفت روز پیش رو برای این بیمار، از همان داده‌ای که
        سرور برای رابطهٔ شما مجاز می‌داند.
      </AppText>

      <View style={styles.dayStrip}>
        {days.map((d) => {
          const key = dayKey(d);
          const active = key === selected;
          return (
            <Pressable
              key={key}
              style={[styles.dayChip, active && styles.dayChipActive]}
              onPress={() => setSelected(key)}
            >
              <AppText variant="captionSm" color={active ? "inverse" : "secondary"}>
                {d.toLocaleDateString("fa-IR", { weekday: "short" })}
              </AppText>
              <AppText variant="bodySm" color={active ? "inverse" : "primary"} weight="bold">
                {d.toLocaleDateString("fa-IR", { day: "numeric" })}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {occurrences.isPending || tasks.isPending ? (
        <LoadingState message="در حال بارگذاری تقویم…" />
      ) : (
        <>
          {occurrences.isError ? (
            <AppText variant="bodySm" color="warning" style={styles.body}>
              یادآورهای این بیمار برای شما قابل مشاهده نیست (مجوز مشاهدهٔ
              یادآورها لازم است)؛ وظایف مراقبتی نمایش داده شده‌اند.
            </AppText>
          ) : (
            <>
              <AppText variant="bodyMd" weight="medium" style={styles.section}>
                یادآورها
              </AppText>
              {dayOccurrences.length === 0 ? (
                <AppText variant="bodySm" color="secondary">
                  برای این روز یادآوری نیست.
                </AppText>
              ) : (
                dayOccurrences.map((o) => (
                  <View key={o.occurrence_id} style={styles.row}>
                    <AppText variant="bodyMd">
                      {new Date(o.due_at).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })}
                      {" • "}
                      {o.status === "COMPLETED" ? "انجام‌شده" : o.status === "SKIPPED" ? "ردشده" : o.status === "MISSED" ? "از دست رفته" : "در پیش"}
                    </AppText>
                  </View>
                ))
              )}
            </>
          )}

          <AppText variant="bodyMd" weight="medium" style={styles.section}>
            وظایف مراقبتی
          </AppText>
          {dayTasks.length === 0 ? (
            <AppText variant="bodySm" color="secondary">
              برای این روز وظیفه‌ای با موعد نیست.
            </AppText>
          ) : (
            dayTasks.map((t) => (
              <View key={t.id} style={styles.row}>
                <AppText variant="bodyMd">{t.title}</AppText>
                <AppText variant="captionSm" color="secondary">
                  {t.status === "completed" ? "انجام‌شده" : "باز"}
                </AppText>
              </View>
            ))
          )}
        </>
      )}
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    body: { lineHeight: 22, marginTop: theme.spacing[4] },
    dayStrip: {
      flexDirection: "row",
      gap: theme.spacing[4],
      marginTop: theme.spacing[12],
      marginBottom: theme.spacing[8],
    },
    dayChip: {
      flex: 1,
      alignItems: "center",
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      paddingVertical: theme.spacing[8],
      gap: theme.spacing[2],
    },
    dayChipActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    section: { marginTop: theme.spacing[16], marginBottom: theme.spacing[4] },
    row: {
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      padding: theme.spacing[12],
      marginTop: theme.spacing[8],
      gap: theme.spacing[2],
    },
  });
}
