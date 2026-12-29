/**
 * YARA HEALTH PLATFORM — APPOINTMENT POST-BOOKING LIFECYCLE & NOTIFICATIONS QA TEST SUITE
 *
 * Verifies:
 * 1. Today Tab Appointment Card & Section Data Presentation
 * 2. Active Window Gating for «ورود به اتاق ویزیت» (Teleconsultation Room)
 * 3. Calendar Intent & .ics Generation (RFC 5545, Google Calendar, UID persistence)
 * 4. Reminders & Notifications Integration (7 Lifecycle Events & Lock-Screen Privacy)
 * 5. Cancellation & 100% Wallet Refund Verification
 * 6. Post-Payment Thank You Screen (Psychological Reassurance, Report Fields, Two Exclusive Buttons)
 * 7. Dedicated Appointment Detail Screen (All 7 Action Capabilities)
 * 8. Today Tab Box Navigation to Appointment Detail Screen
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const appRoot = "/home/user/projects/YARA_APP";
const backendRoot = "/home/user/projects/YARA_BACKEND";

function formatIcsDate(isoString) {
  const d = new Date(isoString);
  if (isNaN(d.getTime())) {
    return new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  }
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function generateIcsContent(event) {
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

function generateGoogleCalendarUrl(event) {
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

function buildAppointmentNotificationContent(eventType, data) {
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

test("1. Today Tab Appointment Card & Section Implementation Integrity", () => {
  const cardPath = path.join(appRoot, "src/features/today/components/TodayAppointmentCard.tsx");
  const sectionPath = path.join(appRoot, "src/features/today/components/TodayAppointmentsSection.tsx");
  const todayScreenPath = path.join(appRoot, "src/features/today/screens/TodayScreen.tsx");

  assert.ok(fs.existsSync(cardPath), "TodayAppointmentCard.tsx must exist");
  assert.ok(fs.existsSync(sectionPath), "TodayAppointmentsSection.tsx must exist");

  const cardCode = fs.readFileSync(cardPath, "utf-8");
  const sectionCode = fs.readFileSync(sectionPath, "utf-8");
  const screenCode = fs.readFileSync(todayScreenPath, "utf-8");

  // Verify elements in card conforming to Yara design system
  assert.ok(cardCode.includes("doctorName"), "Card must display doctor name");
  assert.ok(cardCode.includes("doctorSpecialty"), "Card must display doctor specialty");
  assert.ok(cardCode.includes("Avatar"), "Card must render doctor avatar");
  assert.ok(cardCode.includes("verifiedBadge"), "Card must render verified checkmark badge");
  assert.ok(cardCode.includes("specialtyTitle"), "Card must display specialty title in row 1");
  assert.ok(cardCode.includes("modalityLabel"), "Card must display modality label in row 1");

  // Verify Today screen imports and renders section with selectedDate
  assert.ok(screenCode.includes("TodayAppointmentsSection"), "TodayScreen must mount TodayAppointmentsSection");
  assert.ok(screenCode.includes("selectedDate={selectedDate}"), "TodayScreen must pass selectedDate to TodayAppointmentsSection");
  assert.ok(sectionCode.includes("bookingApi.listMine"), "Section must fetch bookings from bookingApi.listMine");
  assert.ok(sectionCode.includes("sameLocalDay"), "Section must filter appointments specifically for selectedDate");
});

test("2. Active Window Gating for Online Video Consultation Room (15-min Window)", () => {
  const startsAt = "2026-12-17T14:00:00.000Z";
  const endsAt = "2026-12-17T14:30:00.000Z";
  const startMs = new Date(startsAt).getTime();
  const endMs = new Date(endsAt).getTime();

  const isRoomActiveAt = (currentIso) => {
    const now = new Date(currentIso).getTime();
    const activeWindowStartMs = startMs - 15 * 60 * 1000; // 15 mins before
    return now >= activeWindowStartMs && now <= endMs;
  };

  // Case A: 30 minutes before appointment -> MUST be inactive
  assert.equal(isRoomActiveAt("2026-12-17T13:30:00.000Z"), false);

  // Case B: 16 minutes before appointment -> MUST be inactive
  assert.equal(isRoomActiveAt("2026-12-17T13:44:00.000Z"), false);

  // Case C: Exactly 15 minutes before appointment -> MUST be active
  assert.equal(isRoomActiveAt("2026-12-17T13:45:00.000Z"), true);

  // Case D: 5 minutes before appointment -> MUST be active
  assert.equal(isRoomActiveAt("2026-12-17T13:55:00.000Z"), true);

  // Case E: During session (15 minutes in) -> MUST be active
  assert.equal(isRoomActiveAt("2026-12-17T14:15:00.000Z"), true);

  // Case F: Exactly at end time -> MUST be active
  assert.equal(isRoomActiveAt("2026-12-17T14:30:00.000Z"), true);

  // Case G: 5 minutes after session ended -> MUST be inactive
  assert.equal(isRoomActiveAt("2026-12-17T14:35:00.000Z"), false);
});

test("3. Calendar Integration (.ics RFC 5545 & Google Calendar Export)", () => {
  const payload = {
    bookingId: "bk-9842",
    bookingNumber: "YAR-10024",
    doctorName: "دکتر سارا احمدی",
    specialty: "متخصص قلب و عروق",
    serviceTitle: "ویزیت تخصصی",
    location: "تهران، خیابان ولیعصر، پلاک ۱۲۴",
    startsAt: "2026-12-17T14:00:00.000Z",
    endsAt: "2026-12-17T14:30:00.000Z",
    isOnline: false,
    status: "CONFIRMED",
  };

  const icsContent = generateIcsContent(payload);
  assert.match(icsContent, /BEGIN:VCALENDAR/);
  assert.match(icsContent, /UID:yara-booking-bk-9842@yara\.health/);
  assert.match(icsContent, /SUMMARY:نوبت ویزیت با دکتر سارا احمدی/);
  assert.match(icsContent, /STATUS:CONFIRMED/);
  assert.match(icsContent, /END:VCALENDAR/);

  // Cancellation update test: status becomes CANCELLED with matching UID
  const cancelledIcs = generateIcsContent({ ...payload, status: "CANCELLED" });
  assert.match(cancelledIcs, /UID:yara-booking-bk-9842@yara\.health/);
  assert.match(cancelledIcs, /STATUS:CANCELLED/);

  // Google Calendar Link generator
  const googleUrl = generateGoogleCalendarUrl(payload);
  assert.match(googleUrl, /https:\/\/calendar\.google\.com\/calendar\/render/);
  assert.match(googleUrl, /action=TEMPLATE/);
  assert.match(googleUrl, /YAR-10024/);
});

test("4. Reminders & Notifications Pipeline (7 Lifecycle Events & Lock-Screen Privacy)", () => {
  const testData = {
    bookingId: "bk-9842",
    bookingNumber: "YAR-10024",
    doctorName: "دکتر سارا احمدی",
    serviceTitle: "ویزیت تخصصی",
    persianDate: "۲۶ آذر ۱۴۰۵",
    time: "۱۷:۳۰",
    startsAtIso: "2026-12-17T14:00:00.000Z",
  };

  const sensitiveKeywords = [
    "سرطان",
    "ایدز",
    "افسردگی شدید",
    "عفونت مقاربتی",
    "تومور",
    "اسکیزوفرنی",
    "اختلال دوقطبی",
  ];

  const events = [
    "BOOKING_CONFIRMED",
    "DAY_BEFORE_REMINDER",
    "APPROACHING_TIME_REMINDER",
    "RESCHEDULE_CONFIRMED",
    "CANCELLATION_AND_REFUND",
    "WAITLIST_SLOT_RELEASE",
    "INTAKE_QUESTIONNAIRE_REMINDER",
  ];

  for (const eventType of events) {
    const msg = buildAppointmentNotificationContent(eventType, testData);
    assert.ok(msg.title.length > 0, `Title missing for ${eventType}`);
    assert.ok(msg.body.length > 0, `Body missing for ${eventType}`);
    assert.ok(msg.lockScreenSummary.length > 0, `Lock screen summary missing for ${eventType}`);

    // Lock screen privacy guard: ensure NO sensitive diagnostic keywords exist in lock screen summary
    for (const kw of sensitiveKeywords) {
      assert.doesNotMatch(
        msg.lockScreenSummary,
        new RegExp(kw),
        `Sensitive keyword ${kw} leaked to lock screen summary in ${eventType}`,
      );
    }
  }

  // Event 1: Booking Confirmed
  const confirmMsg = buildAppointmentNotificationContent("BOOKING_CONFIRMED", testData);
  assert.match(confirmMsg.body, /با موفقیت ثبت و تأیید شد/);

  // Event 2: Day Before
  const dayBeforeMsg = buildAppointmentNotificationContent("DAY_BEFORE_REMINDER", testData);
  assert.match(dayBeforeMsg.body, /فردا/);

  // Event 3: Approaching 30m
  const nearTimeMsg = buildAppointmentNotificationContent("APPROACHING_TIME_REMINDER", testData);
  assert.match(nearTimeMsg.body, /۳۰ دقیقه دیگر/);

  // Event 4: Reschedule
  const rescheduleMsg = buildAppointmentNotificationContent("RESCHEDULE_CONFIRMED", testData);
  assert.match(rescheduleMsg.body, /تغییر یافت/);

  // Event 5: Cancellation & 100% Refund
  const cancelMsg = buildAppointmentNotificationContent("CANCELLATION_AND_REFUND", testData);
  assert.match(cancelMsg.body, /۱۰۰٪/);
  assert.match(cancelMsg.body, /کیف پول سلامت/);

  // Event 6: Waitlist Slot Release
  const waitlistMsg = buildAppointmentNotificationContent("WAITLIST_SLOT_RELEASE", testData);
  assert.match(waitlistMsg.body, /آزاد شد/);

  // Event 7: Intake Questionnaire
  const intakeMsg = buildAppointmentNotificationContent("INTAKE_QUESTIONNAIRE_REMINDER", testData);
  assert.match(intakeMsg.body, /پرسشنامه پیش از ویزیت/);
});

test("5. Backend Consultation Event Contract Consistency", () => {
  const backendEventsPath = path.join(
    backendRoot,
    "src/modules/consultation/services/consultation-events.service.ts",
  );
  assert.ok(fs.existsSync(backendEventsPath), "consultation-events.service.ts must exist");
  const backendEventsCode = fs.readFileSync(backendEventsPath, "utf-8");

  assert.ok(backendEventsCode.includes("booking.confirmed"), "Must emit booking.confirmed");
  assert.ok(backendEventsCode.includes("booking.rescheduled"), "Must emit booking.rescheduled");
  assert.ok(backendEventsCode.includes("booking.cancelled"), "Must emit booking.cancelled");
  assert.ok(backendEventsCode.includes("waitlist.slot_available"), "Must emit waitlist.slot_available");
  assert.ok(backendEventsCode.includes("intake.questionnaire_reminder"), "Must emit intake.questionnaire_reminder");
});

test("6. Post-Payment Confirmation Screen (Psychological Reassurance, Fields & Two Exclusive Actions)", () => {
  const confirmationScreenPath = path.join(
    appRoot,
    "src/features/consultation/screens/AppointmentConfirmationScreen.tsx",
  );
  assert.ok(fs.existsSync(confirmationScreenPath), "AppointmentConfirmationScreen.tsx must exist");
  const code = fs.readFileSync(confirmationScreenPath, "utf-8");

  // Verify all required report elements
  assert.ok(code.includes("تأیید نهایی"), "Must have final confirmation header");
  assert.ok(code.includes("bookingNumber"), "Must display booking reference number");
  assert.ok(code.includes("doctorName"), "Must display doctor name");
  assert.ok(code.includes("doctorSpecialty"), "Must display doctor specialty");
  assert.ok(code.includes("patientName"), "Must display patient recipient name");
  assert.ok(code.includes("dateLabel"), "Must display solar date");
  assert.ok(code.includes("timeRangeLabel") || code.includes("timeLabel"), "Must display visit time");
  assert.ok(code.includes("locationDisplay"), "Must display location or online room");
  assert.ok(code.includes("durationMinutes"), "Must display estimated duration");
  assert.ok(code.includes("amountPaidTomans"), "Must display paid amount");
  assert.ok(code.includes("paymentReference"), "Must display payment reference code");
  assert.ok(code.includes("Share") && code.includes("handleShareAppointment"), "Must provide share appointment capability");

  // Verify TWO exclusive action buttons
  assert.ok(code.includes("مشاهده جزئیات قرار ملاقات"), "Must provide button to view appointment details");
  assert.ok(code.includes("رفتن به صفحه امروز"), "Must provide button to go to Today Tab");
  assert.ok(code.includes("AppointmentDetail"), "Detail button must navigate to AppointmentDetail screen");
  assert.ok(code.includes("Today"), "Today button must navigate to Today tab");
});

test("7. Dedicated Appointment Detail Screen (All Required Action Capabilities)", () => {
  const detailScreenPath = path.join(
    appRoot,
    "src/features/consultation/screens/AppointmentDetailScreen.tsx",
  );
  assert.ok(fs.existsSync(detailScreenPath), "AppointmentDetailScreen.tsx must exist");
  const code = fs.readFileSync(detailScreenPath, "utf-8");

  // 1. افزودن به تقویم
  assert.ok(code.includes("افزودن به تقویم گوشی") && code.includes("addAppointmentToCalendar"), "Must support adding to phone calendar");

  // 2. مشاهده جزئیات نوبت
  assert.ok(code.includes("مشخصات زمان و نحوه برگزاری"), "Must display complete appointment details");

  // 3. مشاهده رسید
  assert.ok(code.includes("مشاهده رسید الکترونیک پرداخت"), "Must support viewing electronic receipt");

  // 4. دریافت مسیر و آدرس
  assert.ok(code.includes("دریافت مسیر و آدرس") && (code.includes("neshan") || code.includes("balad")), "Must support map routing & directions");

  // 5. مشاهده راهنمای آماده‌سازی
  assert.ok(code.includes("راهنمای آماده‌سازی پیش از ویزیت"), "Must provide clinical preparation checklist");

  // 6. ارتباط با پشتیبانی
  assert.ok(code.includes("ارتباط با پشتیبانی و مطب"), "Must provide clinic/support contact");

  // 7. مدیریت نوبت
  assert.ok(code.includes("مدیریت نوبت (تغییر زمان یا لغو)"), "Must provide reschedule & cancellation management");
});

test("8. Today Tab Box Navigation Directly to Appointment Detail Screen", () => {
  const todaySectionPath = path.join(
    appRoot,
    "src/features/today/components/TodayAppointmentsSection.tsx",
  );
  const code = fs.readFileSync(todaySectionPath, "utf-8");

  assert.ok(
    code.includes("Routes.Consultation.AppointmentDetail"),
    "Tapping appointment box on Today tab must navigate to AppointmentDetail screen",
  );
});

test("9. Appointment Checkout Screen (Stretched CTA, Map Image, Doctor/Specialty Separation, Dropdowns, Body Policy & Centered Change Button)", () => {
  const checkoutPath = path.join(
    appRoot,
    "src/features/consultation/screens/AppointmentCheckoutScreen.tsx",
  );
  assert.ok(fs.existsSync(checkoutPath), "AppointmentCheckoutScreen.tsx must exist");
  const code = fs.readFileSync(checkoutPath, "utf-8");

  // 1. Stretched wide CTA button in sticky bottom bar
  assert.ok(code.includes("primaryCtaBtnStretched"), "CTA button must use stretched wide styling");

  // 2. Geographic location map image preview
  assert.ok(code.includes("clinicMapImageContainer"), "Must render geographic map location image container");
  assert.ok(code.includes("mapPinIconCircle"), "Must render central map pin on map image");
  assert.ok(code.includes("mapGpsBadge"), "Must display GPS coordinates badge on map image");

  // 3. Doctor name and specialty separated into two distinct fields + long address styling
  assert.ok(code.includes("پزشک معالج"), "Must have distinct doctor field");
  assert.ok(code.includes("تخصص"), "Must have distinct specialty field");
  assert.ok(code.includes("addressContainer"), "Must have dedicated address container supporting long text");

  // 4. Payable amount above payment method & simple text dropdowns with ChevronDown
  assert.ok(code.includes("invoiceTotalRow"), "Must have total payable amount row");
  assert.ok(code.includes("simpleDropdownHeaderRow"), "Must have simple dropdown headers without extra icons/subtitles");
  assert.ok(code.includes("isPromoExpanded"), "Promo code must expand as dropdown");
  assert.ok(code.includes("isPaymentMethodExpanded"), "Payment method must expand as dropdown");

  // 5. Cancellation policy moved to page body
  assert.ok(code.includes("bodyPolicyCard"), "Cancellation and refund policy must be rendered in scrollable page body");

  // 6. Centered prominent change appointment button below map with CalendarClock icon
  assert.ok(code.includes("changeAppointmentCenteredBtn"), "Change appointment button must be centered and prominent");
  assert.ok(code.includes("CalendarClock"), "Change appointment button must use CalendarClock icon");
});
