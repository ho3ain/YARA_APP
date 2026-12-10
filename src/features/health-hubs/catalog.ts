/** Frozen mission order. Readiness is evidence-based; no commerce/ranking inference. */
import type { IconName } from "@/src/components/ui/AppIcon";
import type { ServiceReadiness } from "@/src/features/service-hub/catalog/serviceHubCatalog";
export type HubKind = "doctor" | "pharmacy";
export type HubAction =
  | "doctorDirectory"
  | "pharmacistDirectory"
  | "doctorCity"
  | "doctorConsultation"
  | "doctorMatching"
  | "doctorBooking"
  | "doctorLab"
  | "catalog"
  | "drugInteractions"
  | "medicationGuide"
  | "pharmacies"
  | "teamConsultation"
  | "consultations"
  | "reminders"
  | "store";
export type HubFeature = {
  id: string;
  title: string;
  description: string;
  icon: IconName;
  status: ServiceReadiness;
  reason?: string;
  capability: string;
  action?: HubAction;
};
const feature = (
  id: string,
  title: string,
  description: string,
  icon: IconName,
  status: ServiceReadiness,
  capability: string,
  action?: HubAction,
  reason?: string,
): HubFeature => ({
  id,
  title,
  description,
  icon,
  status,
  capability,
  action,
  reason,
});
const DOCTOR = "خدمات درمانی پزشک و ظرفیت نوبت هنوز فعال نشده‌اند.";
const COMMERCE = "فروش محصول، قیمت و موجودی قابل خرید هنوز در دسترس نیست.";
export const DOCTOR_ACTIONS: readonly HubFeature[] = [
  feature(
    "urgent",
    "مشاوره فوری با پزشک",
    "تطبیق هوشمند و اتصال به پزشک آنلاین",
    "MessagesSquare",
    "READY",
    "doctor.consultation",
    "doctorMatching",
  ),
  feature(
    "findDoctor",
    "یافتن پزشک",
    "جست‌وجو میان پزشکان و تخصص‌ها",
    "Search",
    "READY",
    "professionals.directory",
    "doctorDirectory",
  ),
  feature(
    "lab",
    "تحلیل برگه آزمایش",
    "ثبت پرونده و بررسی تخصصی نتیجهٔ آزمایش",
    "FlaskConical",
    "READY",
    "doctor.lab_review",
    "doctorLab",
  ),
  feature(
    "nearDoctor",
    "پزشکان اطراف شما",
    "جست‌وجو براساس شهر و موقعیت",
    "MapPin",
    "PARTIALLY_READY",
    "professionals.city",
    "doctorCity",
    "فیلتر شهر فعال است.",
  ),
  feature(
    "earliest",
    "رزرو نوبت پزشک",
    "مشاهده زمان‌های نوبت‌دهی و رزرو",
    "CalendarClock",
    "READY",
    "doctor.slots",
    "doctorBooking",
  ),
  feature(
    "prescriptionReview",
    "بررسی نسخه",
    "بررسی نسخه توسط متخصص",
    "FileCheck2",
    "READY",
    "doctor.prescription_review",
    "doctorLab",
  ),
  feature(
    "secondOpinion",
    "دریافت نظر تخصصی دوم",
    "ارزیابی مستقل و محرمانه",
    "ScanHeart",
    "COMING_SOON",
    "future.second_opinion",
    undefined,
    "به‌زودی؛ هیچ پرونده یا اطلاعات پزشکی از این گزینه ارسال نمی‌شود.",
  ),
];
export const PHARMACY_ACTIONS: readonly HubFeature[] = [
  feature(
    "inquiry",
    "استعلام دارو",
    "جست‌وجوی اطلاعات مرجع دارو",
    "Search",
    "PARTIALLY_READY",
    "medication.catalog",
    "catalog",
    "اطلاعات دارو فعال است؛ امکان تهیه و موجودی هنوز قابل استعلام نیست.",
  ),
  feature(
    "interactions",
    "بررسی تداخلات دارویی",
    "بررسی با داروهای فعال حساب شما",
    "ShieldAlert",
    "PARTIALLY_READY",
    "medication.interactions",
    "drugInteractions",
    "برای بیمارِ صاحب حساب؛ نتیجهٔ خالی به معنی بی‌خطر بودن نیست.",
  ),
  feature(
    "usage",
    "نحوه مصرف دارو",
    "اطلاعات ثبت‌شده و پرسش از تیم",
    "BookOpen",
    "PARTIALLY_READY",
    "medication.reference",
    "medicationGuide",
    "دوز یا دستور مصرف شخصی تولید نمی‌شود.",
  ),
  feature(
    "nearPharmacy",
    "نزدیک‌ترین داروخانه",
    "فهرست واقعی و بررسی نشانی",
    "MapPin",
    "PARTIALLY_READY",
    "pharmacy.directory",
    "pharmacies",
    "فهرست و نشانی فعال‌اند؛ رتبه‌بندی فاصله و ساعت کاری موجود نیست.",
  ),
  feature(
    "supplements",
    "سفارش مکمل",
    "دسترسی به مکمل‌ها و ویتامین‌ها",
    "PackagePlus",
    "NOT_READY",
    "store.supplements",
    undefined,
    COMMERCE,
  ),
  feature(
    "sendPrescription",
    "ارسال نسخه",
    "ارسال امن برای تهیهٔ دارو",
    "FileUp",
    "NOT_READY",
    "store.prescription_upload",
    undefined,
    "فلو ارسال نسخه برای خرید در اپ آماده نیست.",
  ),
  feature(
    "reorder",
    "سفارش مجدد",
    "خرید دوباره با بررسی موجودی",
    "RotateCcw",
    "NOT_READY",
    "store.reorder",
    undefined,
    "سابقهٔ خرید محصول و شرایط سفارش مجدد در دسترس نیست.",
  ),
  feature(
    "barcode",
    "اسکن بارکد",
    "یافتن محصول با کد بسته‌بندی",
    "ScanBarcode",
    "NOT_READY",
    "store.barcode",
    undefined,
    "نگاشت بارکد به کاتالوگ و فلو اسکن آماده نیست.",
  ),
  feature(
    "tracking",
    "پیگیری سفارش",
    "وضعیت خرید و تحویل محصول",
    "Truck",
    "NOT_READY",
    "store.orders",
    undefined,
    "سفارش محصول با پروندهٔ مشاوره متفاوت است؛ API سفارش محصول وجود ندارد.",
  ),
  feature(
    "pharmacist",
    "مشاوره با داروساز",
    "معرفی متخصصان و ارتباط با تیم",
    "MessagesSquare",
    "PARTIALLY_READY",
    "pharmacist.team_consultation",
    "pharmacistDirectory",
    "پروفایل‌ها و مشاورهٔ تیم فعال‌اند؛ تخصیص به فرد منتخب فعال نیست.",
  ),
];
export const MEDICAL_SERVICES: readonly HubFeature[] = [
  feature(
    "medicalConsultation",
    "مشاوره پزشکی",
    "متنی، صوتی و تصویری؛ آغاز غربالگری و گفت‌وگو با پزشک.",
    "Stethoscope",
    "READY",
    "doctor.consultation",
    "doctorConsultation",
  ),
  feature(
    "appointment",
    "رزرو نوبت",
    "انتخاب تخصص و پزشک، سپس مشاهده و رزرو نوبت.",
    "CalendarDays",
    "READY",
    "doctor.appointments",
    "doctorBooking",
  ),
  feature(
    "homeVisit",
    "ویزیت در منزل",
    "تطبیق با پزشکان فعال و تعیین زمان خدمت.",
    "HousePlus",
    "READY",
    "doctor.home_visit",
    "doctorMatching",
  ),
];
export type HubSection = {
  id: string;
  title: string;
  icon: IconName;
  status: ServiceReadiness;
  capability: string;
  reason?: string;
};
const section = (
  id: string,
  title: string,
  icon: IconName,
  status: ServiceReadiness,
  capability: string,
  reason?: string,
): HubSection => ({ id, title, icon, status, capability, reason });
export const DOCTOR_SECTIONS: readonly HubSection[] = [
  section(
    "search",
    "پزشک مناسب را پیدا کنید",
    "Search",
    "READY",
    "professionals.directory",
  ),
  section(
    "quickActions",
    "دسترسی سریع",
    "LayoutGrid",
    "PARTIALLY_READY",
    "doctor.quick_actions",
  ),
  section(
    "personalized",
    "برای شما",
    "Compass",
    "COMING_SOON",
    "future.recommendations",
    "پیشنهادهای شخصی هنوز فعال نشده‌اند.",
  ),
  section(
    "sponsored",
    "کمپین خدمات پزشکی",
    "Megaphone",
    "NOT_READY",
    "ads.doctor",
    "کمپین معتبر و بدون هدف‌گیری سلامت برای این جایگاه متصل نشده است.",
  ),
  section(
    "services",
    "خدمات اصلی پزشکی",
    "Stethoscope",
    "BLOCKED",
    "doctor.services",
    DOCTOR,
  ),
  section(
    "leaderboard",
    "جدول پزشکان",
    "Trophy",
    "COMING_SOON",
    "future.doctor_ranking",
    "رتبه‌بندی معتبر هنوز در دسترس نیست.",
  ),
  section(
    "featured",
    "پزشکان منتخب",
    "UserRoundCheck",
    "NOT_READY",
    "doctor.featured",
    "هنوز فهرست منتخب معتبری برای نمایش نداریم.",
  ),
  section(
    "specialties",
    "مرور براساس تخصص",
    "Shapes",
    "PARTIALLY_READY",
    "professionals.specialties",
    "حوزه‌های ثبت‌شده در پروفایل‌ها؛ نه فهرست تخصص‌های تأییدشده.",
  ),
  section(
    "recent",
    "پزشکانی که اخیراً دیده‌اید",
    "History",
    "READY",
    "local.session_history",
  ),
  section(
    "continue",
    "ادامهٔ مسیر مراقبت",
    "Route",
    "BLOCKED",
    "doctor.care_continuation",
    "درخواست پزشکی قابل ادامه هنوز در دسترس نیست.",
  ),
  section(
    "appointments",
    "نوبت‌های پیش رو",
    "CalendarDays",
    "BLOCKED",
    "doctor.appointments",
    "با فعال‌شدن رزرو، نوبت‌های واقعی اینجا نمایش داده می‌شوند.",
  ),
  section(
    "trusted",
    "پزشکان با هویت تأییدشده",
    "BadgeCheck",
    "READY",
    "professionals.verified",
  ),
  section(
    "campaigns",
    "کمپین‌های سلامت",
    "HeartHandshake",
    "NOT_READY",
    "doctor.health_campaigns",
    "کمپین عمومی معتبر برای این صفحه متصل نشده است.",
  ),
  section(
    "reviews",
    "تجربه‌ها و روایت‌های کاربران",
    "MessageSquareQuote",
    "NOT_READY",
    "doctor.reviews",
    "هنوز بازخورد مجاز و معتبری برای نمایش نداریم.",
  ),
  section(
    "consultations",
    "مشاوره‌های پزشکی من",
    "MessagesSquare",
    "BLOCKED",
    "doctor.consultation_history",
    "مشاورهٔ پزشک هنوز فعال نیست؛ پرونده‌های داروسازی در این بخش نمایش داده نمی‌شوند.",
  ),
];
export const PHARMACY_SECTIONS: readonly HubSection[] = [
  section(
    "search",
    "دارو و محصول موردنیازتان",
    "Search",
    "PARTIALLY_READY",
    "medication.catalog",
    COMMERCE,
  ),
  section(
    "quickActions",
    "عملیات دارویی",
    "LayoutGrid",
    "PARTIALLY_READY",
    "pharmacy.quick_actions",
  ),
  section(
    "personalized",
    "برای شما",
    "Compass",
    "COMING_SOON",
    "future.recommendations",
    "پیشنهادهای شخصی هنوز فعال نشده‌اند.",
  ),
  section(
    "sponsored",
    "کمپین‌های فروشگاه",
    "Megaphone",
    "NOT_READY",
    "ads.pharmacy",
    "کمپین تجاری معتبر برای این جایگاه متصل نشده است.",
  ),
  section(
    "showcase",
    "ویترین محصولات",
    "ShoppingBag",
    "NOT_READY",
    "store.showcase",
    COMMERCE,
  ),
  section(
    "categories",
    "دسته‌بندی محصولات",
    "Shapes",
    "NOT_READY",
    "store.categories",
    "دسته‌های قابل خرید باید به محصول واقعی و موجود متصل شوند.",
  ),
  section(
    "bestsellers",
    "پرفروش‌ها",
    "ChartNoAxesCombined",
    "NOT_READY",
    "store.sales",
    "دادهٔ معتبر فروش محصول در دسترس نیست.",
  ),
  section(
    "trending",
    "محصولات ترند",
    "TrendingUp",
    "NOT_READY",
    "store.trends",
    "رشد تقاضا در بازهٔ زمانی مشخص هنوز قابل دریافت نیست.",
  ),
  section(
    "leaderboard",
    "جدول داروسازان",
    "Trophy",
    "COMING_SOON",
    "future.pharmacist_ranking",
    "رتبه‌بندی معتبر هنوز در دسترس نیست.",
  ),
  section(
    "deals",
    "تخفیف‌ها و پیشنهادها",
    "Tags",
    "NOT_READY",
    "store.deals",
    "پیشنهاد فروش معتبر و شرایط تخفیف در دسترس نیست.",
  ),
  section(
    "purchased",
    "خریدهای اخیر شما",
    "ReceiptText",
    "NOT_READY",
    "store.purchase_history",
    "با فعال‌شدن خرید، محصولات سفارش‌های واقعی اینجا نمایش داده می‌شوند.",
  ),
  section(
    "buyAgain",
    "دوباره بخرید",
    "RotateCcw",
    "NOT_READY",
    "store.reorder",
    "سفارش مجدد به سابقهٔ خرید، موجودی، قیمت و شرایط نسخه نیاز دارد.",
  ),
  section(
    "favorites",
    "علاقه‌مندی‌های شما",
    "Heart",
    "NOT_READY",
    "store.favorites",
    "علاقه‌مندی محصول هنوز فعال نشده است؛ با محتوای ذخیره‌شده متفاوت است.",
  ),
  section(
    "brands",
    "برندهای محبوب",
    "Award",
    "NOT_READY",
    "store.brands",
    "معیار محبوبیت و فهرست برندهای فروشگاه در دسترس نیست.",
  ),
  section(
    "new",
    "تازه‌واردها",
    "PackagePlus",
    "NOT_READY",
    "store.new_arrivals",
    "محصول تازه باید علاوه بر تاریخ معتبر، موجودی قابل خرید داشته باشد.",
  ),
  section(
    "nearby",
    "داروخانه‌های نزدیک شما",
    "MapPin",
    "PARTIALLY_READY",
    "pharmacy.directory",
    "فهرست و نشانی فعال‌اند؛ فاصله و باز یا بسته بودن قابل تأیید نیست.",
  ),
  section(
    "orders",
    "پیگیری سفارش",
    "Truck",
    "NOT_READY",
    "store.orders",
    "سفارش خرید محصول هنوز فعال نشده است.",
  ),
  section(
    "reminder",
    "یادآوری دارو",
    "BellRing",
    "READY",
    "existing.medication_reminders",
  ),
  section(
    "ask",
    "از داروساز بپرسید",
    "MessagesSquare",
    "PARTIALLY_READY",
    "pharmacist.team_consultation",
    "ارتباط با تیم فعال است؛ انتخاب فرد برای تخصیص هنوز پشتیبانی نمی‌شود.",
  ),
];
export const DOCTOR_RANK_TABS = [
  "محبوب‌ترین",
  "فعال‌ترین",
  "بالاترین امتیاز",
  "نزدیک‌ترین",
  "زودترین نوبت",
] as const;
export const PHARMACY_RANK_TABS = [
  "محبوب‌ترین",
  "بالاترین امتیاز",
  "فعال‌ترین",
  "سریع‌ترین پاسخ‌گویی",
  "نزدیک‌ترین",
] as const;
export const SHOWCASE_TABS = [
  "منتخب یارا",
  "پرفروش‌ها",
  "تازه‌واردها",
  "پیشنهادهای ویژه",
  "محبوب کاربران",
] as const;
/** Design coverage only. Not catalog data and never active category destinations. */
export const FUTURE_PRODUCT_CATEGORIES = [
  ["مکمل‌ها و ویتامین‌ها", "Pill"],
  ["مراقبت پوست و مو", "Sparkles"],
  ["بهداشت فردی", "Droplets"],
  ["سلامت دهان و دندان", "Smile"],
  ["مادر و کودک", "Baby"],
  ["تجهیزات پزشکی", "Stethoscope"],
  ["مراقبت و سلامت", "HeartPulse"],
  ["ورزش و تغذیه", "Dumbbell"],
  ["داروهای بدون نسخه", "Package"],
] as const;
export const canUseFeature = (item: HubFeature) =>
  (item.status === "READY" || item.status === "PARTIALLY_READY") &&
  Boolean(item.action);

/** Role gates mirror existing controller authorization; they never broaden it. */
export function actionsForIdentity(
  items: readonly HubFeature[],
  identity: {
    isPatient: boolean;
    canReadCatalog: boolean;
    canReadPharmacies: boolean;
  },
): readonly HubFeature[] {
  return items.map((item) => {
    const denied =
      item.action === "drugInteractions"
        ? !identity.isPatient
        : ["catalog", "medicationGuide"].includes(item.action ?? "")
          ? !identity.canReadCatalog
          : item.action === "pharmacies"
            ? !identity.canReadPharmacies
            : false;
    return denied
      ? {
          ...item,
          action: undefined,
          status: "BLOCKED" as const,
          reason:
            "این قابلیت با نقش فعلی یا بدون زمینهٔ مجاز بیمار در دسترس نیست.",
        }
      : item;
  });
}
