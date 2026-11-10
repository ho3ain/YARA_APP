/**
 * YARA Care & Services Hub — the ONE source of truth for feature readiness.
 *
 * Every capability from the owner's MASTER EXECUTION PROMPT is present here,
 * even the ones that are not implemented yet. Nothing is removed because the
 * backend/route is missing; instead the real status is recorded and the UI renders
 * it honestly (READY / PARTIALLY_READY / NOT_READY / BLOCKED / COMING_SOON).
 *
 * Statuses are NOT guesses. They were derived from:
 *   - `src/navigation/routes.ts` + mounted stacks (which screens really exist),
 *   - `src/lib/api/endpoints/*` (which endpoints the APP can really call),
 *   - `src/features/consultation/constants.ts` (`doctor_enabled = false`),
 *   - `src/features/connection/constants/connectionTypes.ts` (only `caregiver` is V1),
 *   - `src/features/pro/*` (Pro purchase is not configured in this build),
 *   - `src/features/reminder/local/*` (local inventory/refill reminder is real).
 *
 * No price, date, quota, doctor name, medication name or clinical claim is
 * invented here. Dynamic values come from `useServiceHubData`.
 */
import type { IconName } from "@/src/components/ui/AppIcon";
import { Routes } from "@/src/navigation/routes";

export type ServiceReadiness =
  "READY" | "PARTIALLY_READY" | "NOT_READY" | "BLOCKED" | "COMING_SOON";

export type ServiceGroup =
  | "header"
  | "quick"
  | "recommendations"
  | "specialist"
  | "pro"
  | "all"
  | "activity"
  | "store"
  | "care"
  | "future";

export type ServiceDestination =
  | {
      kind: "root";
      root: string;
      screen: string;
      params?: Record<string, unknown>;
    }
  | { kind: "route"; route: string; params?: Record<string, unknown> }
  | { kind: "scroll"; section: string }
  | {
      kind: "dynamic";
      key: "refill_inventory" | "case_detail" | "ticket_detail";
    }
  | null;

export interface ServiceFeature {
  id: string;
  title: string;
  description: string;
  icon: IconName;
  group: ServiceGroup;
  category?: string;
  status: ServiceReadiness;
  /** Honest explanation shown when the feature is not fully usable. */
  reason?: string;
  /** What must exist before this feature can become READY. */
  prerequisite?: string;
  destination: ServiceDestination;
  /** Lower = earlier in Quick Actions. */
  priority?: number;
  /** Contextual reordering signal, resolved from REAL server data. */
  boost?: "refill" | "pending_cases" | "pro_active" | "unread" | "tickets";
  /** Specialist family for the shared search/profile/request UX pattern. */
  specialist?: "pharmacist" | "doctor" | "other";
}

/** Compact builder so all ~110 capabilities stay in one reviewable list. */
function F(
  id: string,
  title: string,
  icon: IconName,
  group: ServiceGroup,
  status: ServiceReadiness,
  extra: Partial<
    Omit<ServiceFeature, "id" | "title" | "icon" | "group" | "status">
  > = {},
): ServiceFeature {
  return {
    id,
    title,
    icon,
    group,
    status,
    description: "",
    destination: null,
    ...extra,
  };
}

const root = (
  r: string,
  s: string,
  params?: Record<string, unknown>,
): ServiceDestination => ({ kind: "root", root: r, screen: s, params });
const route = (
  r: string,
  params?: Record<string, unknown>,
): ServiceDestination => ({ kind: "route", route: r, params });

const CONSULTATION_HOME = root(
  Routes.Root.Consultation,
  Routes.Consultation.Home,
);
const CONSULTATION_CASES = root(
  Routes.Root.Consultation,
  Routes.Consultation.Cases,
);
const NEW_CASE = root(Routes.Root.Consultation, Routes.Consultation.NewCase);
const PLANS = root(Routes.Root.Consultation, Routes.Consultation.Plans);
const WALLET = root(Routes.Root.Consultation, Routes.Consultation.Wallet);
const PRO_LANDING = route(Routes.Pro.Landing);
const TICKETS = route(Routes.Support.Tickets);
const HELP_CENTER = route(Routes.Support.Center);
const NOTIFICATIONS = route(Routes.Today.Messages);
const CARE_HOME = root(Routes.Root.CareNetwork, Routes.CareNetwork.Home);
const COMPANION_PEOPLE = root(Routes.Root.Companion, Routes.Companion.People);
const SAVED_CONTENT = root(Routes.Root.Content, Routes.Content.Saved);
const TREATMENT_HOME = route(Routes.Treatment.Home);

const DOCTOR_BLOCK =
  "خدمت پزشک طبق تصمیم مالک غیرفعال است (doctor_enabled=false)؛ پروفایل عمومی مستقل است و نوبت‌دهی/مشاوره را فعال نمی‌کند.";
const DOCTOR_PREREQ =
  "تصمیم مالک برای فعالسازی `doctor_consultation`، تعیین حق الزحمه، و پیادهسازی صفحات پزشک/نوبتدهی.";
const STORE_PREREQ = "پیادهسازی فروشگاه، سبد خرید، سفارش و درگاه پرداخت.";
const ENGINE_PREREQ =
  "موتور پیشنهاددهی مبتنی بر دادههای مجاز و بدون تشخیص پزشکی خودکار.";
const PRO_PURCHASE_PREREQ =
  "تعیین قیمت و مدت پلنها توسط مالک و اتصال درگاه پرداخت تأییدشده.";

export const SERVICE_HUB_CATEGORIES: readonly {
  id: string;
  title: string;
  icon: IconName;
}[] = [
  { id: "doctor", title: "خدمات پزشک", icon: "Stethoscope" },
  { id: "pharmacist", title: "خدمات داروساز", icon: "Pill" },
  { id: "medication", title: "خدمات دارو", icon: "PillBottle" },
  { id: "consultation", title: "خدمات مشاوره", icon: "MessagesSquare" },
  { id: "store", title: "فروشگاه سلامت", icon: "ShoppingBag" },
  { id: "pro", title: "یارا پرو", icon: "Crown" },
  { id: "family", title: "خانواده و مراقبت", icon: "HeartHandshake" },
  { id: "lab", title: "آزمایشگاه و خدمات سلامت", icon: "TestTube" },
  { id: "wellness", title: "تندرستی", icon: "Activity" },
  { id: "other", title: "سایر خدمات", icon: "LayoutGrid" },
];

export const SERVICE_HUB_FEATURES: readonly ServiceFeature[] = Object.freeze([
  // ── Header (2.1) ────────────────────────────────────────────────────────
  F("header_profile", "پروفایل", "UserRound", "header", "READY", {
    description: "مشاهدهٔ پروفایل و مدیریت حساب.",
    destination: route(Routes.Tabs.Profile, { screen: Routes.Account.Home }),
  }),
  F("header_notifications", "اعلانهای خدمات", "Bell", "header", "READY", {
    description: "اعلانها و پیامهای خواندهنشده از سرور.",
    destination: NOTIFICATIONS,
    boost: "unread",
  }),
  F(
    "header_pending",
    "درخواستهای نیازمند پیگیری",
    "ClipboardList",
    "header",
    "READY",
    {
      description: "پروندههای مشاورهٔ در انتظار، از سرور.",
      destination: CONSULTATION_CASES,
      boost: "pending_cases",
    },
  ),
  F("header_pro_status", "وضعیت اشتراک", "Crown", "header", "PARTIALLY_READY", {
    description: "وضعیت Pro و سهمیه از سرور خوانده میشود؛ خرید فعال نیست.",
    reason: "قیمت و مدت پلنها هنوز تعیین نشدهاند.",
    prerequisite: PRO_PURCHASE_PREREQ,
    destination: PLANS,
    boost: "pro_active",
  }),

  // ── Quick Actions (2.2) ─────────────────────────────────────────────────
  F(
    "quick_pharmacist_consultation",
    "مشاوره با داروساز",
    "MessageCircle",
    "quick",
    "READY",
    {
      description: "ثبت پرسش و ایجاد پروندهٔ واقعی مشاوره.",
      destination: NEW_CASE,
      priority: 1,
    },
  ),
  F(
    "quick_track_requests",
    "پیگیری درخواستها",
    "ClipboardList",
    "quick",
    "READY",
    {
      description: "فهرست پروندهها و وضعیت واقعی آنها.",
      destination: CONSULTATION_CASES,
      priority: 2,
      boost: "pending_cases",
    },
  ),
  F(
    "quick_refill_inventory",
    "بررسی تمدید دارو",
    "Pill",
    "quick",
    "PARTIALLY_READY",
    {
      description: "مدیریت موجودی و آستانهٔ یادآوری دارو (دادهٔ محلی/سرور).",
      reason: "ثبت درخواست تمدید نزد داروخانه در اپ پیادهسازی نشده است.",
      prerequisite: "مسیر ثبت درخواست Refill و صف داروخانه.",
      destination: { kind: "dynamic", key: "refill_inventory" },
      priority: 3,
      boost: "refill",
    },
  ),
  F("quick_pro", "مدیریت / مشاهدهٔ Pro", "Crown", "quick", "PARTIALLY_READY", {
    description: "مشاهدهٔ وضعیت، مزایا و پلنها؛ بدون خرید.",
    reason: "خرید/تمدید پرداختی تا تعیین قیمت و درگاه فعال نیست.",
    prerequisite: PRO_PURCHASE_PREREQ,
    destination: PLANS,
    priority: 4,
    boost: "pro_active",
  }),
  F("quick_support_tickets", "تیکتهای پشتیبانی", "LifeBuoy", "quick", "READY", {
    description: "تیکتهای واقعی کاربر و پاسخهای پشتیبانی.",
    destination: TICKETS,
    priority: 5,
    boost: "tickets",
  }),
  F("quick_care_circle", "شبکهٔ مراقبت", "HeartHandshake", "quick", "READY", {
    description: "مراقبان و ارتباطات مجاز.",
    destination: CARE_HOME,
    priority: 6,
  }),
  F("quick_book_doctor", "رزرو وقت پزشک", "CalendarPlus", "quick", "BLOCKED", {
    description: "رزرو نوبت پزشک.",
    reason: DOCTOR_BLOCK,
    prerequisite: DOCTOR_PREREQ,
    priority: 90,
  }),
  F(
    "quick_doctor_communication",
    "ارتباط با پزشک",
    "Stethoscope",
    "quick",
    "BLOCKED",
    {
      description: "گفتگو/ارتباط با پزشک.",
      reason: DOCTOR_BLOCK,
      prerequisite: DOCTOR_PREREQ,
      priority: 91,
    },
  ),
  F(
    "quick_health_store",
    "فروشگاه خدمات و محصولات",
    "ShoppingBag",
    "quick",
    "COMING_SOON",
    {
      description: "ورود به فروشگاه سلامت.",
      reason: "فروشگاه در این نسخه پیادهسازی نشده است.",
      prerequisite: STORE_PREREQ,
      priority: 92,
    },
  ),
  F("quick_saved", "علاقه‌مندی‌ها", "Bookmark", "quick", "READY", {
    description: "مقالات ذخیرهشدهٔ واقعی.",
    destination: SAVED_CONTENT,
    priority: 7,
  }),
  F("quick_wallet", "کیف پول و اعتبارها", "Wallet", "quick", "READY", {
    description: "چهار موجودی جداگانه از سرور.",
    destination: WALLET,
    priority: 8,
  }),
  F(
    "quick_help_center",
    "مرکز کمک و ارتباط",
    "MessagesSquare",
    "quick",
    "READY",
    {
      description: "راهنما، اتصالها، تیکتها و کانالهای تماس.",
      destination: HELP_CENTER,
      priority: 9,
    },
  ),

  // ── Personalized Recommendations (2.3) ───────────────────────────────────
  F(
    "recommendations_engine",
    "پیشنهادهای شخصی",
    "Sparkles",
    "recommendations",
    "NOT_READY",
    {
      description: "ساختار پیشنهادهای مبتنی بر وضعیت واقعی کاربر.",
      reason:
        "موتور پیشنهاددهی پیادهسازی نشده؛ هیچ تشخیص پزشکی خودکار مجاز نیست.",
      prerequisite: ENGINE_PREREQ,
    },
  ),
  F(
    "recommendation_refill_timing",
    "زمان بررسی تمدید دارو",
    "Clock",
    "recommendations",
    "NOT_READY",
    {
      description: "پیشنهاد بررسی موجودی دارو در زمان مناسب.",
      reason: ENGINE_PREREQ,
      prerequisite: ENGINE_PREREQ,
    },
  ),
  F(
    "recommendation_appointment",
    "پیشنهاد رزرو یا پیگیری نوبت",
    "CalendarClock",
    "recommendations",
    "NOT_READY",
    {
      description: "یادآوری نوبت یا پیشنهاد رزرو.",
      reason: "نوبتدهی پیادهسازی نشده است.",
      prerequisite: DOCTOR_PREREQ,
    },
  ),
  F(
    "recommendation_consultation",
    "پیشنهاد مشاوره با متخصص",
    "MessageSquareText",
    "recommendations",
    "NOT_READY",
    {
      description: "پیشنهاد مشاورهٔ مرتبط.",
      reason: ENGINE_PREREQ,
      prerequisite: ENGINE_PREREQ,
    },
  ),
  F(
    "recommendation_continue_path",
    "ادامهٔ مسیر خدماتی نیمهتمام",
    "Route",
    "recommendations",
    "NOT_READY",
    {
      description: "ادامهٔ مسیری که ناتمام مانده است.",
      reason: ENGINE_PREREQ,
      prerequisite: ENGINE_PREREQ,
    },
  ),
  F(
    "recommendation_pro",
    "پیشنهاد ارتقای تجربه با Pro",
    "Crown",
    "recommendations",
    "NOT_READY",
    {
      description: "پیشنهاد تجاری مرتبط (جدا از هشدارهای سلامت).",
      reason: ENGINE_PREREQ + " و " + PRO_PURCHASE_PREREQ,
      prerequisite: ENGINE_PREREQ,
    },
  ),

  // ── Specialist Services — Pharmacist (2.4) ───────────────────────────────
  F(
    "pharmacist_directory",
    "مشاهدهٔ داروسازان",
    "Users",
    "specialist",
    "READY",
    {
      description: "فهرست داروسازان.",
      destination: root(
        Routes.Root.Professionals,
        Routes.Professionals.Directory,
        { role: "pharmacist" },
      ),
      specialist: "pharmacist",
      category: "pharmacist",
    },
  ),
  F(
    "pharmacist_search",
    "جستوجو و فیلتر داروسازان",
    "Search",
    "specialist",
    "READY",
    {
      description: "جستوجوی داروسازان.",
      destination: root(
        Routes.Root.Professionals,
        Routes.Professionals.Directory,
        { role: "pharmacist" },
      ),
      specialist: "pharmacist",
      category: "pharmacist",
    },
  ),
  F(
    "pharmacist_profile",
    "پروفایل داروساز",
    "UserRound",
    "specialist",
    "READY",
    {
      description: "مشاهدهٔ پروفایل تخصصی.",
      destination: root(
        Routes.Root.Professionals,
        Routes.Professionals.Directory,
        { role: "pharmacist" },
      ),
      specialist: "pharmacist",
      category: "pharmacist",
    },
  ),
  F(
    "pharmacist_new_request",
    "درخواست مشاوره",
    "MessageCircle",
    "specialist",
    "READY",
    {
      description: "ثبت پرسش و پروندهٔ مشاورهٔ داروساز.",
      destination: NEW_CASE,
      specialist: "pharmacist",
      category: "pharmacist",
    },
  ),
  F(
    "pharmacist_communication",
    "ارتباط با داروساز",
    "MessagesSquare",
    "specialist",
    "PARTIALLY_READY",
    {
      description:
        "گفتگوی درون پرونده (زمانی که پروندهای واقعی وجود داشته باشد).",
      reason:
        "فقط از طریق جزئیات یک پروندهٔ واقعی؛ صفحهٔ مستقل گفتگو وجود ندارد.",
      prerequisite: "صفحهٔ مستقل گفتگوها.",
      destination: { kind: "dynamic", key: "case_detail" },
      specialist: "pharmacist",
      category: "pharmacist",
    },
  ),
  F(
    "pharmacist_chat_history",
    "تاریخچهٔ گفتگوها",
    "Clock",
    "specialist",
    "PARTIALLY_READY",
    {
      description: "پیامهای پروندهها.",
      reason:
        "فهرست پروندهها و پیامهای هر پرونده واقعیاند؛ نمای تاریخچهٔ مستقل نداریم.",
      prerequisite: "نمای تاریخچهٔ گفتگوها.",
      destination: CONSULTATION_CASES,
      specialist: "pharmacist",
      category: "pharmacist",
    },
  ),
  F(
    "pharmacist_requests",
    "پیگیری درخواستها",
    "ClipboardList",
    "specialist",
    "READY",
    {
      description: "فهرست و وضعیت پروندهها.",
      destination: CONSULTATION_CASES,
      specialist: "pharmacist",
      category: "pharmacist",
    },
  ),
  F(
    "pharmacist_recommendations",
    "توصیههای تخصصی",
    "FileText",
    "specialist",
    "PARTIALLY_READY",
    {
      description: "پاسخ نهایی/توصیه درون پرونده.",
      reason: "فقط بخشی از پیامهای پرونده؛ ساختار توصیهٔ مستقل نداریم.",
      prerequisite: "ساختار توصیهٔ تخصصی.",
      destination: CONSULTATION_CASES,
      specialist: "pharmacist",
      category: "pharmacist",
    },
  ),
  F(
    "pharmacist_refill",
    "خدمات دارو و Refill",
    "Pill",
    "specialist",
    "PARTIALLY_READY",
    {
      description: "مدیریت موجودی و یادآوری تأمین مجدد.",
      reason: "ثبت درخواست نزد داروخانه فعال نیست.",
      prerequisite: "مسیر درخواست Refill.",
      destination: TREATMENT_HOME,
      specialist: "pharmacist",
      category: "pharmacist",
    },
  ),
  F(
    "pharmacist_favorite",
    "ذخیرهٔ داروساز",
    "Bookmark",
    "specialist",
    "NOT_READY",
    {
      description: "ذخیرهٔ متخصص در علاقهمندیها.",
      reason: "هیچ موجودیت/API برای علاقهمندی متخصصان وجود ندارد.",
      prerequisite: "مدل FavoriteSpecialist + API.",
      specialist: "pharmacist",
      category: "pharmacist",
    },
  ),

  // ── Specialist Services — Doctor (2.4) ────────────────────────────────────
  F("doctor_hub", "خدمات پزشک", "Stethoscope", "specialist", "READY", {
    description:
      "مرکز کشف پزشک و مسیرهای خدمات پزشکی؛ هر قابلیت وضعیت مستقل دارد.",
    destination: root(Routes.Root.HealthHubs, Routes.HealthHubs.Doctor),
    specialist: "doctor",
    category: "doctor",
  }),
  F("pharmacy_hub", "خدمات داروساز", "Pill", "specialist", "READY", {
    description:
      "مرکز کشف دارو، فروشگاه و خدمات داروسازی؛ خرید هنوز فعال نیست.",
    destination: root(Routes.Root.HealthHubs, Routes.HealthHubs.Pharmacy),
    specialist: "pharmacist",
    category: "pharmacist",
  }),
  F("doctor_directory", "مشاهدهٔ پزشکان", "Users", "specialist", "READY", {
    description: "فهرست پزشکان.",
    destination: root(
      Routes.Root.Professionals,
      Routes.Professionals.Directory,
      { role: "doctor" },
    ),
    specialist: "doctor",
    category: "doctor",
  }),
  F("doctor_search", "جستوجو و فیلتر پزشکان", "Search", "specialist", "READY", {
    description: "جست‌وجوی نام، عنوان، شهر و حوزهٔ فعالیت اظهارشدهٔ پزشکان.",
    destination: root(
      Routes.Root.Professionals,
      Routes.Professionals.Directory,
      { role: "doctor" },
    ),
    specialist: "doctor",
    category: "doctor",
  }),
  F(
    "doctor_specialties",
    "مشاهدهٔ تخصصها",
    "BadgeCheck",
    "specialist",
    "BLOCKED",
    {
      description: "فهرست تخصصهای پزشکی.",
      reason: DOCTOR_BLOCK,
      prerequisite: DOCTOR_PREREQ,
      specialist: "doctor",
      category: "doctor",
    },
  ),
  F("doctor_profile", "پروفایل پزشک", "UserRound", "specialist", "READY", {
    description: "انتخاب پزشک و مشاهدهٔ معرفی و سوابق عمومی؛ بدون نوبت‌دهی.",
    destination: root(
      Routes.Root.Professionals,
      Routes.Professionals.Directory,
      { role: "doctor" },
    ),
    specialist: "doctor",
    category: "doctor",
  }),
  F("doctor_booking", "رزرو وقت", "CalendarPlus", "specialist", "BLOCKED", {
    description: "رزرو نوبت پزشک.",
    reason: DOCTOR_BLOCK,
    prerequisite: DOCTOR_PREREQ,
    specialist: "doctor",
    category: "doctor",
  }),
  F(
    "doctor_communication",
    "ارتباط با پزشک",
    "MessageCircle",
    "specialist",
    "BLOCKED",
    {
      description: "گفتگو با پزشک.",
      reason: DOCTOR_BLOCK,
      prerequisite: DOCTOR_PREREQ,
      specialist: "doctor",
      category: "doctor",
    },
  ),
  F(
    "doctor_requests",
    "درخواستهای ثبتشده",
    "ClipboardList",
    "specialist",
    "BLOCKED",
    {
      description: "درخواستهای پزشک.",
      reason: DOCTOR_BLOCK,
      prerequisite: DOCTOR_PREREQ,
      specialist: "doctor",
      category: "doctor",
    },
  ),
  F("doctor_history", "تاریخچهٔ ارتباطات", "Clock", "specialist", "BLOCKED", {
    description: "تاریخچهٔ ارتباط با پزشک.",
    reason: DOCTOR_BLOCK,
    prerequisite: DOCTOR_PREREQ,
    specialist: "doctor",
    category: "doctor",
  }),
  F(
    "doctor_upcoming_appointments",
    "نوبتهای آینده",
    "CalendarCheck",
    "specialist",
    "BLOCKED",
    {
      description: "نوبتهای آینده.",
      reason: DOCTOR_BLOCK,
      prerequisite: DOCTOR_PREREQ,
      specialist: "doctor",
      category: "doctor",
    },
  ),
  F(
    "doctor_past_appointments",
    "نوبتهای گذشته",
    "CalendarX",
    "specialist",
    "BLOCKED",
    {
      description: "نوبتهای گذشته.",
      reason: DOCTOR_BLOCK,
      prerequisite: DOCTOR_PREREQ,
      specialist: "doctor",
      category: "doctor",
    },
  ),
  F(
    "doctor_follow_up",
    "پیگیری خدمات و مشاورههای قبلی",
    "RotateCcw",
    "specialist",
    "BLOCKED",
    {
      description: "پیگیری خدمات قبلی پزشک.",
      reason: DOCTOR_BLOCK,
      prerequisite: DOCTOR_PREREQ,
      specialist: "doctor",
      category: "doctor",
    },
  ),
  F("doctor_favorite", "ذخیرهٔ پزشک", "Bookmark", "specialist", "BLOCKED", {
    description: "پزشک در علاقهمندیها.",
    reason: DOCTOR_BLOCK,
    prerequisite: DOCTOR_PREREQ,
    specialist: "doctor",
    category: "doctor",
  }),
  F(
    "doctor_revisit",
    "مراجعهٔ مجدد به متخصص قبلی",
    "Repeat",
    "specialist",
    "BLOCKED",
    {
      description: "مشاورهٔ مجدد با همان پزشک.",
      reason: DOCTOR_BLOCK,
      prerequisite: DOCTOR_PREREQ,
      specialist: "doctor",
      category: "doctor",
    },
  ),

  // ── Other specialist families (2.4 + 3.8) ───────────────────────────────
  F("other_nutrition", "تغذیه", "Apple", "specialist", "COMING_SOON", {
    description: "خدمات تخصصی تغذیه.",
    reason: "سرویس و متخصصان تغذیه تعریف نشدهاند.",
    prerequisite: "کاتالوگ خدمت + متخصصان.",
    specialist: "other",
    category: "wellness",
  }),
  F("other_psychology", "روانشناسی", "Brain", "specialist", "COMING_SOON", {
    description: "خدمات تخصصی روانشناسی.",
    reason: "سرویس و متخصصان روانشناسی تعریف نشدهاند.",
    prerequisite: "کاتالوگ خدمت + متخصصان.",
    specialist: "other",
    category: "wellness",
  }),
  F(
    "other_caregiving",
    "خدمات مراقبتی",
    "HandHeart",
    "specialist",
    "PARTIALLY_READY",
    {
      description: "شبکهٔ مراقبت و وظایف مشترک (واقعی).",
      reason: "خدمات مراقبتی حرفهای جدید تعریف نشدهاند.",
      prerequisite: "کاتالوگ خدمات مراقبتی حرفهای.",
      destination: CARE_HOME,
      specialist: "other",
      category: "family",
    },
  ),
  F(
    "other_specialists",
    "سایر متخصصان سلامت",
    "UsersRound",
    "specialist",
    "COMING_SOON",
    {
      description: "سایر تخصصهای سلامت.",
      reason: "کاتالوگ تخصصها همچنان باز است (K04).",
      prerequisite: "تأیید فهرست نهایی تخصصها توسط مالک.",
      specialist: "other",
      category: "other",
    },
  ),
  F(
    "other_future_consultations",
    "مشاورههای تخصصی آینده",
    "Sparkles",
    "specialist",
    "COMING_SOON",
    {
      description: "مشاورههای تخصصی آینده.",
      reason: "تعریف نشدهاند.",
      prerequisite: "تعریف خدمت توسط مالک.",
      specialist: "other",
      category: "other",
    },
  ),

  // ── YARA Pro (2.5) ───────────────────────────────────────────────────────
  F("pro_intro", "معرفی ارزش Pro", "Crown", "pro", "READY", {
    description: "محورهای طراحیشدهٔ Pro (بدون وعدهٔ قیمتی/درمانی).",
    destination: PRO_LANDING,
  }),
  F("pro_benefits", "مزایای عضویت", "Sparkles", "pro", "READY", {
    description: "سه محور اعلامشدهٔ محصول.",
    destination: PRO_LANDING,
  }),
  F(
    "pro_free_vs_pro",
    "تفاوت رایگان و Pro",
    "LayoutGrid",
    "pro",
    "PARTIALLY_READY",
    {
      description: "وضعیت فعلی از سرور خوانده میشود.",
      reason: "فهرست قطعی تفاوتها منوط به تصمیم مالک است.",
      prerequisite: PRO_PURCHASE_PREREQ,
      destination: PLANS,
    },
  ),
  F("pro_limits", "محدودیتها و شرایط", "Info", "pro", "READY", {
    description: "توضیح شفاف: خرید در این نسخه فعال نیست.",
    destination: PRO_LANDING,
  }),
  F("pro_purchase_cta", "خرید / ارتقا", "CreditCard", "pro", "NOT_READY", {
    description: "خرید اشتراک.",
    reason: "قیمت/مدت پلنها `null` و درگاه پرداخت تأمین نشده است.",
    prerequisite: PRO_PURCHASE_PREREQ,
  }),
  F("pro_active_status", "وضعیت اشتراک فعال", "CircleCheck", "pro", "READY", {
    description: "وضعیت، تاریخ پایان و سهمیه از `/subscriptions/me`.",
    destination: PLANS,
  }),
  F("pro_quota_used", "سهمیههای استفادهشده", "TrendingUp", "pro", "READY", {
    description: "quota_used / quota_total واقعی.",
    destination: PLANS,
  }),
  F("pro_quota_remaining", "سهمیههای باقیمانده", "Wallet", "pro", "READY", {
    description: "quota_remaining و pro_quota واقعی.",
    destination: PLANS,
  }),
  F("pro_manage", "مدیریت اشتراک", "Settings", "pro", "PARTIALLY_READY", {
    description: "صفحهٔ پلنها و وضعیت واقعی.",
    reason: "لغو/تمدید پرداختی پیادهسازی نشده است.",
    prerequisite: PRO_PURCHASE_PREREQ,
    destination: PLANS,
  }),
  F(
    "pro_expiring",
    "اشتراک نزدیک به پایان / منقضی",
    "Hourglass",
    "pro",
    "PARTIALLY_READY",
    {
      description: "نمایش وضعیت و تاریخ پایان اعلامشده توسط سرور.",
      reason: "تمدید پرداختی پشتیبانی نمیشود.",
      prerequisite: PRO_PURCHASE_PREREQ,
      destination: PLANS,
    },
  ),
  F("pro_renew_cta", "تمدید اشتراک", "RefreshCw", "pro", "NOT_READY", {
    description: "تمدید پرداختی.",
    reason: PRO_PURCHASE_PREREQ,
    prerequisite: PRO_PURCHASE_PREREQ,
  }),

  // ── All Services (2.6) ──────────────────────────────────────────────────
  F(
    "all_doctor_services",
    "خدمات پزشک",
    "Stethoscope",
    "all",
    "PARTIALLY_READY",
    {
      description: "فهرست و پروفایل عمومی پزشکان؛ بدون نوبت‌دهی یا مشاوره.",
      reason: DOCTOR_BLOCK,
      prerequisite: DOCTOR_PREREQ,
      destination: root(
        Routes.Root.Professionals,
        Routes.Professionals.Directory,
        { role: "doctor" },
      ),
      category: "doctor",
    },
  ),
  F("all_pharmacist_services", "خدمات داروساز", "Pill", "all", "READY", {
    description: "دستهٔ خدمات داروساز.",
    destination: CONSULTATION_HOME,
    category: "pharmacist",
  }),
  F(
    "all_medication_services",
    "خدمات دارو",
    "PillBottle",
    "all",
    "PARTIALLY_READY",
    {
      description: "مدیریت دارو و موجودی.",
      reason: "ثبت درخواست Refill ناقص است.",
      prerequisite: "مسیر درخواست Refill.",
      destination: TREATMENT_HOME,
      category: "medication",
    },
  ),
  F(
    "all_consultation_services",
    "خدمات مشاوره",
    "MessagesSquare",
    "all",
    "READY",
    {
      description: "خانهٔ مشاوره و پروندهها.",
      destination: CONSULTATION_HOME,
      category: "consultation",
    },
  ),
  F("all_health_store", "فروشگاه سلامت", "ShoppingBag", "all", "COMING_SOON", {
    description: "فروشگاه خدمات و محصولات.",
    reason: "فروشگاه پیادهسازی نشده است.",
    prerequisite: STORE_PREREQ,
    category: "store",
  }),
  F("all_pro", "یارا پرو", "Crown", "all", "PARTIALLY_READY", {
    description: "پلنها و وضعیت.",
    reason: "خرید فعال نیست.",
    prerequisite: PRO_PURCHASE_PREREQ,
    destination: PLANS,
    category: "pro",
  }),
  F("all_family_care", "خدمات خانواده", "HeartHandshake", "all", "READY", {
    description: "شبکهٔ مراقبت و همراهان.",
    destination: CARE_HOME,
    category: "family",
  }),
  F("all_lab", "آزمایشگاه و خدمات سلامت", "TestTube", "all", "COMING_SOON", {
    description: "خدمات آزمایشگاهی و نتایج.",
    reason: "هیچ سرویس/صفحهای وجود ندارد.",
    prerequisite: "یکپارچهسازی آزمایشگاه + مجوز دسترسی.",
    category: "lab",
  }),
  F("all_wellness", "تندرستی", "Activity", "all", "COMING_SOON", {
    description: "خدمات تندرستی.",
    reason: "تعریف نشدهاند.",
    prerequisite: "تعریف خدمات توسط مالک.",
    category: "wellness",
  }),
  F("all_other", "سایر خدمات", "LayoutGrid", "all", "COMING_SOON", {
    description: "سایر خدمات آینده.",
    reason: "تعریف نشدهاند.",
    prerequisite: "تعریف خدمات توسط مالک.",
    category: "other",
  }),
  F(
    "all_service_search",
    "جستوجوی هوشمند خدمات",
    "Search",
    "all",
    "NOT_READY",
    {
      description: "جستوجو میان خدمات و متخصصان.",
      reason: "موتور جستوجو/فهرست متخصصان پیادهسازی نشده است.",
      prerequisite: "Smart Service Search + Directory.",
    },
  ),

  // ── My Activity (2.7) ──────────────────────────────────────────────────────
  F(
    "activity_submitted",
    "درخواستهای ثبتشده",
    "ClipboardList",
    "activity",
    "READY",
    {
      description: "همهٔ پروندهها از سرور.",
      destination: CONSULTATION_CASES,
    },
  ),
  F(
    "activity_pending",
    "درخواستهای در انتظار",
    "Hourglass",
    "activity",
    "READY",
    {
      description: "پروندههای در وضعیت انتظار.",
      destination: CONSULTATION_CASES,
    },
  ),
  F(
    "activity_completed",
    "درخواستهای تکمیلشده",
    "CircleCheck",
    "activity",
    "READY",
    {
      description: "پروندههای پایانیافته.",
      destination: CONSULTATION_CASES,
    },
  ),
  F("activity_cancelled", "درخواستهای لغوشده", "X", "activity", "READY", {
    description: "پروندههای لغوشده.",
    destination: CONSULTATION_CASES,
  }),
  F(
    "activity_doctor_chats",
    "گفتگوهای پزشک",
    "Stethoscope",
    "activity",
    "BLOCKED",
    {
      description: "گفتگوهای پزشک.",
      reason: DOCTOR_BLOCK,
      prerequisite: DOCTOR_PREREQ,
    },
  ),
  F(
    "activity_pharmacist_chats",
    "گفتگوهای داروساز",
    "MessagesSquare",
    "activity",
    "PARTIALLY_READY",
    {
      description: "پیامهای پروندهها.",
      reason: "نمای مستقل تاریخچه نداریم.",
      prerequisite: "نمای تاریخچهٔ گفتگوها.",
      destination: CONSULTATION_CASES,
    },
  ),
  F(
    "activity_consultation_history",
    "تاریخچهٔ مشاورهها",
    "Clock",
    "activity",
    "READY",
    {
      description: "فهرست پروندهها.",
      destination: CONSULTATION_CASES,
    },
  ),
  F(
    "activity_upcoming_appointments",
    "نوبتهای آینده",
    "CalendarCheck",
    "activity",
    "BLOCKED",
    {
      description: "نوبتهای آینده.",
      reason: DOCTOR_BLOCK,
      prerequisite: DOCTOR_PREREQ,
    },
  ),
  F(
    "activity_past_appointments",
    "تاریخچهٔ نوبتها",
    "CalendarX",
    "activity",
    "BLOCKED",
    {
      description: "تاریخچهٔ نوبتها.",
      reason: DOCTOR_BLOCK,
      prerequisite: DOCTOR_PREREQ,
    },
  ),
  F("activity_favorites", "علاقه‌مندی‌ها", "Bookmark", "activity", "READY", {
    description: "مقالات ذخیرهشدهٔ واقعی.",
    destination: SAVED_CONTENT,
  }),
  F(
    "activity_purchased",
    "خدمات خریداریشده",
    "Package",
    "activity",
    "NOT_READY",
    {
      description: "خدمات خریداریشده.",
      reason: "هیچ خرید/سفارش پرداختی در این نسخه انجام نمیشود.",
      prerequisite: STORE_PREREQ + " و " + PRO_PURCHASE_PREREQ,
    },
  ),
  F(
    "activity_order_status",
    "وضعیت سفارشها",
    "Truck",
    "activity",
    "NOT_READY",
    {
      description: "پیگیری سفارش.",
      reason: "سفارشی وجود ندارد.",
      prerequisite: STORE_PREREQ,
    },
  ),
  F(
    "activity_payment_followup",
    "پیگیری پرداختها",
    "CreditCard",
    "activity",
    "NOT_READY",
    {
      description: "وضعیت نامشخص پرداخت.",
      reason: "درگاه پرداخت تأمین نشده است.",
      prerequisite: PRO_PURCHASE_PREREQ,
    },
  ),
  F(
    "activity_specialist_followups",
    "توصیهها و پیگیریهای متخصصان",
    "FileText",
    "activity",
    "PARTIALLY_READY",
    {
      description: "پاسخهای درون پروندهها.",
      reason: "ساختار پیگیری مستقل نداریم.",
      prerequisite: "ساختار توصیهٔ تخصصی.",
      destination: CONSULTATION_CASES,
    },
  ),

  // ── Health Store (2.8) ─────────────────────────────────────────────────
  F(
    "store_categories",
    "دستهبندی محصولات و خدمات",
    "LayoutGrid",
    "store",
    "COMING_SOON",
    {
      description: "دستهبندی فروشگاه.",
      reason: "فروشگاه پیادهسازی نشده است.",
      prerequisite: STORE_PREREQ,
    },
  ),
  F("store_products", "مشاهدهٔ محصولات", "Package", "store", "COMING_SOON", {
    description: "فهرست محصولات.",
    reason: STORE_PREREQ,
    prerequisite: STORE_PREREQ,
  }),
  F("store_details", "جزئیات محصول", "Eye", "store", "COMING_SOON", {
    description: "جزئیات محصول.",
    reason: STORE_PREREQ,
    prerequisite: STORE_PREREQ,
  }),
  F("store_related", "پیشنهادهای مرتبط", "Sparkles", "store", "NOT_READY", {
    description: "پیشنهادهای مرتبط فروشگاهی.",
    reason: ENGINE_PREREQ,
    prerequisite: ENGINE_PREREQ,
  }),
  F("store_featured", "منتخبها", "Star", "store", "COMING_SOON", {
    description: "محصولات/خدمات منتخب.",
    reason: STORE_PREREQ,
    prerequisite: STORE_PREREQ,
  }),
  F("store_repurchase", "خرید مجدد", "RotateCcw", "store", "NOT_READY", {
    description: "خرید مجدد از سفارش قبلی.",
    reason: "سفارش قبلی و پرداخت وجود ندارد.",
    prerequisite: STORE_PREREQ,
  }),
  F("store_previous_orders", "سفارشهای قبلی", "Receipt", "store", "NOT_READY", {
    description: "تاریخچهٔ سفارشها.",
    reason: STORE_PREREQ,
    prerequisite: STORE_PREREQ,
  }),
  F("store_order_tracking", "پیگیری سفارش", "Truck", "store", "NOT_READY", {
    description: "پیگیری وضعیت سفارش.",
    reason: STORE_PREREQ,
    prerequisite: STORE_PREREQ,
  }),
  F("store_cart", "وضعیت سبد خرید", "ShoppingCart", "store", "COMING_SOON", {
    description: "سبد خرید.",
    reason: STORE_PREREQ,
    prerequisite: STORE_PREREQ,
  }),

  // ── Care Circle & Family (2.9) ──────────────────────────────────────────
  F(
    "care_family_access",
    "خدمات اعضای خانواده",
    "UsersRound",
    "care",
    "READY",
    {
      description: "شبکهٔ مراقبت و افراد تحت پوشش.",
      destination: COMPANION_PEOPLE,
    },
  ),
  F(
    "care_family_requests",
    "مدیریت درخواستهای خانوادگی",
    "ClipboardList",
    "care",
    "NOT_READY",
    {
      description: "درخواستهای خدماتی اعضا.",
      reason: "هیچ API برای درخواست خدماتی خانوادگی وجود ندارد.",
      prerequisite: "مدل درخواست خدمات family-scoped + مجوزها.",
    },
  ),
  F(
    "care_member_tracking",
    "پیگیری خدمات اعضا",
    "MapPin",
    "care",
    "NOT_READY",
    {
      description: "پیگیری خدمات اعضا متناسب با مجوز.",
      reason: "بدون مدل مجوز family-scoped نمیتوان داده نشان داد.",
      prerequisite: "سطوح دسترسی و رضایت اعضا.",
    },
  ),
  F(
    "care_suggestions",
    "پیشنهاد خدمات مراقبتی",
    "Lightbulb",
    "care",
    "NOT_READY",
    {
      description: "پیشنهاد خدمات مراقبتی.",
      reason: ENGINE_PREREQ,
      prerequisite: ENGINE_PREREQ,
    },
  ),
  F(
    "care_permissions",
    "مدیریت ارتباطات مجاز",
    "ShieldCheck",
    "care",
    "READY",
    {
      description: "سطوح دسترسی و وظایف مشترک واقعی.",
      destination: root(
        Routes.Root.CareNetwork,
        Routes.CareNetwork.Permissions,
      ),
    },
  ),
  F("care_shared_tasks", "وظایف مشترک", "ListChecks", "care", "READY", {
    description: "وظایف مشترک Care Circle.",
    destination: root(Routes.Root.CareNetwork, Routes.CareNetwork.Tasks),
  }),
  F("care_handovers", "تحویل مراقبت", "HandCoins", "care", "READY", {
    description: "تحویلهای مراقبتی.",
    destination: root(Routes.Root.CareNetwork, Routes.CareNetwork.Handovers),
  }),
  F("care_calendar", "تقویم مراقبت", "CalendarDays", "care", "READY", {
    description: "تقویم مشترک.",
    destination: root(Routes.Root.CareNetwork, Routes.CareNetwork.Calendar),
  }),
  F("care_privacy_note", "حریم خصوصی و رضایت", "Lock", "care", "READY", {
    description: "هیچ دادهٔ عضوی بدون مجوز نمایش داده نمیشود.",
    destination: CARE_HOME,
  }),

  // ── Phase 3 — future-ready architecture ───────────────────────────────────
  F(
    "future_smart_refill_reminder",
    "یادآوری هوشمند تمدید دارو",
    "Bell",
    "future",
    "PARTIALLY_READY",
    {
      description: "آستانهٔ یادآوری موجودی واقعی است.",
      reason: "زمانبندی هوشمند مبتنی بر الگو پیادهسازی نشده است.",
      prerequisite: "Smart Refill Reminder engine.",
      destination: TREATMENT_HOME,
    },
  ),
  F(
    "future_appointment_reminder",
    "یادآوری نوبتهای آینده",
    "AlarmClock",
    "future",
    "BLOCKED",
    {
      description: "یادآوری نوبت.",
      reason: DOCTOR_BLOCK,
      prerequisite: DOCTOR_PREREQ,
    },
  ),
  F(
    "future_personalized_discovery",
    "کشف خدمات شخصیسازی شده",
    "Compass",
    "future",
    "NOT_READY",
    {
      description: "کشف خدمات مرتبط با نیاز کاربر.",
      reason: ENGINE_PREREQ,
      prerequisite: ENGINE_PREREQ,
    },
  ),
  F(
    "future_smart_search",
    "جستوجوی هوشمند خدمات",
    "Search",
    "future",
    "NOT_READY",
    {
      description: "جستوجو میان خدمات و متخصصان.",
      reason: "فهرست متخصصان و موتور جستوجو وجود ندارد.",
      prerequisite: "Directory + Search engine.",
    },
  ),
  F(
    "future_ai_concierge",
    "دستیار راهنمای خدمات (AI)",
    "Bot",
    "future",
    "NOT_READY",
    {
      description: "راهنمایی برای انتخاب مسیر مناسب.",
      reason: "هیچ سرویس AI/Concierge تأییدشده ای وجود ندارد.",
      prerequisite: "تأمینکنندهٔ AI + تأیید حقوقی/بالینی.",
    },
  ),
  F(
    "future_bundle_medication",
    "بستهٔ Medication Care",
    "Package",
    "future",
    "NOT_READY",
    {
      description: "خدمات دارو و داروساز.",
      reason: "بستههای خدماتی تعریف/قیمتگذاری نشدهاند.",
      prerequisite: "Service Bundles + قیمتگذاری.",
    },
  ),
  F(
    "future_bundle_doctor",
    "بستهٔ Doctor Care",
    "Stethoscope",
    "future",
    "BLOCKED",
    {
      description: "رزرو، ارتباط و پیگیری پزشک.",
      reason: DOCTOR_BLOCK,
      prerequisite: DOCTOR_PREREQ + " + Service Bundles.",
    },
  ),
  F(
    "future_bundle_family",
    "بستهٔ Family Care",
    "HeartHandshake",
    "future",
    "NOT_READY",
    {
      description: "خدمات خانوادگی و Care Circle.",
      reason: "بستهها تعریف نشدهاند.",
      prerequisite: "Service Bundles + قیمتگذاری.",
    },
  ),
  F("future_loyalty_points", "امتیاز وفاداری", "Award", "future", "NOT_READY", {
    description: "امتیاز وفاداری.",
    reason: "سیستم وفاداری پیادهسازی نشده است.",
    prerequisite: "Loyalty engine.",
  }),
  F("future_referral", "معرفی دوستان", "Share2", "future", "PARTIALLY_READY", {
    description: "اشتراکگذاری لینک معرفی (واقعی در تنظیمات).",
    reason: "ثبت/پاداش معرفی پیادهسازی نشده است.",
    prerequisite: "Referral tracking + پاداش.",
    destination: route(Routes.Settings.Hub),
  }),
  F(
    "future_exclusive_offers",
    "پیشنهادهای اختصاصی",
    "Gift",
    "future",
    "NOT_READY",
    {
      description: "پیشنهادهای اختصاصی.",
      reason: ENGINE_PREREQ,
      prerequisite: ENGINE_PREREQ,
    },
  ),
  F(
    "future_personal_discounts",
    "تخفیفهای شخصی",
    "Percent",
    "future",
    "NOT_READY",
    {
      description: "تخفیفهای شخصی.",
      reason: "قیمتگذاری پلنها باز است.",
      prerequisite: PRO_PURCHASE_PREREQ,
    },
  ),
  F(
    "future_loyalty_benefits",
    "مزایای کاربران وفادار",
    "Medal",
    "future",
    "NOT_READY",
    {
      description: "مزایای وفاداری.",
      reason: "سیستم وفاداری پیادهسازی نشده است.",
      prerequisite: "Loyalty engine.",
    },
  ),

  // ── Phase 3.8 — remaining expansion items ─────────────────────────────────
  F(
    "future_save_specialists",
    "ذخیرهٔ متخصصان",
    "BookmarkCheck",
    "future",
    "NOT_READY",
    {
      description: "ذخیرهٔ پزشک/داروساز.",
      reason: "مدل FavoriteSpecialist وجود ندارد.",
      prerequisite: "مدل FavoriteSpecialist + API.",
    },
  ),
  F(
    "future_repeat_consultation",
    "مشاورهٔ مجدد",
    "Repeat",
    "future",
    "PARTIALLY_READY",
    {
      description: "ثبت پروندهٔ جدید (واقعی).",
      reason: "انتخاب همان متخصص قبلی پیادهسازی نشده است.",
      prerequisite: "مسیر «مشاورهٔ مجدد».",
      destination: NEW_CASE,
    },
  ),
  F(
    "future_post_consultation_followup",
    "پیگیری پس از مشاوره",
    "RefreshCw",
    "future",
    "PARTIALLY_READY",
    {
      description: "اعتراض/نظرسنجی/گزارش در پنل چرخه (واقعی).",
      reason: "صفحهٔ مستقل پیگیری وجود ندارد.",
      prerequisite: "صفحهٔ پیگیری پس از مشاوره.",
      destination: CONSULTATION_CASES,
    },
  ),
  F(
    "future_prescription_review",
    "بررسی نسخه با نظارت حرفهای",
    "FileText",
    "future",
    "NOT_READY",
    {
      description: "بررسی نسخه توسط متخصص.",
      reason: "سرویس بررسی نسخه پیادهسازی نشده است.",
      prerequisite: "سرویس بررسی نسخه + مجوز.",
    },
  ),
  F(
    "future_drug_interaction",
    "بررسی تداخل دارویی با نظارت حرفهای",
    "FlaskConical",
    "future",
    "PARTIALLY_READY",
    {
      description: "جستوجوی تداخل (دادهٔ کاتالوگ واقعی است).",
      reason: "نظارت حرفهای/تأیید بالینی پیادهسازی نشده است.",
      prerequisite: "تأیید بالینی و نظارت داروساز.",
      destination: TREATMENT_HOME,
    },
  ),
  F(
    "future_lab_services",
    "خدمات آزمایشگاهی و نتایج",
    "TestTube",
    "future",
    "NOT_READY",
    {
      description: "خدمات آزمایشگاهی و نتایج.",
      reason: "هیچ یکپارچهسازی آزمایشگاهی وجود ندارد.",
      prerequisite: "یکپارچهسازی آزمایشگاه + مجوزها.",
    },
  ),
  F(
    "future_referral_services",
    "ارجاع به خدمات دیگر",
    "Waypoints",
    "future",
    "NOT_READY",
    {
      description: "ارجاع به سایر خدمات.",
      reason: "مسیر ارجاع در APP وجود ندارد.",
      prerequisite: "Referral workflow.",
    },
  ),
  F(
    "future_care_pathways",
    "پیشنهاد مسیرهای مراقبتی",
    "Route",
    "future",
    "NOT_READY",
    {
      description: "مسیرهای مراقبتی شخصی.",
      reason: ENGINE_PREREQ,
      prerequisite: ENGINE_PREREQ,
    },
  ),
]);

/** A feature is pressable ONLY when it is READY or PARTIALLY_READY. */
export function isActionable(status: ServiceReadiness): boolean {
  return status === "READY" || status === "PARTIALLY_READY";
}

export function featuresByGroup(
  group: ServiceGroup,
): readonly ServiceFeature[] {
  return SERVICE_HUB_FEATURES.filter((f) => f.group === group);
}

export function featuresByCategory(
  category: string,
): readonly ServiceFeature[] {
  return SERVICE_HUB_FEATURES.filter((f) => f.category === category);
}

export const READINESS_LABELS: Record<ServiceReadiness, string> = {
  READY: "فعال",
  PARTIALLY_READY: "بخشی آماده",
  NOT_READY: "در حال آمادهسازی",
  BLOCKED: "غیرفعال",
  COMING_SOON: "به زودی",
};

export const READINESS_CHIP: Record<
  ServiceReadiness,
  "success" | "warning" | "error" | "info" | "neutral"
> = {
  READY: "success",
  PARTIALLY_READY: "warning",
  NOT_READY: "neutral",
  BLOCKED: "error",
  COMING_SOON: "info",
};
