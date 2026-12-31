/**
 * Calendar intents for server-backed appointments. Invalid dates are rejected
 * and the server status is preserved in the event description/ICS status.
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
  startsAt: string;
  endsAt: string;
  isOnline?: boolean;
  meetingUrl?: string;
  status?: string;
}

/** Formats an ISO date string to UTC iCalendar format without inventing a date. */
export function formatIcsDate(isoString: string): string {
  const date = new Date(isoString);
  if (!isoString || Number.isNaN(date.getTime())) {
    throw new Error("INVALID_APPOINTMENT_DATE");
  }
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsStatus(status: string | undefined): "CONFIRMED" | "CANCELLED" | "TENTATIVE" {
  if (["CANCELLED", "EXPIRED", "REJECTED", "NO_SHOW"].includes(status || "")) {
    return "CANCELLED";
  }
  if (["CONFIRMED", "RESCHEDULED", "IN_PROGRESS", "COMPLETED"].includes(status || "")) {
    return "CONFIRMED";
  }
  return "TENTATIVE";
}

function safeStatus(status: string | undefined): string {
  return (status || "نامشخص").replace(/[\r\n]/g, " ");
}

/** Builds an RFC 5545 calendar string from validated server data. */
export function generateIcsContent(event: CalendarEventPayload): string {
  const dtStamp = formatIcsDate(new Date().toISOString());
  const dtStart = formatIcsDate(event.startsAt);
  const dtEnd = formatIcsDate(event.endsAt);
  if (dtEnd <= dtStart) throw new Error("INVALID_APPOINTMENT_DATE_RANGE");
  const uid = `yara-booking-${event.bookingId}@yara.health`;
  const summary = `نوبت ویزیت با ${event.doctorName}${event.specialty ? ` (${event.specialty})` : ""}`;
  const description = [
    "سامانه جامع سلامت یارا",
    `خدمت: ${event.serviceTitle}`,
    `پزشک معالج: ${event.doctorName}`,
    `کد پیگیری نوبت: ${event.bookingNumber}`,
    `وضعیت سرور: ${safeStatus(event.status)}`,
    event.isOnline
      ? "نحوه ویزیت: مشاوره آنلاین تصویری یارا"
      : `محل مراجعه: ${event.location}`,
    event.meetingUrl ? `لینک ورود به اتاق ویزیت: ${event.meetingUrl}` : "",
  ]
    .filter(Boolean)
    .join("\\n");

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
    `STATUS:${icsStatus(event.status)}`,
    `X-YARA-BOOKING-STATUS:${safeStatus(event.status)}`,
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

/** Generates a Google Calendar web intent with the actual server status. */
export function generateGoogleCalendarUrl(event: CalendarEventPayload): string {
  const dtStart = formatIcsDate(event.startsAt);
  const dtEnd = formatIcsDate(event.endsAt);
  if (dtEnd <= dtStart) throw new Error("INVALID_APPOINTMENT_DATE_RANGE");
  const title = `نوبت ویزیت با ${event.doctorName}`;
  const details = [
    `نوبت ویزیت در سامانه جامع سلامت یارا`,
    `خدمت: ${event.serviceTitle}`,
    `کد پیگیری: ${event.bookingNumber}`,
    `وضعیت سرور: ${safeStatus(event.status)}`,
    event.isOnline ? "مشاوره آنلاین تصویری" : `آدرس: ${event.location}`,
  ].join("\n");
  const location = event.isOnline ? "اتاق ویزیت آنلاین یارا" : event.location;

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    title,
  )}&dates=${dtStart}/${dtEnd}&details=${encodeURIComponent(
    details,
  )}&location=${encodeURIComponent(location)}`;
}

/** Opens a calendar intent; the user confirms the final calendar entry. */
export async function addAppointmentToCalendar(
  event: CalendarEventPayload,
): Promise<{ ok: boolean; type: "native" | "web" | "ics" }> {
  try {
    const googleUrl = generateGoogleCalendarUrl(event);

    if (Platform.OS === "web") {
      await Linking.openURL(googleUrl);
      Toast.show({
        type: "info",
        text1: "صفحه تقویم باز شد",
        text2: "برای ثبت نهایی نوبت، ورود تقویم را تأیید کنید.",
        position: "bottom",
        bottomOffset: 85,
      });
      return { ok: true, type: "web" };
    }

    const canOpen = await Linking.canOpenURL(googleUrl);
    if (canOpen) {
      await Linking.openURL(googleUrl);
      Toast.show({
        type: "info",
        text1: "صفحه تقویم باز شد",
        text2: "برای ثبت نهایی نوبت، ورود تقویم را تأیید کنید.",
        position: "bottom",
        bottomOffset: 85,
      });
      return { ok: true, type: "native" };
    }

    const icsContent = generateIcsContent(event);
    const dataUri = `data:text/calendar;charset=utf-8,${encodeURIComponent(icsContent)}`;
    await Linking.openURL(dataUri);
    Toast.show({
      type: "info",
      text1: "فایل تقویم ایجاد شد",
      text2: "برای ثبت نهایی نوبت، فایل تقویم را باز و تأیید کنید.",
      position: "bottom",
      bottomOffset: 85,
    });
    return { ok: true, type: "ics" };
  } catch {
    Toast.show({
      type: "error",
      text1: "خطا در تقویم",
      text2: "تاریخ معتبر نیست یا امکان باز کردن تقویم میسر نشد.",
      position: "bottom",
      bottomOffset: 85,
    });
    return { ok: false, type: "native" };
  }
}
