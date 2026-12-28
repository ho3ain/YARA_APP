/**
 * Phase 4 & 5 Consultation Appointment Notification & Reminder Service for YARA_APP.
 *
 * Integrates directly into YARA's native notification and reminder infrastructure:
 * 1. Booking Confirmation Notification (اعلان تأیید رزرو نوبت)
 * 2. Day-before Reminder (یادآور ۲۴ ساعت قبل از نوبت)
 * 3. Approaching Time Reminder (یادآور ۳۰ دقیقه قبل از نوبت)
 * 4. Reschedule Notification (اعلان تغییر زمان نوبت)
 * 5. Cancellation & Refund Notification (اعلان لغو نوبت و عودت وجه به کیف پول)
 * 6. Waitlist Slot Release Notification (اعلان باز شدن ظرفیت لیست انتظار)
 * 7. Intake Questionnaire Reminder (یادآور تکمیل پرسشنامه پیش از ویزیت)
 *
 * Adheres strictly to Lock-Screen Privacy and HIPAA/PHI protection:
 * No clinical diagnoses or sensitive health findings appear on lock screen notifications.
 */

import { areLocalNotificationsActive, loadNotificationsModule } from "@/src/lib/settings/notificationsRuntime";
import { REMINDER_CHANNEL_ID } from "@/src/lib/settings/notificationChannel";

export type AppointmentNotificationEventType =
  | "BOOKING_CONFIRMED"
  | "DAY_BEFORE_REMINDER"
  | "APPROACHING_TIME_REMINDER"
  | "RESCHEDULE_CONFIRMED"
  | "CANCELLATION_AND_REFUND"
  | "WAITLIST_SLOT_RELEASE"
  | "INTAKE_QUESTIONNAIRE_REMINDER";

export interface AppointmentNotificationData {
  bookingId: string;
  bookingNumber: string;
  doctorName: string;
  serviceTitle: string;
  persianDate: string;
  time: string;
  startsAtIso: string;
  isOnline?: boolean;
}

export interface PreparedNotificationMessage {
  title: string;
  body: string;
  lockScreenSummary: string; // Privacy-safe text with zero PHI
  sound: boolean;
  priority: "HIGH" | "MAX";
}

/**
 * Generates privacy-preserving notification templates for each lifecycle event.
 */
export function buildAppointmentNotificationContent(
  eventType: AppointmentNotificationEventType,
  data: AppointmentNotificationData,
): PreparedNotificationMessage {
  switch (eventType) {
    case "BOOKING_CONFIRMED":
      return {
        title: "تأیید نوبت ویزیت سلامت یارا",
        body: `نوبت ویزیت شما با ${data.doctorName} برای تاریخ ${data.persianDate} ساعت ${data.time} با موفقیت ثبت و تأیید شد.`,
        lockScreenSummary: "نوبت شما در سامانه جامع سلامت یارا با موفقیت ثبت شد.",
        sound: true,
        priority: "HIGH",
      };

    case "DAY_BEFORE_REMINDER":
      return {
        title: "یادآوری نوبت ویزیت فردا",
        body: `یادآوری: نوبت ویزیت شما با ${data.doctorName} فردا ساعت ${data.time} برگزار می‌شود.`,
        lockScreenSummary: "یادآوری: شما فردا یک نوبت ثبت‌شده در سامانه سلامت یارا دارید.",
        sound: true,
        priority: "HIGH",
      };

    case "APPROACHING_TIME_REMINDER":
      return {
        title: "نزدیک شدن به زمان نوبت",
        body: `نوبت ویزیت شما با ${data.doctorName} تا ۳۰ دقیقه دیگر آغاز خواهد شد؛ لطفاً آماده باشید.`,
        lockScreenSummary: "نوبت شما تا ۳۰ دقیقه دیگر آغاز خواهد شد.",
        sound: true,
        priority: "MAX",
      };

    case "RESCHEDULE_CONFIRMED":
      return {
        title: "تغییر زمان نوبت ویزیت",
        body: `زمان نوبت ویزیت شما با موفقیت به ${data.persianDate} ساعت ${data.time} تغییر یافت.`,
        lockScreenSummary: "زمان نوبت شما در سامانه سلامت یارا تغییر یافت.",
        sound: true,
        priority: "HIGH",
      };

    case "CANCELLATION_AND_REFUND":
      return {
        title: "لغو نوبت و عودت وجه",
        body: "نوبت ویزیت شما لغو گردید و مبلغ پرداختی به صورت ۱۰۰٪ به کیف پول سلامت شما عودت داده شد.",
        lockScreenSummary: "نوبت شما لغو شد و وجه به کیف پول سلامت عودت گردید.",
        sound: true,
        priority: "HIGH",
      };

    case "WAITLIST_SLOT_RELEASE":
      return {
        title: "آزاد شدن ظرفیت جدید نوبت",
        body: `یک نوبت ویزیت جدید با ${data.doctorName} آزاد شد. جهت رزرو سریع به اپلیکیشن یارا مراجعه نمایید.`,
        lockScreenSummary: "یک ظرفیت نوبت جدید برای شما باز شد.",
        sound: true,
        priority: "HIGH",
      };

    case "INTAKE_QUESTIONNAIRE_REMINDER":
      return {
        title: "تکمیل پرسشنامه پیش از ویزیت",
        body: "جهت بررسی دقیق‌تر پزشک و تسریع در روند درمان، لطفاً پرسشنامه پیش از ویزیت خود را تکمیل فرمایید.",
        lockScreenSummary: "لطفاً پرسشنامه پیش از ویزیت خود را تکمیل فرمایید.",
        sound: false,
        priority: "HIGH",
      };
  }
}

/**
 * Schedules local notifications and reminders for a confirmed booking.
 */
export async function scheduleBookingReminders(
  data: AppointmentNotificationData,
  options: {
    enable24hReminder?: boolean;
    enable30mReminder?: boolean;
    enableIntakeReminder?: boolean;
  } = {
    enable24hReminder: true,
    enable30mReminder: true,
    enableIntakeReminder: true,
  },
): Promise<{ scheduledCount: number; errors: string[] }> {
  if (!areLocalNotificationsActive()) {
    return { scheduledCount: 0, errors: [] };
  }

  const errors: string[] = [];
  let count = 0;

  try {
    const Notifications = loadNotificationsModule();
    const startsAtMs = new Date(data.startsAtIso).getTime();
    const nowMs = Date.now();

    // 1. Immediate confirmation notification
    const confirmContent = buildAppointmentNotificationContent("BOOKING_CONFIRMED", data);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: confirmContent.title,
        body: confirmContent.body,
        data: { bookingId: data.bookingId, eventType: "BOOKING_CONFIRMED" },
      },
      trigger: {
        channelId: REMINDER_CHANNEL_ID,
        date: new Date(nowMs + 1000),
      },
    });
    count++;

    // 2. 24-hour reminder before appointment
    if (options.enable24hReminder) {
      const reminder24hMs = startsAtMs - 24 * 60 * 60 * 1000;
      if (reminder24hMs > nowMs) {
        const dayBeforeContent = buildAppointmentNotificationContent("DAY_BEFORE_REMINDER", data);
        await Notifications.scheduleNotificationAsync({
          content: {
            title: dayBeforeContent.title,
            body: dayBeforeContent.body,
            data: { bookingId: data.bookingId, eventType: "DAY_BEFORE_REMINDER" },
          },
          trigger: {
            channelId: REMINDER_CHANNEL_ID,
            date: new Date(reminder24hMs),
          },
        });
        count++;
      }
    }

    // 3. 30-minute approaching time reminder
    if (options.enable30mReminder) {
      const reminder30mMs = startsAtMs - 30 * 60 * 1000;
      if (reminder30mMs > nowMs) {
        const nearTimeContent = buildAppointmentNotificationContent("APPROACHING_TIME_REMINDER", data);
        await Notifications.scheduleNotificationAsync({
          content: {
            title: nearTimeContent.title,
            body: nearTimeContent.body,
            data: { bookingId: data.bookingId, eventType: "APPROACHING_TIME_REMINDER" },
          },
          trigger: {
            channelId: REMINDER_CHANNEL_ID,
            date: new Date(reminder30mMs),
          },
        });
        count++;
      }
    }

    // 4. Intake questionnaire reminder (2 hours after booking if appointment is in future)
    if (options.enableIntakeReminder) {
      const intakeTimeMs = Math.min(nowMs + 2 * 60 * 60 * 1000, startsAtMs - 2 * 60 * 60 * 1000);
      if (intakeTimeMs > nowMs) {
        const intakeContent = buildAppointmentNotificationContent("INTAKE_QUESTIONNAIRE_REMINDER", data);
        await Notifications.scheduleNotificationAsync({
          content: {
            title: intakeContent.title,
            body: intakeContent.body,
            data: { bookingId: data.bookingId, eventType: "INTAKE_QUESTIONNAIRE_REMINDER" },
          },
          trigger: {
            channelId: REMINDER_CHANNEL_ID,
            date: new Date(intakeTimeMs),
          },
        });
        count++;
      }
    }
  } catch (err: any) {
    errors.push(err?.message || "Failed to schedule notification");
  }

  return { scheduledCount: count, errors };
}

/**
 * Cancels scheduled reminders for a specific booking (e.g. upon cancellation).
 */
export async function cancelBookingReminders(bookingId: string): Promise<void> {
  if (!areLocalNotificationsActive()) return;

  try {
    const Notifications = loadNotificationsModule();
    const allScheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of allScheduled) {
      if (item.content?.data?.bookingId === bookingId) {
        await Notifications.cancelScheduledNotificationAsync(item.identifier);
      }
    }
  } catch {
    // Fail-safe
  }
}
