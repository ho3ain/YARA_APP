import React, { useEffect, useMemo } from "react";
import {
  useLocalMedicationReminderStore,
  selectLocalMedicationReminders,
} from "@/src/features/reminder/local/localMedicationReminderStore";
import { toPersianDigits } from "@/src/utils/digits";
import { useHubIdentity } from "../hooks";
import { openHubAction } from "../navigation";
import { HubEmpty, HubFailure, HubSkeleton } from "./HubUI";

export function MedicationReminderSection() {
  const { userId } = useHubIdentity();
  const records = useLocalMedicationReminderStore((s) => s.records);
  const hydrated = useLocalMedicationReminderStore((s) => s.hydrated);
  const error = useLocalMedicationReminderStore((s) => s.hydrateError);
  const hydrate = useLocalMedicationReminderStore((s) => s.hydrate);

  useEffect(() => {
    if (userId) void hydrate();
  }, [hydrate, userId]);

  const reminders = useMemo(
    () => selectLocalMedicationReminders(records, userId),
    [records, userId],
  );

  if (userId && !hydrated && !error) return <HubSkeleton count={1} />;

  if (error)
    return (
      <HubFailure
        message="یادآوری‌های این دستگاه دریافت نشدند."
        retry={() => {
          useLocalMedicationReminderStore.setState({
            hydrated: false,
            hydrateError: null,
          });
          void hydrate();
        }}
      />
    );

  return (
    <HubEmpty
      icon="BellRing"
      title={
        reminders.length
          ? `${toPersianDigits(reminders.length)} یادآوری دارویی روی این دستگاه`
          : "زمان مصرف داروهایتان را مدیریت کنید"
      }
      message={
        reminders.length
          ? "برای مشاهده، ویرایش و تنظیم یادآوری وارد درمان شوید."
          : "یادآوری‌های ثبت‌شده را در بخش درمان ببینید یا یادآوری جدید تنظیم کنید."
      }
      label="مدیریت و تنظیم یادآوری"
      onPress={() => openHubAction("reminders")}
    />
  );
}
