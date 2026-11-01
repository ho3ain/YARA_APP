# نتیجهٔ مأموریت زیرساخت یادآور — گزارش مبتنی بر شواهد

## A. خلاصه و وضعیت

**مأموریت کامل نشده و سیستم آمادهٔ انتشار نیست.** ممیزی اولیه پیش از ویرایش در `REMINDER-FOUNDATION-MISSION-2026-11.md` ثبت شد. سه بهبود محدود انجام شد: حفظ عملیات ردشدهٔ صف به جای حذف خاموش؛ گزارش خطای لغو بعضی اعلان‌های شناخته‌شده؛ و غیرفعال‌سازی token با محدودهٔ مالک احرازشده در backend. این‌ها کل شش محور را تکمیل نمی‌کنند.

**مانع بحرانی انتشار:** `security.middleware.ts` روی مسیرهای app.module قبل از JWT guard پاسخ cache را فقط بر اساس کلید و endpoint برمی‌گرداند. به لحاظ کد، درخواست بدون principal معتبر که کلید و مسیر موجود را بداند ممکن است پیش از authorization به پاسخ cache برسد. این finding تحلیل کد است، نه تست نفوذ یا DB integration؛ در deployment باید فوراً به‌عنوان ریسک افشای داده بررسی شود. حذف شتاب‌زدهٔ middleware نیز می‌تواند retryها و idempotency موجود را بشکند؛ رفع نهایی post-auth، principal-scoped، atomic و payload-aware با آزمون DB و بررسی قرارداد همهٔ endpointها لازم است. این ریسک **هنوز رفع نشده**.

## B. نقشهٔ اولیه

جدول شش‌محور، جریان‌ها، استفادهٔ مجدد، معماری پیشنهادی، اسناد پلتفرم و ریسک‌ها در `REMINDER-FOUNDATION-MISSION-2026-11.md` ثبت است. خلاصه: core backend موجود ولی frontend medication engine جدا؛ ظرفیت ۶۰ محافظه‌کارانه و overflow فاقد ledger؛ مجوز gate فقط بخشی از lifecycle؛ Push بدون provider واقعی؛ local-first کامل فقط بخشی از medication؛ transaction، idempotency و ownership نیازمند بازنگری. تعویض کورکورانهٔ recurrence با trigger تکراری می‌تواند routing و action را به occurrence اشتباه وصل کند و انجام نشده است.

## C. فایل‌ها و تغییرات

### جدید

- APP `src/app/offline/offlineQueue.persistence.test.ts`: آزمون rehydration با mock مرز SecureStore؛ اثبات native disk نیست.
- APP `docs/audit/REMINDER-FOUNDATION-MISSION-2026-11.md`: audit و نقشه قبل از کد.
- APP `docs/audit/REMINDER-FOUNDATION-MISSION-RESULTS-2026-11.md`: همین گزارش.
- BACKEND `src/modules/auth/services/user-device.foundation.spec.ts`: آزمون scope مالک، reactivation و validation با repository mock.

### اصلاح‌شده

- APP `src/app/offline/offlineQueue.ts`: عملیات صف موجود فیلد اختیاری `blockedStatus` و عملگر ثبت خطا دارد؛ ردیف‌های قدیمی بدون فیلد سازگار می‌مانند. برگشت به retryable پاک‌شدن blockage را ممکن می‌کند.
- APP `src/app/offline/useOfflineSync.ts`: خطای قطعی 4xx دیگر عملیات تأییدشده را حذف نمی‌کند؛ آن را مسدود نگه می‌دارد و از retry خودکار بی‌پایان جلوگیری می‌کند؛ تلاش آگاهانه قابل درخواست است. همچنان queue در SecureStore و فرآیند موجود است، نه سیستم موازی. عدم انتظار برای نوشتن ذخیره‌سازی و conflict resolution همچنان باز است.
- APP `src/features/today/screens/TodayScreen.tsx`: پیام شکست برای اقدام مجدد و امکان retry صریح blocked. هنوز UI مشاهده/حل تعارض جزئی هر عملیات ندارد.
- APP `src/app/offline/localNotifications.ts`: شکست prune یک شناسهٔ شناخته‌شده به‌عنوان reconcile ناموفق برمی‌گردد؛ logout sweep همهٔ شناسه‌ها را امتحان و در صورت هر شکست خطا صادر می‌کند. caller logout همچنان آن خطا را می‌گیرد، پس تضمین حریم خصوصی کامل یا نمایش خطا به کاربر اثبات نشده است. دیگر cancel/snooze مسیرها هنوز catch دارند.
- APP `src/app/offline/useOfflineSync.test.tsx`, `src/lib/settings/notificationPipeline.test.ts`: تست نگهداری blocked، retry صریح، cancellation failure و ظرفیت ۱۰/۶۰/۱۰۰/۵۰۰ در مرز native شبیه‌سازی‌شده.
- BACKEND `src/modules/auth/services/user-device.service.ts`: unregister اکنون user_id و token را با هم محدود می‌کند؛ register مجدد metadata پلتفرم را به‌روز می‌کند.
- BACKEND `src/modules/auth/controllers/user-device.controller.ts`, `src/modules/auth/dtos/register-device.dto.ts`: `POST /user/devices/unregister` با guard موجود و DTO بدون token خالی؛ principal از JWT می‌آید. این endpoint هنوز در logout اپ مصرف نمی‌شود. شناسهٔ device و token secret در گزارش‌ها ذخیره نمی‌شوند.

## D. شش محور: حاصل و موارد باز

| محور | پیاده‌سازی / آزمون این نوبت | باز / مانع |
|---|---|---|
| scheduling | core موجود حفظ؛ تست‌های موجود کامل اجرا | ادغام موتورهای محلی/سرور، recurrence بلندمدت، TZ/DST policy و reboot/native کامل نیست |
| capacity | چهار اندازه و شناسایی cancellation failure با OS mock | ledger پایدار overflow، fairness اثبات‌شده، refill مستقل از بازکردن Today و OS verification موجود نیست |
| permission | gate موجود حفظ | پوشش کامل adoption/sync/revocation/restoration و state per occurrence موجود نیست |
| push | endpoint unregister owner-scoped و test unit | provider واقعی، اپ token lifecycle، invalid token، transport، transactional outbox، expiration و retry قابل اتکا کامل نیستند؛ ارسال خاموش است |
| offline | 4xx ردشده نگهداری و blocked، explicit retry و mock rehydrate | plan آفلاین همهٔ حوزه‌ها، durable acknowledgement، UI conflict، revision، tombstone و multi-device هنوز کامل نیستند |
| backend | user-device scope و تست | آسیب principal-less middleware؛ plan/reminder transaction، strict idempotency، concurrency، RLS/integration و outbox هنوز کامل نیستند |

## E. Android و iOS

Android: permission notification از exact-alarm permission متفاوت است؛ reboot، Doze، force-stop و policy سیستم تحویل را محدود می‌کنند. iOS: ظرفیت pending و Focus/OS محدودیت دارند؛ ۶۰ بودجهٔ اپ است نه عدد قابل تعمیم به نسخه‌ها. منابع و نسخه‌های وابستگی در audit آمده‌اند. هیچ simulator یا دستگاه واقعی اجرا نشده است.

## F. Push و محیط

`NotificationProvider` interface و dispatcher و BullMQ موجودند. `PushProviderService` عمداً بدون provider واقعی، `NO_ACTIVE_DEVICES` یا `PROVIDER_NOT_CONFIGURED` را نتیجه می‌دهد؛ provider acceptance یا delivery ساختگی صادر نمی‌کند. صف BullMQ attempts=5 و exponential backoff دارد، اما dispatcher برخی خطاها را به status تبدیل و return می‌کند، پس retry در همهٔ موارد تضمین نشده است؛ outbox تراکنشی ندارد. token ثبت backend موجود است و unregister این نوبت owner-scoped شد؛ frontend registration/refresh/logout نشده و unique constraint و invalid-token processing ثابت نشده است.

**هیچ متغیر محیطی جدیدی در این نوبت اضافه نشده است.** در کد فعلی صرف افزودن متغیر به `.env` Push را فعال نمی‌کند. نام دقیق env و نوع secret مربوط به provider آینده بدون انتخاب و پیاده‌سازی آن قابل تعیین نیست؛ از جعل نام/credential خودداری شده است. برای فاز بعد انتخاب provider، native configuration، secure credentials، lifecycle، قرارداد provider، outbox، invalid-token و receipt و آزمون staging لازم است. Push واقعی آزمایش و فعال نشده است.

## G. تست‌ها

- APP `npx jest --runInBand`: **۱۸۷ suite / ۱۶۳۰ تست موفق**؛ تمام suiteها pass. تست‌ها از native و API mock استفاده می‌کنند و جایگزین دستگاه/DB نیستند.
- APP `npx tsc --noEmit`: موفق؛ `npx eslint` روی فایل‌های منتخب بدون error، با ۹ warning (از جمله dependency hook و هشدارهای قدیمی فایل test). `npm run lint:ui`: شکست به علت خطای spacing پیشین در `src/features/treatment/screens/medicationManagement/medicationManagementShared.tsx:199`. `git diff --check` پس از حذف trailing whitespace موفق.
- BACKEND `npm run build` و `npx jest --runInBand`: **۱۹۵ suite / ۱۵۵۹ تست موفق، ۲ suite / ۱۲ تست skipped**؛ تست DB واقعی skipped است. `npx tsc --noEmit -p tsconfig.build.json` و ESLint فایل‌های جدید/اصلاح‌شده موفق.
- هدفمند APP: offline sync/Today ۲ suite / ۳۷؛ notification و medication notification ۲ suite / ۳۷؛ queue persistence/sync/pipeline ۳ suite / ۴۵ موفق. BACKEND device ۱ suite / ۳ موفق. همه mock-based هستند.
- Integration با PostgreSQL/Redis، concurrent requests، rollback واقعی، سیستم‌عامل، background/reboot، simulator، دستگاه و production **اجرا نشده‌اند**. Unit/mock نمی‌تواند اثبات تحویل کند.

## H. Migration و deploy

تغییرات این نوبت migration جدید ندارند. اجرای نهایی unique/principal idempotency، revision و transactional outbox ممکن است schema/migration نیاز داشته باشد، اما هنوز طراحی یا اعتبارسنجی نشده و نباید بدون طراحی سازگاری اجرا شود. هیچ migration، تغییر DB production، deploy، commit یا push انجام نشده است. برای endpoint جدید backend باید release شود و frontend فقط پس از توسعهٔ lifecycle متناسب از آن استفاده کند؛ هیچ deploy ادعا نمی‌شود.

## I. موارد باقی‌مانده

Critical: middleware پیش از احراز هویت؛ نبود transaction واحد plan/reminder؛ replay/duplicate، از دست‌رفتن داده در صورت شکست persist، queueهای جدا، offline-first ناقص؛ recurrence/window/capacity، logout cancellation errors، device ownership DB constraints؛ privacy/action/logout و testهای native. همچنین health data در SecureStore باید از نظر اندازه/امنیت/atomicity با دستگاه بررسی شود؛ caregiver با شناسهٔ محلی واقعی فرض نشود. دکمهٔ symptom action با شناسهٔ داخلی `dismiss` روی UI «رد این نوبت» است و به SKIP وصل است؛ swipe-dismiss خود OS مسیر جداگانه است. تغییر معنا نیازمند حفظ قرارداد و تست action/retry است.

## J. وضعیت‌ها

| قابلیت | وضعیت |
|---|---|
| حفظ خطای قطعی عملیات صف | Implemented؛ Unit Tested با storage mock؛ Integration/Device Not Verified |
| تشخیص خطای prune و logout sweep | Implemented جزئی؛ Unit Tested با OS mock؛ Device Not Verified |
| unregister token مالک | Implemented؛ Unit Tested با repository mock؛ DB Integration Not Verified |
| scheduling یکپارچه و بلندمدت | Blocked / Not Verified |
| ظرفیت و مجوز سراسری | جزئی؛ Not Verified |
| Push production-ready یا آمادهٔ activation صرفاً با env | Blocked |
| Offline-first چهار حوزه، concurrency، transaction و outbox | Blocked |
| Simulator / Device / Production | Not Verified |
| Production-ready | خیر |
