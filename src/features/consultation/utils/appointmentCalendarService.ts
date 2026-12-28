/**
 * Phase 4 & 5 Appointment Calendar Integration Service for YARA_APP.
 *
 * Provides standard iCalendar (.ics) generation, Apple/Google Calendar intents,
 * and dynamic calendar updates when appointments are rescheduled or cancelled.
 */

import { Linking, Platform } from "react-native";
import Toast from "react-native-toast-message";

export interface CalendarEventPayload {
  bookingId: string;
  bookingNumber: string;
  doctorName: string;
  specialty?: string;
  serviceTitle: string;
  location: string;
  startsAt: string; // ISO date string
  endsAt: string; // ISO date string
  isOnline?: boolean;
  meetingUrl?: string;
  status?: "CONFIRMED" | "RESCHEDULED" | "CANCELLED";
}

/**
 * Formats an ISO date string to UTC iCalendar format (YYYYMMDDTHHMMSSZ).
 */
export function formatIcsDate(isoString: string): string {
  const d = new Date(isoString);
  if (isNaN(d.getTime())) {
    return new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  }
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/**
 * Builds standard iCalendar (.ics) string content with RFC 5545 compliance.
 */
export function generateIcsContent(event: CalendarEventPayload): string {
  const dtStamp = formatIcsDate(new Date().toISOString());
  const dtStart = formatIcsDate(event.startsAt);
  const dtEnd = formatIcsDate(event.endsAt);
  const uid = `yara-booking-${event.bookingId}@yara.health`;
  const summary = `نوبت ویزیت با ${event.doctorName}${event.specialty ? ` (${event.specialty})` : ""}`;
  const description = [
    `سامانه جامع سلامت یارا`,
    `خدمت: ${event.serviceTitle}`,
    `پزشک معالج: ${event.doctorName}`,
    `کد پیگیری نوبت: ${event.bookingNumber}`,
    event.isOnline
      ? `نحوه ویزیت: مشاوره آنلاین تصویری یارا`
      : `محل مراجعه: ${event.location}`,
    event.meetingUrl ? `لینک ورود به اتاق ویزیت: ${event.meetingUrl}` : "",
  ]
    .filter(Boolean)
    .join("\\n");

  const icsStatus = event.status === "CANCELLED" ? "CANCELLED" : "CONFIRMED";

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//YARA Health//Persian Health Calendar//FA",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    `LOCATION:${event.isOnline ? "اتاق ویزیت آنلاین یارا" : event.location}`,
    `STATUS:${icsStatus}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:یادآوری نوبت ویزیت سلامت یارا",
    "TRIGGER:-PT30M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return lines.join("\r\n");
}

/**
 * Generates Google Calendar web intent URL.
 */
export function generateGoogleCalendarUrl(event: CalendarEventPayload): string {
  const dtStart = formatIcsDate(event.startsAt);
  const dtEnd = formatIcsDate(event.endsAt);
  const title = `نوبت ویزیت با ${event.doctorName}`;
  const details = `نوبت ویزیت در سامانه جامع سلامت یارا\nخدمت: ${event.serviceTitle}\nکد پیگیری: ${event.bookingNumber}\n${event.isOnline ? "مشاوره آنلاین تصویری" : `آدرس: ${event.location}`}`;
  const loc = event.isOnline ? "اتاق ویزیت آنلاین یارا" : event.location;

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    title,
  )}&dates=${dtStart}/${dtEnd}&details=${encodeURIComponent(
    details,
  )}&location=${encodeURIComponent(loc)}`;
}

/**
 * Adds or updates an appointment in the phone's native calendar.
 */
export async function addAppointmentToCalendar(
  event: CalendarEventPayload,
): Promise<{ ok: boolean; type: "native" | "web" | "ics" }> {
  try {
    const googleUrl = generateGoogleCalendarUrl(event);

    if (Platform.OS === "web") {
      await Linking.openURL(googleUrl);
      Toast.show({
        type: "success",
        text1: "افزودن به تقویم",
        text2: "صفحه تقویم برای ثبت نوبت باز شد.",
        position: "bottom",
        bottomOffset: 85,
      });
      return { ok: true, type: "web" };
    }

    // Mobile intent: attempt Google Calendar or standard Web Calendar Link
    const canOpen = await Linking.canOpenURL(googleUrl);
    if (canOpen) {
      await Linking.openURL(googleUrl);
      Toast.show({
        type: "success",
        text1: "افزودن به تقویم گوشی",
        text2: "نوبت ویزیت با موفقیت به تقویم افزوده شد.",
        position: "bottom",
        bottomOffset: 85,
      });
      return { ok: true, type: "native" };
    }

    // Fallback data URI
    const icsContent = generateIcsContent(event);
    const dataUri = `data:text/calendar;charset=utf-8,${encodeURIComponent(icsContent)}`;
    await Linking.openURL(dataUri);
    Toast.show({
      type: "success",
      text1: "افزودن به تقویم",
      text2: "فایل تقویم ایجاد و آماده ثبت در گوشی شد.",
      position: "bottom",
      bottomOffset: 85,
    });
    return { ok: true, type: "ics" };
  } catch (err) {
    Toast.show({
      type: "error",
      text1: "خطا در تقویم",
      text2: "امکان باز کردن تقویم میسر نشد.",
      position: "bottom",
      bottomOffset: 85,
    });
    return { ok: false, type: "native" };
  }
}
