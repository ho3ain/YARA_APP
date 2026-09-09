/**
 * Help topics — the real help corpus of YARA.
 *
 * EVERY entry describes a flow that exists in THIS build and was verified
 * against the source (routes, screens, endpoints). The previous FAQ contained
 * a fabricated how-to («دکمه توقف یادآوری‌ها» — no such control exists anywhere
 * in the app); a help center that invents product behavior is worse than no
 * help center, so this corpus is deliberately small and true.
 *
 * Actions are a CLOSED set of real destinations (Help → Answer → Action):
 * `kind` maps to a canonical route in the screen; a test pins the mapping so a
 * fabricated destination cannot sneak in.
 */

export type HelpTopicId =
  | "add-medication"
  | "connection-code"
  | "connection-accesses"
  | "caregiver-add"
  | "streak"
  | "data-export-erase"
  | "account-security"
  | "logout"
  | "reminder-management"
  | "contact";

/** Only destinations that actually exist in the navigation tree. */
export type HelpTopicActionKind =
  | "treatment-tab"
  | "care-network-create"
  | "care-network-enter-code"
  | "settings-data"
  | "settings-consents"
  | "settings-security";

export type HelpTopicAction = {
  kind: HelpTopicActionKind;
  /** Persian label for the action row under the answer. */
  label: string;
};

export type HelpTopic = {
  id: HelpTopicId;
  question: string;
  answer: string;
  /** Extra search terms beyond question/answer text. */
  keywords?: string[];
  action?: HelpTopicAction;
};

export const HELP_TOPICS: HelpTopic[] = [
  {
    id: "add-medication",
    question: "چطور یک دارو اضافه کنم؟",
    answer:
      "در تب «درمان»، در بخش داروها دکمهٔ افزودن را بزنید. دارو را از فهرست جستجو کنید و برنامهٔ مصرفش را تنظیم کنید؛ اگر داروی شما در فهرست نبود، می‌توانید آن را به‌صورت دلخواه بسازید.",
    keywords: ["داروخانه", "دستور دارو", "مصرف"],
    action: { kind: "treatment-tab", label: "رفتن به درمان" },
  },
  {
    id: "connection-code",
    question: "کد اتصال چطور کار می‌کند؟",
    answer:
      "هر درخواست اتصال یک کد ۶ رقمی و یک کد QR دارد که فقط ۱۰ دقیقه معتبر است. کد یا QR را فقط در اختیار همان فرد یا سازمان موردنظر بگذارید؛ پس از پذیرش طرف مقابل، اتصال فعال می‌شود.",
    keywords: ["کیو آر", "qr", "درخواست اتصال", "انقضا"],
  },
  {
    id: "connection-accesses",
    question: "یک اتصال چه دسترسی‌هایی دارد؟",
    answer:
      "هنگام پذیرش یک درخواست اتصال، فهرست دقیق دسترسی‌ها (مثل مشاهدهٔ داروها یا یادآورها) نمایش داده می‌شود و فقط با تأیید شما فعال می‌شود. این دسترسی‌ها را هر زمان می‌توانید از جزئیات همان اتصال ویرایش یا لغو کنید.",
    keywords: ["دسترسی", "حریم خصوصی", "لغو"],
  },
  {
    id: "caregiver-add",
    question: "چطور مراقب یا عضو خانواده را اضافه کنم؟",
    answer:
      "از کارت «مراقب و خانواده» در همین صفحه کد اتصال بسازید و کد یا QR را با فرد موردنظر در میان بگذارید. او با وارد کردن کد درخواست را می‌بیند و پس از تأیید، به اطلاعات شما با همان دسترسی‌های انتخابی متصل می‌شود.",
    keywords: ["مراقبت", "خانواده", "دعوت"],
    action: { kind: "care-network-create", label: "ایجاد کد اتصال" },
  },
  {
    id: "streak",
    question: "استریک چیست و چطور محاسبه می‌شود؟",
    answer:
      "استریک روزهای پیوستهٔ مصرف شما را در صفحهٔ «امروز» نشان می‌دهد. این عدد از سمت سرور محاسبه می‌شود؛ تا زمانی که اطلاعات معتبر نباشد، عددی نمایش داده نمی‌شود.",
    keywords: ["امروز", "پیوسته", "مصرف"],
  },
  {
    id: "data-export-erase",
    question: "اطلاعات من کجاست و چطور می‌توانم آن‌ها را ببینم یا حذف کنم؟",
    answer:
      "در «پروفایل ← جزئیات حساب ← حساب و داده‌های من» فهرست کامل داده‌های شما و خروجی CSV قابل دریافت است و می‌توانید درخواست حذف دائمی بدهید. حذف با تأیید دومرحله‌ای (کد ایمیل و عبارت تأیید) انجام می‌شود.",
    keywords: ["خروجی", "csv", "حذف حساب", "داده‌ها"],
    action: { kind: "settings-data", label: "مشاهدهٔ داده‌های من" },
  },
  {
    id: "account-security",
    question: "چطور حسابم را امن‌تر کنم؟",
    answer:
      "در «پروفایل ← حساب و امنیت ← امنیت و ورود» می‌توانید قفل برنامه با PIN را فعال کنید. ورود دوباره همیشه با کد تأیید شمارهٔ موبایل انجام می‌شود؛ در این نسخه ورود بیومتریک در دسترس نیست.",
    keywords: ["رمز", "pin", "قفل", "امنیت"],
    action: { kind: "settings-security", label: "امنیت و ورود" },
  },
  {
    id: "logout",
    question: "اگر از حساب خارج شوم چه می‌شود؟",
    answer:
      "با خروج، نشست برنامه در این دستگاه پایان می‌یابد. داده‌های ثبت‌شدهٔ شما در «سلامت» می‌مانند و برای ورود دوباره، کد تأیید شمارهٔ موبایل لازم است.",
    keywords: ["خروج", "نشست", "ورود دوباره"],
  },
  {
    id: "reminder-management",
    question: "یادآور داروها را از کجا مدیریت کنم؟",
    answer:
      "یادآور هر دارو هنگام تنظیم برنامهٔ مصرف همان دارو در تب «درمان» ساخته می‌شود. تنظیمات کلی اعلان‌ها هم در «پروفایل ← تنظیمات برنامه ← یادآوری» است.",
    keywords: ["یادآوری", "اعلان", "هشدار"],
    action: { kind: "treatment-tab", label: "رفتن به درمان" },
  },
  {
    id: "contact",
    question: "به پشتیبانی چطور دسترسی داشته باشم؟",
    answer:
      "کانال‌های تماس در بخش «پشتیبانی مستقیم» همین صفحه‌اند؛ هر کانالی که در این نسخه پیکربندی شده باشد همان‌جا نمایش داده می‌شود.",
    keywords: ["تماس", "تلفن", "ایمیل", "پیام"],
  },
];

export function findHelpTopic(id: string | undefined): HelpTopic | undefined {
  if (!id) return undefined;
  return HELP_TOPICS.find((topic) => topic.id === id);
}
