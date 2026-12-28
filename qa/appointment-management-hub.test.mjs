import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const appRoot = "/home/user/projects/YARA_APP";

test("Appointment Management Hub Screen (Full Implementation & Design Match)", () => {
  const hubPath = path.join(
    appRoot,
    "src/features/account/screens/AppointmentManagementHubScreen.tsx",
  );
  assert.ok(fs.existsSync(hubPath), "AppointmentManagementHubScreen.tsx must exist");
  const code = fs.readFileSync(hubPath, "utf-8");

  // 1. 4 Tabs
  assert.ok(code.includes("پیش‌رو"), "Must have 'پیش‌رو' tab");
  assert.ok(code.includes("در انتظار"), "Must have 'در انتظار' tab");
  assert.ok(code.includes("انجام‌شده"), "Must have 'انجام‌شده' tab");
  assert.ok(code.includes("لغوشده"), "Must have 'لغوشده' tab");

  // 2. Next Appointment Hero Card
  assert.ok(code.includes("نوبت بعدی شما"), "Must have Next Appointment hero section");
  assert.ok(code.includes("تأیید شده"), "Must have confirmed status badge");
  assert.ok(code.includes("اطلاعات تکمیل شده"), "Must have preparation readiness badge");

  // 3. Search and Multi-field Filters
  assert.ok(code.includes("searchQuery"), "Must have search query state");
  assert.ok(code.includes("isFilterModalOpen"), "Must have filter modal state");
  assert.ok(code.includes("selectedRecipientFilter"), "Must have patient recipient filter state");
  assert.ok(code.includes("matchesRef"), "Must search by tracking/payment reference number");
  assert.ok(code.includes("matchesClinic"), "Must search by clinic/center name");

  // 4. View Mode Switcher (List vs Jalali Calendar with Care Calendar UX)
  assert.ok(code.includes("viewMode"), "Must support viewMode state");
  assert.ok(code.includes("buildJalaliMonthGrid"), "Must integrate Jalali monthly calendar grid");
  assert.ok(code.includes("isCalendarWeeklyMode"), "Must support weekly/monthly calendar expand toggle");
  assert.ok(code.includes("RotatingChevron"), "Must use RotatingChevron for smooth calendar expand transition");

  // 5. Actions: Re-book, Safe Global Detail Navigation, Calendar Export, Cancel
  assert.ok(code.includes("handleRebookDoctor"), "Must implement quick re-booking");
  assert.ok(code.includes("handleOpenDetail"), "Must implement appointment detail navigation");
  assert.ok(code.includes("navigationRef.navigate(Routes.Root.Consultation"), "Must use safe global navigationRef to open Consultation.AppointmentDetail");
  assert.ok(code.includes("handleExportCalendar"), "Must implement calendar export");
  assert.ok(code.includes("cancelMutation"), "Must implement cancel appointment mutation");

  // 6. YARA Design System Alignment (Zero hardcoded purple colors)
  assert.ok(!code.includes("#4F46E5"), "Must not have hardcoded #4F46E5 purple color");
  assert.ok(!code.includes("#7C3AED"), "Must not have hardcoded #7C3AED purple color");
  assert.ok(!code.includes("#EEF2FF"), "Must not have hardcoded #EEF2FF purple color");

  // 7. Empty State with Doctor Booking Wizard CTA & Centered Transparent View (No Subtitle)
  assert.ok(code.includes("handleGoToBookingWizard"), "Must have doctor booking wizard CTA handler");
  assert.ok(code.includes("Routes.Consultation.CareMatching"), "Empty state button must navigate to CareMatching wizard");
  assert.ok(code.includes("emptyScreenCenter"), "Empty state must be centered vertically on screen without card frame");

  // 8. Removal of list section titles across all tabs
  assert.ok(!code.includes("سایر نوبت‌های پیش‌رو"), "Must not show 'سایر نوبت‌های پیش‌رو' section label");
  assert.ok(!code.includes("نوبت‌های در انتظار اقدام"), "Must not show 'نوبت‌های در انتظار اقدام' section label");
  assert.ok(!code.includes("تاریخچه نوبت‌های انجام‌شده"), "Must not show 'تاریخچه نوبت‌های انجام‌شده' section label");
  assert.ok(!code.includes("نوبت‌های لغوشده\""), "Cancelled tab must not show a redundant section title");

  // 9. Distinct Badges & Reasons for Cancelled/Expired/Failed Appointments
  assert.ok(code.includes("UNPAID_EXPIRED"), "Must distinguish unpaid reservation expiry");
  assert.ok(code.includes("PAYMENT_FAILED"), "Must distinguish failed payment transactions");
  assert.ok(code.includes("انقضای مهلت"), "Must show 'انقضای مهلت' badge for unpaid holds");
  assert.ok(code.includes("پرداخت ناموفق"), "Must show 'پرداخت ناموفق' badge for failed payments");
  assert.ok(code.includes("رزرو اولیه • عدم پرداخت در مهلت"), "Must show short clean phrase for unpaid expired appointments");
  assert.ok(code.includes("خطای درگاه بانکی • کسر نشدن وجه"), "Must show short clean phrase for failed payment appointments");
});

test("Profile Hub: 'نوبت‌های من' & 'پرونده سلامت من' in 'مدیریت شخصی' placed below 'مراقبت از عزیزان'", () => {
  const profileHomePath = path.join(
    appRoot,
    "src/features/account/screens/ProfileHomeScreen.tsx",
  );
  assert.ok(fs.existsSync(profileHomePath), "ProfileHomeScreen.tsx must exist");
  const code = fs.readFileSync(profileHomePath, "utf-8");

  assert.ok(code.includes("نوبت‌های من"), "Must have 'نوبت‌های من' row");
  assert.ok(code.includes("پرونده سلامت من"), "Must have 'پرونده سلامت من' row");
  assert.ok(code.includes("AppointmentsHub"), "Must navigate to AppointmentsHub");
  assert.ok(code.includes("MedicalRecordsHub"), "Must navigate to MedicalRecordsHub");
  assert.ok(!code.includes("profile-caregivers-section"), "Caregivers slider section must be removed from profile");

  // Verify placement: companionIdx < appointmentsIdx < medicalRecordsIdx
  const companionIdx = code.indexOf("مراقبت از عزیزان");
  const appointmentsIdx = code.indexOf("نوبت‌های من");
  const medicalRecordsIdx = code.indexOf("پرونده سلامت من");
  assert.ok(companionIdx < appointmentsIdx, "'نوبت‌های من' must be below 'مراقبت از عزیزان'");
  assert.ok(appointmentsIdx < medicalRecordsIdx, "'پرونده سلامت من' must be below 'نوبت‌های من'");
});
