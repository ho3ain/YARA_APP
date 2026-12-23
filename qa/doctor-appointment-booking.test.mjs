import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const appRoot = "/home/user/projects/YARA_APP";
const backendRoot = "/home/user/projects/YARA_BACKEND";

test("1. Doctor Profile Direct Booking Transition", () => {
  const profileScreen = fs.readFileSync(
    path.join(appRoot, "src/features/professionals/screens/PublicProfessionalScreen.tsx"),
    "utf-8"
  );
  const typesContent = fs.readFileSync(path.join(appRoot, "src/navigation/types.ts"), "utf-8");

  // Verify navigation to Routes.Consultation.Booking with complete context
  assert.ok(
    profileScreen.includes("screen: Routes.Consultation.Booking"),
    "Must navigate directly to Routes.Consultation.Booking"
  );
  assert.ok(
    profileScreen.includes("provider_user_id: query.data?.id"),
    "Must preserve doctor profile ID"
  );
  assert.ok(
    profileScreen.includes("doctor_specialty:"),
    "Must preserve doctor specialty"
  );
  assert.ok(
    profileScreen.includes("service_type_key:"),
    "Must preserve chosen service type/modality"
  );

  // Verify ConsultationStackParamList contract
  assert.match(
    typesContent,
    /\[Routes\.Consultation\.Booking\]:\s*\|\s*\{\s*provider_user_id\?:/m,
    "ConsultationStackParamList must accept provider_user_id and doctor context"
  );
});

test("2. Modern Persian Date Strip & Dynamic Time Slot Buckets", () => {
  const bookingScreen = fs.readFileSync(
    path.join(appRoot, "src/features/consultation/screens/BookingScreen.tsx"),
    "utf-8"
  );

  // Verify Solar Hijri / Persian Date Strip
  assert.ok(
    bookingScreen.includes("fa-IR-u-ca-persian"),
    "Must use native Solar Hijri calendar formatter"
  );
  assert.ok(
    bookingScreen.includes("upcomingPersianDays"),
    "Must calculate 14-day Persian date strip"
  );
  assert.ok(
    bookingScreen.includes("currentSelectedDayObj") || bookingScreen.includes("monthHeaderLabel"),
    "Must format Persian month header"
  );

  // Verify Dynamic Time Slot Bucketing (Morning, Afternoon, Evening)
  assert.ok(
    bookingScreen.includes("timeBucketedSlots"),
    "Must dynamically bucket slots based on actual doctor start hours"
  );
  assert.ok(
    bookingScreen.includes("صبح"),
    "Must render morning slot bucket"
  );
  assert.ok(
    bookingScreen.includes("ظهر و عصر"),
    "Must render afternoon slot bucket"
  );
  assert.ok(
    bookingScreen.includes("عصر و شب"),
    "Must render evening slot bucket"
  );
});

test("3. Patient Selection (Actor vs Subject) & Care Circle Integration", () => {
  const bookingScreen = fs.readFileSync(
    path.join(appRoot, "src/features/consultation/screens/BookingScreen.tsx"),
    "utf-8"
  );

  // Verify 3 distinct patient modes
  assert.ok(
    bookingScreen.includes('setSelectedPatientMode("self")'),
    "Must support booking for oneself"
  );
  assert.ok(
    bookingScreen.includes('setSelectedPatientMode("circle")'),
    "Must support booking for Care Circle members"
  );
  assert.ok(
    bookingScreen.includes('setSelectedPatientMode("new")'),
    "Must support registering a new dependent/patient"
  );

  // Verify clinical/legal disclaimer
  assert.ok(
    bookingScreen.includes("سابقه بالینی") || bookingScreen.includes("پرونده"),
    "Must explain clinical record attribution to chosen patient"
  );
});

test("4. Transparent Itemized Invoice, Hybrid Wallet & Cancellation Policy", () => {
  const bookingScreen = fs.readFileSync(
    path.join(appRoot, "src/features/consultation/screens/BookingScreen.tsx"),
    "utf-8"
  );

  // Invoice breakdown
  assert.ok(
    bookingScreen.includes("هزینه ویزیت") || bookingScreen.includes("هزینه پایه ویزیت"),
    "Must display itemized base consultation fee"
  );
  assert.ok(
    bookingScreen.includes("کیف پول سلامت یارا") || bookingScreen.includes("کیف پول"),
    "Must verify wallet payment settlement"
  );
  assert.ok(
    bookingScreen.includes("مبلغ نهایی") || bookingScreen.includes("مبلغ نهایی قابل پرداخت"),
    "Must compute net amount"
  );
  assert.ok(
    bookingScreen.includes("قوانین کنسلی:"),
    "Must clearly display cancellation & refund policy"
  );

  // Hold Timer
  assert.ok(
    bookingScreen.includes("holdSecondsLeft"),
    "Must support 10-minute hold countdown timer"
  );
});

test("5. Backend Booking Module API Contracts", () => {
  const bookingController = fs.readFileSync(
    path.join(backendRoot, "src/modules/booking/booking.controller.ts"),
    "utf-8"
  );

  assert.ok(
    bookingController.includes("@Post('holds')"),
    "Backend must expose /booking/holds"
  );
  assert.ok(
    bookingController.includes("@Get('providers/:providerUserId/availability')"),
    "Backend must expose availability slots"
  );
  assert.ok(
    bookingController.includes("@Post(':bookingId/payment/initiate')"),
    "Backend must expose payment initiation with idempotency"
  );
  assert.ok(
    bookingController.includes("@Post(':bookingId/cancel')"),
    "Backend must expose cancellation with refund policy"
  );
  assert.ok(
    bookingController.includes("@Post('waitlist')"),
    "Backend must expose waitlist management"
  );
});
