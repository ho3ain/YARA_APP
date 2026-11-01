# ممیزی بحرانی سامانهٔ یادآور یارا

> به‌روزرسانی بعدی: ویزارد حال/علائم و فعالیت طبق `docs/implementation/MOOD-ACTIVITY-REMINDER-FLOW.md` تغییر کرد. برخی توصیف‌های مسیر اولیه در این گزارش تاریخی‌اند؛ محدودیت‌های عملیاتی باز همچنان برقرارند.

مبنای اولیه: کد موجود APP در `3e2509e` و BACKEND در `30d2293`؛ تاریخ بررسی ۲۰۲۶-۱۱-۰۱. این سند شواهد بررسی کد و آزمون‌هاست، نه تأیید استقرار یا کارکرد دستگاه. فایل دستورالعمل `/home/user/YARA-MASTER-PROMPT.md` در محیط فعلی وجود نداشت. هر موردی که هنوز آزمون دستگاه یا پایگاه‌داده ندارد باز تلقی شود.

## یافته‌ها، علت و روش راستی‌آزمایی

| شناسه / شدت | یافته و مسیر | علت ریشه‌ای | راهکار پیشنهادی و تأیید |
|---|---|---|---|
| R01 بحرانی | مجوز در ساخت یکسان نیست: `MeasurementScheduleScreen`, `ReminderReviewScreen`, `MedicationWizardReviewScreen`, صفحه‌های مدیریت دارو | gate در ساخت/ثبت شاخص است ولی ثبت دارو، فعالیت، نشانه و بسیاری از ویرایش/فعال‌سازی‌ها آن را فراخوانی نمی‌کنند | یک سیاست مشترک برای مسیرهای زمان‌بندی‌شده، PRN مستثنا؛ تست مجاز/رد/تنظیمات/بازگشت و فعال‌سازی در دستگاه |
| R02 بحرانی | `localNotifications.ts` سقف `MAX_LOCAL_NOTIFICATION_REQUESTS=60` دارد | محدودیت محافظه‌کارانهٔ داخل اپ با چهار جای خالی در برابر حد ۶۴ که برای API قدیمی iOS مستند و برای API جدید عمدتاً تجربی گزارش شده است؛ مصرف اولیه و تکرار کمکی هر دو بودجه می‌گیرند. سقف ۶۰ الزام کتابخانه یا سقف عمومی Android نیست | بر اساس نوع پلتفرم و ظرفیت، استراتژی زمان‌بندی بررسی شود؛ صرف افزایش عدد امن نیست. بیش از ظرفیت و بازپرکردن با دستگاه واقعی سنجیده شود |
| R03 بحرانی | `useNotificationWindowSync`, `TodayScreen`, `localMedicationNotifications.ts` | پنجرهٔ ۷ روزه و انتخاب نزدیک‌ترین موارد هنگام اجرا/foreground بازسازی می‌شوند؛ در نبود اجرای بعدی صف تخلیه می‌شود. فعال‌شدن پس از reboot و فرصت background در OS تضمین نشده | طراحی مقاوم با recurring native مناسب، jobهای مجاز پلتفرم و/یا push واقعی با fallback؛ محدودیت‌های مجوز و دقت را در سند ثبت و روی دستگاه خاموش/روشن آزمایش کنید |
| R04 بحرانی | `notification/providers/pushProvider.service.ts`, `auth/user-device.service.ts`, اپ | Provider واقعی وجود ندارد؛ در صورت نبود device یا provider پاسخ FAILED است؛ در جست‌وجوی کد اپ فراخوان ثبت توکن push دیده نشد | بدون اطلاعات پیکربندی و سرویس واقعی ادعای push نشود؛ مسیر ثبت device، کلیدها، امنیت، lifecycle، ارسال و receipt پس از انتخاب provider و محیط واقعی تست شود |
| R05 بحرانی | `ReminderReviewScreen.tsx`, `reminderDraftStore.ts`, `useOfflineSync.ts` | ثبت دارو مسیر local-first دارد اما measurement/activity/mood با درخواست مستقیم شبکه و draft حافظه‌ای ثبت می‌شوند؛ ساخت/ویرایش آفلاین عمومی کامل نیست | مدل محلی durable با مالک، stable IDs، همگام‌سازی idempotent و نمایش وضعیت؛ قطع شبکه/kill/retry و بازیابی با تست ذخیره‌سازی واقعی و DB لازم است |
| R06 بحرانی | `measurementPlan.service.ts`, `activityPlan.service.ts`, `security.middleware.ts`, `app.module.ts` | ذخیرهٔ plan، reminder و link در تراکنش مشترک اثبات نشده؛ middleware شاخص pre-guard و best-effort و فعالیت خارج از پوشش آن است | transaction در یک manager و idempotency احراز هویت‌شده، principal-scoped و atomic؛ تست PostgreSQL واقعی concurrent/retry/failure injection ضروری است |
| R07 بالا | `MeasurementEntryScreen.tsx`, `useMeasurements.ts`, Today؛ مسیر داروی PRN | رکورد شاخص از occurrence شروع می‌شود و PRN occurrence ندارد؛ داروی PRN نیز UI ثبت دستی کامل ندارد | مسیر دستی از برنامهٔ واقعی، با شناسه/واحد/مقدار واقعی و sync idempotent؛ تست عدم ساخت notification، ثبت و موجودی |
| R08 بالا | `ReminderReviewScreen.tsx`, `MedicationWizardReviewScreen.tsx`, `localMedicationNotifications.ts` | مجوز به‌تنهایی تحویل یا ثبت در OS را تضمین نمی‌کند؛ reconcile گاهی best effort است و وضعیت شکست الزاماً مانع موفقیت UX نیست | تفکیک وضعیت plan از وضعیت مسلح‌سازی، نمایش خطای واقعی بدون وعدهٔ تحویل، سنجش بعد از ایجاد/ویرایش/حذف |
| R09 بالا | `ReminderSchedule.util.ts`, `planDate.util.ts`, `localMedicationOccurrences.ts` | ساعت محلی و DST حساس‌اند؛ محاسبات هم در اپ و هم سرور است، ۲۴ زمان و interval چندروزه اخیراً اضافه شده؛ تغییر منطقه یا نوبت ناموجود/تکراری DST نیاز به سیاست روشن دارد | آزمون تقویمی در محدوده‌های DST gap/fold، midpoint، مرز تاریخ، تغییر timezone و مقایسهٔ payload/occurrence با سرور و دستگاه |
| R10 بالا | `localNotifications.ts`, `localMedicationReminderSync.ts`, `medicationManagementShared.tsx` | شناسهٔ قطعی، reconcile حذف/تغییر و suppress server/local موجود است، ولی failure و همزمانی offline/server و سرنوشت alarm پس از reboot را صرف mock ثابت نمی‌کند | آزمون invariant روی دادهٔ زمان‌بندی واقعی، property/fault injection، خروجی OS و تست concurrency/OS؛ باختن پاسخ و ادغام پس از sync |
| R11 بالا | `AddCareRecipientScreen.tsx`, `ReminderRecipientScreen.tsx` | recipient تازه ID محلی ساختگی دارد، نه patient server؛ اپ برای flows مشترک آن را مسدود می‌کند | ساخت patient/اتصال و مجوز واقعی؛ هیچ داده‌ای به ID ساختگی ارسال نشود. وابسته به backend/auth |
| R12 متوسط | `MeasurementFrequencyScreen.tsx`, `MeasurementScheduleScreen.tsx` | چهار گزینه در صفحهٔ تمام‌صفحه و state محلی screen است؛ باید بازگشت، cancel، حفظ زمان/واحد/هدف و اندازه‌های مختلف آزمایش شود | تست رفت‌وبرگشت و چیدمان با ۱/۲/۲۴ ردیف، عرض و labels فارسی؛ تست بصری واقعی |
| R13 متوسط | `measurementPlanPayload.ts`, seed کاتالوگ، `MeasurementConfigurationScreen.tsx` | واحد از کاتالوگ تعیین می‌شود و با تأیید صریح تغییر واحد هدف قبلی حذف می‌شود؛ on-demand با `reminder_enabled=false` ارسال می‌شود | بررسی واحد و تأیید پاک‌سازی، ثبت PRN، مقایسهٔ actual payload با DB |

## مرور مکان‌های مجوز

- درخواست OS: `features/settings/screens/NotificationSettingsScreen.tsx` و `features/reminder/components/permissions/useNotificationPermissionGate.tsx`.
- خواندن: `lib/settings/notificationChannel.ts`, `lib/settings/deviceState.ts`, `app/offline/localNotifications.ts`, صفحهٔ تنظیمات اعلان و تنظیم یادآور دارو.
- مبنای اولیه: gate ایجاد در `MeasurementScheduleScreen.tsx` و شاخصِ `ReminderReviewScreen.tsx` بود. اصلاح جزئی بعدی: ثبت نهایی فعالیت/حال و ثبت/ویرایش wizard دارو هم gate دارند؛ PRN مستثناست. مسیر adoption و کل مدیریت/فعال‌سازی هنوز یکپارچه نشده‌اند.
- Expo Go عمداً توسط `notificationsRuntime.ts` غیرفعال است؛ توسعه/آزمون واقعی نیازمند development build یا standalone و پیکربندی native است.

## چرخهٔ فعلی و حدود شواهد

- `ReminderCoreService` پس از ایجاد/ویرایش occurrenceهای آینده تولید و در pause/delete آن‌ها را cancel می‌کند؛ معنای DB و atomicity با نمونه‌های mock ثابت نمی‌شود.
- اپ با ID قطعی و مقایسهٔ drift به بازسازی و حذف obsolete می‌پردازد؛ refill به اجرای مجدد وابسته است. `localMedicationReminderSync` برای دارو client ID و مراحل مقاوم به retry دارد، اما این تضمین برای همهٔ حوزه‌ها تعمیم داده نشده.
- API و کد بک‌اند از `30d2293` برای ۲۴ زمان شاخص/interval لازم است؛ خود push یا commit دلیل استقرار نیست و محیط سرور بررسی نشده.
- وضعیت دستگاه/شبیه‌ساز/DB واقعی/استقرار: **انجام نشده**. هیچ migration یا seed روی production اجرا نشده است.

## پیگیری اصلاحات این ممیزی — وضعیت واقعی

- **R01 جزئی:** gate مشترک پیش از ثبت نهایی داروی زمان‌دار، فعالیت و حال فراخوانی می‌شود؛ شاخص همان gate قبلی را دارد. برنامهٔ بدون زمان/PRN از درخواست مجوز مستثناست. ویرایش دارو از همان wizard عبور می‌کند. تست‌های UI در مرز OS با شبیه‌سازی status ساخته شد. با وجود این، `adoptServerMedication` داروی سروری را با `createRecord` به دستگاه می‌آورد بدون gate؛ کل مسیرهای تنظیمات، sync و انتقال خودکار به وضعیت فعال و پس‌گرفتن مجوز هنوز یکپارچه نشده است. از این اصلاح ادعای پوشش کامل همهٔ lifecycleها نباید کرد.
- **R08 جزئی:** پیام ذخیرهٔ محلی دارو دیگر صرفاً بر مبنای ذخیره/همگام‌سازی ادعای «یادآور فعال است» نمی‌کند. هنوز اعلان وضعیت سروری و خرابی OS در همهٔ صفحه‌ها و بعد از تغییر مجوز اثبات نشده است. حتی `notificationState=scheduled` فقط به معنی درخواست است، نه تحویل.
- **R10 جزئی:** اجرای reconcileها، لغو یک occurrence و پاک‌سازی logout در یک صف ترتیبی JS قرار گرفتند؛ خطای یک reconcile صف بعدی را متوقف نمی‌کند. دو تست با مرز native شبیه‌سازی‌شده ترتیب و بازیابی را می‌سنجند. این قفل بین process/restart نیست، عملیات مستقلی مانند snooze و ثبت مستقیم در همهٔ مسیرها را پوشش نمی‌دهد، پاسخ قدیمی‌ای که *پس از* عملیات جدید enqueue شود را با revision تشخیص نمی‌دهد، و بعضی لغوها خطای native را می‌بلعند؛ بنابراین رفع کامل race یا privacy boundary اثبات نشده است.
- **ظرفیت:** منبع عدد ۶۰ کد اپ است، نه محدودیت Expo یا Android. مستند Apple برای API قدیمی `UILocalNotification` از ۶۴ صحبت کرده؛ برای `UNUserNotificationCenter` منابع تجربی محدودیت مشابه را گزارش می‌کنند، نه تضمین یک عدد ثابت روی هر نسخهٔ آینده. [بحث و ارجاع به سند قدیمی](https://stackoverflow.com/questions/43424044/limit-for-local-notifications-unnotificationrequest-in-ios-10)، [نمونهٔ صنعتی](https://www.doist.dev/implementing-a-local-notification-scheduler-in-todoist-ios/). اپ برای اعلان‌های دیگر نیز ظرفیت reserve می‌کند؛ هر علامت symptom یک retry جداگانه دارد. نگهداری ۶۰ انتخاب طراحی محافظه‌کارانه است نه اثبات تحویل.
- **ردیابی lifecycle:** ساخت دارو پس از hydrate در local store ذخیره می‌شود؛ ویرایش wizard revision را افزایش و آن را pending می‌کند؛ لغو local رکورد را cancelled و sync را pending یا local-only-cancelled می‌کند. بازسازی محلی ۷ روزه به اجرای اپ وابسته است؛ Today لیست سرور را با محلی merge و window را reconcile می‌کند. adoption سروری برنامه را می‌خواند و فقط برنامهٔ قابل بازسازی را ذخیره می‌کند؛ pause/resume/delete برای همهٔ اقسام در اپ مسیر کامل ندارند. تغییر timezone دستگاه برای record دارای timezone ذخیره‌شده الزاماً به تغییر آن منجر نمی‌شود؛ سیاست wall-clock و رفتار DST gap/fold در همهٔ flowها و بعد از جابه‌جایی منطقه اثبات نشده است.
- **ثبت دستی:** موجود نبودن مسیر دستی واقعی PRN دارو و شاخص به قوت خود باقی است؛ bypass مجوز به معنی قابل ثبت بودن مصرف/اندازه‌گیری نیست. offline-first سه حوزهٔ غیر دارو، transaction و idempotency سرور، provider push، تست reboot/device و تحویل بلندمدت نیز باز هستند.

## نتایج اجرای این نوبت

- چهار suite هدفمند UI و notification قبل از آخرین توسعهٔ سری‌سازی: ۸۵ تست موفق. سپس notification pipeline و progress مجدداً با نسخهٔ نهایی لغو: ۲ suite / ۵۹ تست موفق. `tsc --noEmit` موفق پس از تغییرات اصلی و لغو.
- اجرای اول full Jest در حین تغییر نهایی و هم‌زمان با typecheck، ۱۸۵ suite و ۱۶۱۰ تست موفق و یک timeout نامرتبط در `progressDashboardScreen` داشت. آن suite جداگانه موفق شد؛ سپس اجرای مستقل full روی نسخهٔ نهایی، **۱۸۶ suite / ۱۶۱۱ تست موفق** بود.
- `npm run lint:ui`: یک خطای پیشین `medicationManagementShared.tsx:199` (spacing). ESLint انتخابی روی wizard همان خطای پیشین `react-hooks/set-state-in-effect` در effect پیش‌نمایش را گزارش می‌کند.
- تست native، شبکهٔ واقعی، DB و production اجرا نشده‌اند. هیچ commit، push، migration یا deploy انجام نشده است.
