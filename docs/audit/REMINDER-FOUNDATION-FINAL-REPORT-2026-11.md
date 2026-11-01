# گزارش وضعیت بنیاد یادآورها — ۲۰۲۶-۱۱

**نتیجه: ناتمام و غیرآماده برای production.** این فایل گزارش وضعیت واقعی است، نه تأیید تکمیل. به‌ویژه، محافظ موقت افشای پاسخ، idempotency اتمیک را پیاده نمی‌کند و در wiring فعلی تکرار درخواست می‌تواند mutation تکراری بسازد. تا رفع و آزمون این مسئله، این تغییرات برای انتشار مناسب نیستند. گزارش تفصیلی دور قبلی: `REMINDER-FOUNDATION-MISSION-RESULTS-2026-11.md`؛ ممیزی پیش از ویرایش: `REMINDER-FOUNDATION-MISSION-2026-11.md`.

## A. خلاصه

- در دور جدید خطر replay قبل از JWT در middleware بررسی و یک محافظ موقت اعمال شد: وقتی principal در middleware وجود ندارد، cache خوانده و پاسخ بازپخش نمی‌شود؛ رکورد بدون مالک یا متعلق به کاربر دیگر نیز در شاخه دارای principal بازپخش نمی‌شود. در مسیرهای فعلی middleware قبل از guard اجرا می‌شود، بنابراین عملاً cache عمومی آن برای درخواست معمولی از کار می‌افتد.
- این اقدام trade-off مهم و عمدی دارد: retry ممکن است چند mutation بسازد. راه‌حل نهایی باید بعد از احراز هویت و تمام authorizationهای منبع، در transaction همان عملیات و با کنترل همزمانی، conflict و outbox اجرا شود؛ انتقال ساده به interceptor کافی نیست. وجود `req.user` به تنهایی اثبات authorization منبع نیست، بنابراین کد باقی‌مانده را نباید به‌عنوان راه‌حل امن عمومی در wiring دیگری تلقی کرد.
- PostgreSQL 17 و Redis 8 واقعی و موقت فقط محلی اجرا شدند؛ ۵۴ migration روی DB خالی آزمایشی اجرا شد. یک fixture HTTP با middleware واقعی، JWT آزمایشی و PostgreSQL واقعی عدم افشای پاسخ در موارد محدود را نشان داد، اما همچنین اجرای دوباره mutation معتبر را اثبات کرد. این fixture جایگزین تست Nest کامل، JWT strategy واقعی یا authorization سرویس نیست.
- شش محور و چهار دسته به معیارهای نهایی نرسیده‌اند. Push واقعی فعال نشده است. هیچ migration production، deploy، commit یا push انجام نشد.

## B. شش محور و علت ریشه‌ای

| محور | وضعیت | شواهد و فاصله تا پذیرش |
|---|---|---|
| زمان‌بندی و occurrence | ناتمام | پنجره محلی هفت‌روزه و اجرای وابسته به اپ؛ صحت بلندمدت timezone/DST، پایان برنامه و occurrence یکسان چهار دسته در native اثبات نشده است. |
| capacity/fairness/refill | ناتمام | policy اپ ۶۰ است، نه تضمین ثابت OS؛ ledger پایدار، انصاف بین دسته‌ها و refill مطمئن مستقل از foreground موجود/اثبات‌شده نیست. تست ظرفیت قبلی mock است. |
| permission و reconciliation | ناتمام | gate وجود دارد؛ lifecycle، تغییر permission در Settings، OS/local/backend و reboot/force-stop روی دستگاه تأیید نشده است. |
| push | ناتمام؛ ارسال عمداً غیرفعال | provider واقعی و receipt نداریم؛ `NO_ACTIVE_DEVICES` یا `PROVIDER_NOT_CONFIGURED`، نه موفقیت ساختگی. outbox و retry واقعی اثبات نشده‌اند. |
| offline-first | ناتمام | صف، نگهداری 4xx و retry دستی بهبود یافته؛ persistence تست قبلی SecureStore mock است و durable outbox اتمیک، revision/conflict/tombstone و CRUD چهار دسته کامل نیست. |
| backend authorization/transaction/idempotency/outbox | بحرانی/ناتمام | محافظ موقت افشا در wiring فعلی، با از دست رفتن replay عمومی؛ atomic idempotency، مالکیت در تمام سرویس‌ها، concurrency و transactional outbox اثبات نشده‌اند. |

چهار دسته Medication، Measurement، Activity و Mood & Symptoms همگی در هر محور فوق «کامل تأیید نشده» هستند؛ موفقیت واحدهای موجود اثبات پوشش end-to-end همه آنها نیست. PRN دارو و شاخص و ثبت دستی واقعی همچنان نیازمند تکمیل است؛ حذف ثبت دستی حال از صفحه درمان باید حفظ شود. اطلاعات ویزارد و regressionهای قبلی در گزارش قبل آمده‌اند.

## C. امنیت و idempotency

علت اصلی: `IdempotencyMiddleware` در `app.module.ts` پیش از JWT guard روی mutation routeها اجرا می‌شد و پاسخ ذخیره‌شده را پیش از بررسی هویت و مالکیت می‌فرستاد. برخی بررسی‌های مالکیت در service هستند؛ حتی interceptor بعد از guard هم با cache hit می‌تواند آنها را دور بزند. Support create مکانیسم transactional اختصاصی خود را دارد و از middleware عمومی مستثنی است.

محافظ فعلی در `src/modules/security/security.middleware.ts`: عدم lookup هنگام نبود principal؛ تطبیق `user_id` و endpoint پیش از replay در شاخه دارای principal. این **راه‌حل نهایی نیست**: اصولاً احراز و authorization در نقطه middleware حاضر اثبات نمی‌شود، payload/query conflict و status و invalidation و serialization همگام تضمین نشده، و failure cache best-effort است. استفاده از همین شاخه در زنجیره دیگری با `req.user` صرفاً به معنای ایمنی نیست. وجود این fallback در شاخه آزمایشی، انتشار را مجاز نمی‌کند.

آزمون fixture: JWT خراب و منقضی 401؛ کاربر دوم در fixture برای منبع اول 403؛ دو درخواست معتبر با کلید یکسان دو mutation انجام دادند. جدول cache واقعی قبلاً seed شد. این مورد آخر یک شکست پذیرش عمده و رفتار قابل انتظار محافظ موقت است، نه idempotency موفق. تست واحد جداگانه، عدم lookup بدون principal و عدم replay رکورد مالک دیگر/NULL را بررسی می‌کند. تست race، payload/query conflict، invalidation، JWT strategy واقعی و مالکیت حقیقی سرویس‌های چهار دسته هنوز اجرا نشده است.

راه‌حل لازم: طراحی قرارداد scoped به principal/tenant، hash روش/مسیر/query/body، پاسخ و status، unique constraint و قفل/رزرو concurrency، authorization مجدد یا قرار دادن منطق داخل service پس از authorization، اتصال mutation و outbox و نتیجه به یک transaction و تعریف retention و خطای conflict؛ سپس تست چندکاربره و rollback/retry واقعی برای تک‌تک عملیات. بدون این کار retry برای عملیات حساس نباید ایمن فرض شود.

## D. معماری و محدودیت OS

معماری موجود و صف‌های موجود حفظ شده‌اند؛ سرویس push موازی یا provider واقعی اضافه نشده است. scheduling در اپ مبتنی بر local notifications و refill به اجرای اپ وابسته است؛ force-stop، reboot و محدودیت iOS/Android تحویل را تضمین نمی‌کنند. اندازه ۶۰ سیاست اپ است و نباید به‌عنوان قانون قطعی همه نسخه‌های OS اعلام شود.

## E. فایل‌های تغییرکرده

در دور جاری backend: `src/modules/security/security.middleware.ts` محافظ موقت و trade-off؛ `src/modules/security/security.middleware.foundation.spec.ts` دو سناریوی ایزولاسیون؛ `scripts/idempotency-preauth.integration.cjs` fixture اختیاری، محدود به DB دورریختنی، با HTTP و PostgreSQL/Redis واقعی. فایل فعلی گزارش در app ایجاد شد. فایل‌های دیگری که در `git status` دیده می‌شوند تغییرات uncommitted دور قبل‌اند: app فایل‌های `offlineQueue.ts`, `useOfflineSync.ts`, `useOfflineSync.test.tsx`, `localNotifications.ts`, `TodayScreen.tsx`, `notificationPipeline.test.ts`, `offlineQueue.persistence.test.ts` و دو گزارش ممیزی؛ backend کنترلر/DTO/service دستگاه و تست `user-device.foundation.spec.ts`. برای دلیل و جزئیات آنها گزارش دور قبل را ببینید. تغییرات PANEL/WEBSITE دست‌نخورده ماندند.

## F. دستورات و نتایج

- PostgreSQL 17.11 و Redis 8.0.2 در loopback با port آزمایشی 55432 و 56379؛ `redis-cli ... ping` = PONG. پیکربندی و اعتبار فقط برای محیط محلی موقت، نه production.
- `npm run migration:run` با متغیرهای DB آزمایشی: موفق، ۵۴ migration در database خالی؛ هیچ migration روی production اجرا نشد.
- `RUN_DB_TESTS=1 ... npx jest --runInBand src/migrations/super-admin-role-permissions.db.spec.ts`: ۱ suite، ۶ تست موفق شامل ۳ تست واقعی DB؛ این تست reminder نیست.
- `ALLOW_DISPOSABLE_DB=1` با متغیرهای DB محلی و `node scripts/idempotency-preauth.integration.cjs`: موفق برای سناریوهای fixture فوق، rollback تک insert و Redis PING؛ تست concurrency، queue یا transactional outbox نیست. Fixture به DB دورریختنی و پورت‌های محلی مشخص نیاز دارد و اجرای آن روی محیط واقعی ممنوع است.
- `npx jest --runInBand src/modules/security/security.middleware.foundation.spec.ts --silent`: ۱ suite، ۶ تست موفق؛ mock است.
- `npx tsc --noEmit -p tsconfig.build.json` و `git diff --check`: موفق.
- ESLint هدفمند middleware و spec شکست خورد: علاوه بر ایرادهای type-safety موجود در فایل‌های قدیمی، قبل از format ایرادهای formatting تغییر جدید هم گزارش شدند. Formatting سپس اجرا شد ولی lint مجدداً اجرا نشده؛ نباید موفق گزارش شود.
- دور قبل، پیش از تغییر امنیتی: app full Jest ۱۸۷ suite/۱۶۳۰ تست موفق و typecheck موفق؛ backend بعد از build، ۱۹۵ suite/۱۵۵۹ تست موفق، ۲ suite و ۱۲ تست skip؛ نتیجه full suite قدیمی، تأیید regression تغییر جدید نیست. `lint:ui` با خطای موجود فاصله‌گذاری در `medicationManagementShared.tsx:199` شکست خورد. جزئیات دستورها در گزارش دور قبل.

## G. ماتریس پلتفرم

| محیط | وضعیت |
|---|---|
| Jest/unit | نتایج بالا؛ تعدادی از mock استفاده می‌کنند |
| PostgreSQL/Redis واقعی | migration، fixture محدود و rollback جزئی؛ تست end-to-end reminder و race/outbox انجام نشده |
| Android emulator/device | اجرا نشده؛ دسترسی و ابزار native لازم است |
| iOS simulator/device | اجرا نشده؛ macOS/Xcode و دستگاه یا simulator لازم است |
| Expo Go | در مسیر موجود local notification عمداً غیرفعال؛ معادل native build نیست |
| production | نه deploy و نه آزمون انجام شده |

## H. Push و environment

`PushProviderService` فعلی provider واقعی، SDK، مسیر receipt یا secret مربوط به آن ندارد؛ نام env عملیاتی برای فعال‌سازی push در این implementation وجود ندارد. برای فعال‌سازی آینده باید قرارداد و نام env بعد از انتخاب provider و طراحی receipt/retry مشخص شوند؛ از درج credential واقعی خودداری شود. Device unregister در دور قبل owner-scoped شد ولی تست دستگاه واقعی نشده است. `DB_*` صرفاً برای آزمایش محلی استفاده شد.

## I. Migration و deployment

Migration جدیدی نوشته نشده است. ۵۴ migration موجود فقط روی database آزمایشی خالی اجرا شد؛ به معنای سلامت migration روی داده production یا قابلیت rollback همگانی نیست. برای انتشار باید backup، بررسی schema و داده موجود، rollout سازگار و مجوز مستقل وجود داشته باشد. هیچ commit، push، deploy یا migration production انجام نشده است.

## J. باقی‌مانده و دسترسی‌ها

۱. رفع قطعی idempotency و ایجاد integration واقعی end-to-end شامل دو کاربر و JWT معتبر/نامعتبر/منقضی، مجوز منبع، همزمانی، conflict، retry و rollback؛ محافظ موقت فعلی تکرار mutation را مجاز می‌کند. ۲. تکمیل قرارداد چهار دسته، scheduling و ledger و refill با timezone/DST، و آزمون native. ۳. durable offline outbox با revision/conflict/tombstone و آزمون restart واقعی. ۴. transactional backend outbox و آزمون queue/Redis، بدون روشن‌کردن push. ۵. تست Android/iOS واقعی برای lifecycle، تغییر permission، reboot/force-stop، محدودیت capacity و تحویل؛ نیازمند دستگاه/emulator و macOS/Xcode برای iOS. ۶. اجرای مجدد full suites، lint و regression پس از تکمیل. ۷. تصمیم و دسترسی جداگانه برای provider فقط در فاز آتی؛ نبود credential، مجوز فعال‌سازی واقعی نیست.

## K. جمع‌بندی پذیرش

هر شش محور: **ناتمام**؛ هر چهار دسته: **پوشش کامل تأیید نشده**؛ افشای pre-guard در مسیر فعلی با محافظ موقت محدود شده اما خطر تکرار mutation آشکار است؛ atomic idempotency و authorization end-to-end اثبات نشده‌اند. وضعیت کلی: **Blocked/Not production-ready**. از این گزارش نباید برداشت تکمیل مأموریت شود.

## L. ادامه کار پس از درخواست رفع نواقص

این بخش نسبت به متن بالای گزارش جدیدتر است و جایگزین ادعای عمومی نبود idempotency برای **دو مسیر مشخص زیر** می‌شود، نه برای کل سامانه:

- `POST /activities/logs`: کنترلر کلید را پس از `resolvePatientForActor` به سرویس می‌رساند. سرویس plan/patient را بررسی می‌کند، کلید را با actor و endpoint scope می‌کند، payload را hash می‌کند، و log و کلید/شناسه log را در یک transaction ثبت می‌کند. رقابت بر سر primary key با rollback تراکنش بازنده و بازخوانی نتیجه برنده حل می‌شود؛ payload متفاوت 409 است. در صورت ارسال occurrence ID، تعامل همان occurrence جست‌وجو می‌شود نه آخرین تعامل نامرتبط.
- `POST /measurement/records`: الگوی مشابه برای record و componentها و کلید در یک transaction. کنترلر patient را از body یا query حل می‌کند و ناسازگاری دو شناسه را رد می‌کند؛ این مهم است چون اپ patient را در query می‌فرستد.
- ثبت symptom: وقتی کلاینت `logged_at` را نمی‌فرستد، fingerprint دیگر شامل زمان متغیر سرور نیست؛ retry همان payload با گذشت زمان از cache سرویس نتیجه قبلی را می‌گیرد.
- پس از کارهای بالا، محافظ موقت middleware عمومی همچنان برقرار است؛ سایر endpointها، ساخت و تغییر plan، دارو، تکمیل occurrence و کل سیستم offline هنوز idempotency اتمیک تأییدشده ندارند. اجزای post-commit مانند audit اندازه‌گیری و aggregation فعالیت transactional outbox ندارند. aggregation ممکن است با درخواست‌های همزمان رقابت کند و تست DB زیر آن را mock کرده است؛ audit نیز در fixture mock است. نتیجه این دو تست، تأیید کامل end-to-end یا تکمیل محور ششم نیست.

### شواهد این ادامه

- دو اسکریپت `scripts/activity-idempotency-db.integration.cjs` و `scripts/measurement-idempotency-db.integration.cjs` با PostgreSQL 17 و migrationهای موجود روی پایگاه دورریختنی: هرکدام ۸ درخواست همزمان با یک کلید، یک رکورد پایدار، replay و conflict payload را بررسی کردند؛ تست activity همچنین patient نامنطبق را رد کرد. اینها فراخوانی مستقیم service هستند، نه آزمون HTTP/guard؛ aggregation و audit به‌ترتیب stub هستند. رقابت کلید در log خطای unique ایجاد می‌کند که تراکنش بازنده rollback و سرویس آن را به replay برنده تبدیل می‌کند.
- اجرای دو fixture به‌صورت موازی همزمان با full Jest در ابتدا timeout شد؛ پس از پایان full Jest، اجرای متوالی هر دو موفق شد. این timeout موفقیت تلقی نمی‌شود.
- آزمون هدفمند ۵ suite و ۲۵ تست موفق؛ علاوه بر آن پس از افزودن تست query، suite کنترلر measurement با ۴ تست موفق بود. آزمون کنترلر با mock ترتیب authorization و ارسال کلید و رد اختلاف query/body را بررسی می‌کند.
- `npm run build` و full Jest: ۱۹۵ suite موفق، ۲ suite skip؛ ۱۵۶۶ تست موفق، ۱۲ تست skip. اجرای full suite همزمان با آخرین ویرایش کنترلر query انجام شد، پس نتیجه آن به تنهایی regression کامل آخرین snapshot نیست؛ تست هدفمند همان کنترلر بعد از ویرایش موفق است.
- ESLint هدفمند برای serviceها و تست‌های مشخص‌شده و typecheck build موفق؛ `git diff --check` موفق. این نتیجه lint همه repo نیست.
- فایل‌های جدید/تغییریافته این ادامه: `activityLog.controller.ts`, `activityLog.service.ts`, `activityAuthorization.spec.ts`, `activityLog.foundation.spec.ts`, `measurementRecord.controller.ts`, `MeasurementRecord.service.ts`, `measurementAuthorization.spec.ts`, `symptomLog.service.ts`, `symptomLog.foundation.spec.ts` و دو اسکریپت DB فوق. هیچ migration جدید، deploy، push یا commit انجام نشده است.

**وضعیت کلی همچنان ناتمام و غیرآماده production است.** تست JWT/guard واقعی، outbox، سایر عملیات و دسته‌ها، scheduling/capacity/offline و دستگاه واقعی باقی‌اند؛ این تغییرات نباید به معنی اتمام شش محور تلقی شوند.

## M. ادامه پس از درخواست تکمیل همه موارد

**وضعیت همچنان ناتمام و نامناسب production است.** موارد زیر پیشرفت جدیدند، نه ادعای تکمیل همه شش محور:

1. در `reminderOccurrence.service.ts` تغییر وضعیت occurrence با compare-and-set به شرط patient و وضعیت قابل اقدام انجام می‌شود تا دو اقدام متناقضِ همزمان نتوانند نتیجه یکدیگر را overwrite کنند. ویرایش occurrence نیز فقط تا زمان باقی‌بودن وضعیت قابل اقدام نوشته می‌شود؛ اگر action همزمان برنده شده باشد 409 برمی‌گردد. این تغییر جایگزین idempotency مبتنی بر کلید/تعارض payload همه endpointها نیست.
2. `scripts/occurrence-race-db.integration.cjs`: سرویس واقعی با PostgreSQL واقعی و ۲۰ action همزمان متضاد آزموده شد؛ یک وضعیت terminal، retry با همان وضعیت و رد ویرایش دیرهنگام و denial از access stub بررسی شدند. این تست Nest/JWT واقعی نیست و access در آن stub است. تست واحد سرویس ۱۳ مورد موفق دارد.
3. app: `serializedStorage.ts` نوشتن/حذف async صف به یک کلید را سریالی می‌کند تا write قدیمی بعد از write جدید تمام نشود. تست ترتیب، read و recovery بعد از failure با mock موفق است. این لایه فقط ordering است؛ persistence اتمیک در برابر قطع فرایند، تراکنش durable، حفاظت از hydration و محدودیت حجم SecureStore را اثبات نمی‌کند. `offlineQueue.persistence.test.ts` با ترتیب جدید سازگار شد.
4. اعلان activity و measurement دیگر در payload به‌اشتباه medication نامیده نمی‌شود، medication plan id و critical medication نمی‌گیرد و متن دارویی یا نام خصوصی برای آن تولید نمی‌شود؛ requestهای قدیمی با نوع نادرست در reconcile دوباره مسلح می‌شوند. native device تست نشده و منطق باقی‌ماندهٔ capacity/refill و تضمین تحویل تکمیل نیست.

### نتایج

- backend `npm run build` و full Jest: ۱۹۵ suite موفق، ۲ suite skip، ۱۵۶۸ تست موفق و ۱۲ skip. `npx tsc --noEmit -p tsconfig.build.json` موفق. تست DB مربوط به occurrence جداگانه موفق؛ access stub دارد.
- app `npx tsc --noEmit` موفق؛ Jest هدفمند صف ۳ suite/۱۰ تست و pipeline اعلان ۱ suite/۳۹ تست موفق؛ full Jest نهایی ۱۸۸ suite/۱۶۳۴ تست موفق. یک full Jest قبلی همزمان با بار دیگر با ۱ شکست timeout در progress داشت؛ تکرار همان suite به‌تنهایی با ۲۸ تست موفق و full run نهایی نیز موفق بود.
- ESLint هدفمند فایل‌های صف جدید بدون خطا؛ برای pipeline اعلان صفر error و ۷ warning. ESLint هدفمند occurrence service/spec دارای ۲۸ خطای type-safety در بخش‌های دیگر همان فایل‌ها است؛ موفق اعلام نمی‌شود. `git diff --check` در هر دو مخزن موفق بود.
- Push واقعی، migration و deployment production، commit و push انجام نشده است.

هنوز از جمله موارد قابل‌کنترل باقی‌اند: idempotency اتمیک و conflict برای بقیه mutationها و چهار دسته، transactional outbox، ایمنی crash/hydration و revision/tombstone آفلاین، ledger و fairness/refill در شرایط واقعی و correctness بلندمدت timezone/DST. همچنین آزمون واقعی HTTP/JWT/authorization و Android/iOS انجام نشده است. این فهرست کامل نیست و هیچ معیار production یا تکمیل کل مأموریت را تأیید نمی‌کند.

## N. چک‌لیست مأموریت نهایی A تا I

تیک‌ها صرفاً در صورت تحقق کامل همان عبارت و وجود شواهد ثبت می‌شوند. موارد ناقص عمداً بدون تیک‌اند؛ گزارش‌های قبل جزئیات پیشرفت محدود را دارند.

### A. Scheduling و Occurrence
- [ ] موتور زمان‌بندی چهار دسته بررسی و یکپارچه شد.
- [ ] تمام حالت‌های Interval، Multiple Times، Weekdays و Cyclic تست شدند.
- [ ] occurrence ID پایدار و یکتا است.
- [ ] تولید مجدد occurrence duplicate ایجاد نمی‌کند.
- [ ] وضعیت‌های Complete، Skip و Snooze درست کار می‌کنند.
- [ ] race condition بین actionهای همزمان کنترل شده است.
- [ ] ویرایش occurrence terminal رد می‌شود.
- [ ] پایان، توقف و حذف Plan درست مدیریت می‌شوند.
- [ ] timezone و DST بررسی و تست شده‌اند.
- [ ] تغییر timezone مدیریت می‌شود.
- [ ] تولید occurrence بلندمدت تست شده است.
- [ ] PRN بدون notification schedule کار می‌کند.
- [ ] ثبت دستی برای موارد لازم وجود دارد.
- [ ] تست‌های Backend و APP موفق هستند.

### B. Capacity، Fairness و Refill
- [ ] Capacity Manager مشترک پیاده‌سازی شده است.
- [ ] ظرفیت واقعی از policy داخلی اپ تفکیک شده است.
- [ ] overflow ledger پایدار دارد.
- [ ] اعلان‌های overflow گم نمی‌شوند.
- [ ] fairness بین چهار دسته پیاده‌سازی شده است.
- [ ] اولویت‌بندی مستند است.
- [ ] آزادشدن ظرفیت باعث refill می‌شود.
- [ ] refill به بازشدن Today Screen وابسته نیست.
- [ ] refill بعد از restart بررسی شده است.
- [ ] race condition بین refillها کنترل شده است.
- [ ] خطاهای schedule و cancel قابل‌بازیابی هستند.
- [ ] تست‌های ظرفیت و overflow موفق هستند.
- [ ] تست fairness و recovery موفق است.

### C. Permission و Reconciliation
- [ ] چرخه کامل permission بررسی و پیاده‌سازی شده است.
- [ ] notification permission و exact alarm تفکیک شده‌اند.
- [ ] تغییر permission در Settings شناسایی می‌شود.
- [ ] بازگشت permission باعث reconciliation می‌شود.
- [ ] Plan بدون permission از بین نمی‌رود.
- [ ] PRN به notification permission وابسته نیست.
- [ ] Backend و local state قابل‌تطبیق هستند.
- [ ] OS scheduled notifications reconcile می‌شوند.
- [ ] اعلان‌های اضافه و گمشده شناسایی می‌شوند.
- [ ] اعلان‌های Plan حذف‌شده لغو می‌شوند.
- [ ] خطای لغو و زمان‌بندی بی‌صدا نادیده گرفته نمی‌شود.
- [ ] وضعیت‌های واقعی اعلان در UI نمایش داده می‌شوند.
- [ ] تست‌های permission و reconciliation موفق هستند.

### D. Push Notification
- [ ] معماری Provider مستقل کامل است.
- [ ] Device Token registration کامل است.
- [ ] Token refresh مدیریت می‌شود.
- [ ] Unregister و logout کامل است.
- [ ] token متعلق به کاربر صحیح است.
- [ ] invalid token مدیریت می‌شود.
- [ ] transactional push outbox پیاده‌سازی شده است.
- [ ] retry و backoff واقعی تست شده‌اند.
- [ ] expiration و dead-letter مدیریت شده‌اند.
- [ ] Mock Provider سناریوهای موفق و ناموفق را تست کرده است.
- [ ] provider response و receipt قرارداد مشخص دارند.
- [ ] هیچ موفقیت ساختگی برای Push گزارش نمی‌شود.
- [ ] مستندات دقیق فعال‌سازی Provider ایجاد شده است.
- [ ] موارد نیازمند credential خارجی مشخص شده‌اند.

### E. Offline-First
- [ ] هر چهار دسته Treatment پوشش داده شده‌اند.
- [ ] Create، Update و Delete آفلاین کار می‌کنند.
- [ ] Logها آفلاین ثبت می‌شوند.
- [ ] Occurrence actionها آفلاین مدیریت می‌شوند.
- [ ] Storage پایدار و مناسب پیاده‌سازی شده است.
- [ ] hydration و write ordering ایمن هستند.
- [ ] recovery پس از restart تست شده است.
- [ ] outbox محلی پیاده‌سازی شده است.
- [ ] operation ID و idempotency key پایدار هستند.
- [ ] revision و conflict resolution پیاده‌سازی شده است.
- [ ] tombstone برای حذف مدیریت می‌شود.
- [ ] retry و backoff پیاده‌سازی شده‌اند.
- [ ] خطاهای 4xx و 5xx تفکیک می‌شوند.
- [ ] عملیات ردشده بی‌صدا حذف نمی‌شوند.
- [ ] تغییر account و logout ایمن است.
- [ ] crash recovery تست شده است.
- [ ] sync duplicate ایجاد نمی‌کند.
- [ ] تست storage واقعی انجام شده است.
- [ ] تست‌های offline و sync موفق هستند.

### F. Backend Security، Transaction، Idempotency و Outbox
- [ ] خطر replay قبل از authentication به‌صورت ریشه‌ای حل شده است.
- [x] هیچ middleware عمومی پاسخ mutation را قبل از authorization replay نمی‌کند.
- [ ] تمام mutation endpointهای مرتبط فهرست و بررسی شده‌اند.
- [ ] authorization منبع در مسیر صحیح اجرا می‌شود.
- [ ] جداسازی کاربران و patientها تست شده است.
- [ ] قرارداد idempotency یکپارچه تعریف شده است.
- [ ] idempotency اتمیک پیاده‌سازی شده است.
- [ ] payload conflict با 409 مدیریت می‌شود.
- [ ] درخواست‌های concurrent duplicate mutation ایجاد نمی‌کنند.
- [ ] transaction و rollback تست شده‌اند.
- [ ] retry پس از timeout تست شده است.
- [ ] تمام چهار دسته پوشش داده شده‌اند.
- [ ] Plan و Occurrence mutationها بررسی شده‌اند.
- [ ] transactional outbox پیاده‌سازی شده است.
- [ ] dispatcher و retry outbox تست شده‌اند.
- [ ] audit و aggregation قابل‌بازیابی هستند.
- [x] تست HTTP واقعی با JWT و guard انجام شده است.
- [x] تست PostgreSQL واقعی انجام شده است.
- [x] تست Redis واقعی انجام شده است.
- [ ] تست‌های race و multi-user موفق هستند.

### G. کیفیت و Regression
- [x] Backend build موفق است.
- [x] Backend typecheck موفق است.
- [x] Backend full Jest موفق است.
- [x] APP typecheck موفق است.
- [x] APP full Jest موفق است.
- [ ] Lint فایل‌های تغییرکرده موفق است.
- [x] lint کامل بررسی شده است.
- [x] تست‌های skip شده بررسی شده‌اند.
- [x] migrationها روی DB آزمایشی خالی اجرا شده‌اند.
- [ ] migration از نسخه قبلی روی DB آزمایشی بررسی شده است.
- [x] `git diff --check` موفق است.
- [ ] regression هر چهار دسته موفق است.
- [ ] هیچ خطای شناخته‌شده مرتبط با این مأموریت بدون ثبت باقی نمانده است.

### H. Native و External Blockers
- [x] ابزارهای Android و iOS بررسی شده‌اند.
- [ ] Android build یا تست native در صورت امکان اجرا شده است.
- [ ] Android emulator در صورت دسترسی تست شده است.
- [ ] iOS simulator در صورت دسترسی تست شده است.
- [x] محدودیت‌های واقعی محیط مستند شده‌اند.
- [ ] تست‌های قابل‌انجام به بهانه نبود دستگاه کنار گذاشته نشده‌اند.
- [ ] تمام External Blockers با دلیل و مدرک ثبت شده‌اند.
- [ ] برای هر blocker اقدام لازم از مالک پروژه مشخص شده است.

### I. امنیت انتشار
- [x] هیچ migration روی Production اجرا نشده است.
- [x] هیچ deploy بدون مجوز انجام نشده است.
- [x] هیچ commit یا push بدون مجوز انجام نشده است.
- [x] credential واقعی در Git یا گزارش ثبت نشده است.
- [x] داده واقعی کاربران در تست‌ها دست‌کاری نشده است.

## O. اجرای درخواست نهایی — ۲۰۲۶-۱۱-۰۱

### ۱. Executive Summary و وضعیت شش محور

**Implementation Complete: خیر. External Validation Pending: بله، اما موانع خارجی علت همهٔ ناتمامی‌ها نیستند. Production Ready: خیر.** کارهای قابل‌کنترلِ متعدد هنوز باقی‌اند؛ این گزارش آن‌ها را به مانع خارجی تبدیل نمی‌کند. جدول B و بندهای L و M همچنان وضعیت اولیه و بخش عمده وضعیت نهایی‌اند. در این دور، شاخه خطرناک replay هر دو مسیر middleware عمومی به pass-through تبدیل شد، اما **هیچ جایگزین عمومی idempotency اضافه نشده و سایر mutationها ممکن است با retry تکرار شوند**. این تغییر را بدون تکمیل قرارداد domain و بررسی رفتار کلاینت منتشر نکنید.

- Scheduling/Occurrence: بخشی موجود و CAS پیشین؛ یکپارچگی، DST، PRN و lifecycle کامل نشده.
- Capacity/Fairness/Refill: policy محلی موجود؛ ledger durable و fairness کامل نشده.
- Permission/Reconciliation: gate و برخی reconcileها وجود دارند؛ lifecycle و native کامل تأیید نشده.
- Push: provider واقعی خاموش؛ قفل claim اصلاح شد، ولی transactional outbox و end-to-end retry کامل نیست.
- Offline: صف موجود با ordering و حفظ خطا؛ storage تراکنشی، migration محلی، conflict و همه دسته‌ها کامل نیستند.
- Backend security/idempotency/outbox: replay عمومی برداشته شد؛ idempotency اتمیک فقط در برخی سرویس‌ها، و outbox جامع/لیست endpointها کامل نیست.

### ۲. معماری و تغییرات این دور

- `YARA_BACKEND/src/modules/security/security.middleware.ts`: middleware فقط next می‌کند؛ وجود `req.user` دیگر موجب replay نمی‌شود. `src/modules/security/middleware/idempotency.middleware.ts` مسیر تاریخی را به همان کلاس ارجاع می‌دهد. `app.module.ts` و entity مستندات گمراه‌کننده قبلی را اصلاح می‌کنند. تست قبلی که replay ناامن را می‌خواست با تست‌های منع replay جایگزین شده؛ رفتار قبلیِ cache غیرقابل‌استفاده برای authorization بود. **این اقدام به تنهایی idempotency نیست** و کاهش قابلیت cache را نباید پنهان کرد.
- `src/modules/notification/services/notificationClaim.service.ts`: شرط claim دیگر attempt در حال پردازش با token معتبر را دوباره claim نمی‌کند؛ claim منقضی قابل بازیابی و terminal غیرقابل claim است. `notificationProvider.interface.ts` توضیح UNKNOWN را از «ACCEPTED» نادرست به عدم پذیرش اصلاح کرد. این تغییر جایگزین outbox و retry provider نیست.
- `src/modules/reminder-core/services/reminderOccurrence.service.ts` و spec: اصلاح type-safety، بدون تغییر عمدی قرارداد CAS. `src/modules/pharmacy/services/pharmacyStaff.acceptance.spec.ts`: تست DB قبلاً skip به دلیل registry ناقص TypeORM شکست خورد؛ به registry اصلی وصل و دوباره با موفقیت اجرا شد.
- APP: `medicationManagementShared.tsx` از token spacing مشترک برای مقدار ۱۲ استفاده می‌کند؛ `lint:ui` قبلاً شکست داشت و اکنون موفق است.
- `scripts/activity-nest-http-db.integration.cjs`: Nest controller، JWT strategy و guardهای واقعی، `PatientAccessService` واقعی و PostgreSQL واقعی؛ aggregation stub. `scripts/notification-claim-db.integration.cjs`: claim واقعی PostgreSQL بدون provider. `scripts/notification-bullmq-retry.integration.cjs`: BullMQ/Redis و producer/worker واقعی با dispatcher stub، نه اثبات retry provider. این سه اسکریپت فقط برای محیط دورریختنی‌اند.
- وضعیت آغاز و تمام فایل‌های از قبل modified/untracked: `REMINDER-FOUNDATION-EXECUTION-2026-11.md`. سایر تغییرات سابق در بخش E، L و M فهرست شده‌اند. `REMINDER-ENDPOINT-INVENTORY-2026-11.md` استخراج ایستای ۵۳ decorator است، نه تأیید فهرست کامل یا authorization/transaction هر endpoint.

### ۳. Endpoint، transaction و چهار دسته

`POST /activities/logs` و `POST /measurement/records` کلید actor-scoped و transaction دارند؛ آزمون HTTP واقعی تنها برای activity انجام شد و aggregation در آن stub است. symptom log نیز implementation اختصاصی دارد ولی کل قرارداد و HTTP واقعی این دور اثبات نشده. occurrence دارای CAS است، نه idempotency کامل payload/query. Planها، دارو، device و سایر مسیرها در inventory به‌صورت نامشخص علامت‌گذاری شده‌اند؛ blanket retry safety اثبات نشده. audit/aggregation و notification outbox در transaction دامنه کامل نیستند. چهار دسته به‌طور یکپارچه آزمون end-to-end نشده‌اند.

### ۴. دستورات و شواهد آزمایش

محیط PostgreSQL 17.11 و Redis 8.0.2 روی loopback و databaseهای دورریختنی `yara_test` و `yara_upgrade_test`؛ متغیرهای اتصال از محیط تأمین شدند و credential واقعی ثبت نشده است.

- `npm ci --no-audit --no-fund` در هر دو repo: موفق. اجرای اولیه `npx jest/eslint/tsc` پیش از نصب dependency شکست خورد؛ به‌عنوان موفقیت محاسبه نشده است.
- `DB_* ... npm run migration:run`: ۵۴ migration روی DB خالی موفق. روی DB دورریختنی دوم، `migration:run` سپس `migration:revert` و `migration:run` موفق: فقط بازگشت و اعمال مجدد آخرین migration `AddMedicationIndications1798900000000`، نه آزمون همه نسخه‌های قبلی یا داده واقعی.
- backend `npm run build` و سپس `RUN_DB_TESTS=1 DB_ACCEPTANCE=1 DB_* ... npx jest --runInBand`: ۱۹۷ suite و ۱۵۸۱ تست موفق، صفر skip؛ env DB tests قبلاً skip شده را فعال کرد. اولین اجرای هدفمند سه DB suite به علت metadata ناقص pharmacy شکست خورد (۳ fail، ۱۲ pass)؛ پس از اصلاح registry تست pharmacy سه تست موفق و اجرای کامل نهایی همه موفق شد.
- `ALLOW_DISPOSABLE_DB=1 DB_* ... node scripts/activity-nest-http-db.integration.cjs`: موفق؛ HTTP واقعی Nest، JWT معتبر/نامعتبر/منقضی و نبود JWT، cross-user 403، ۸ درخواست همزمان، یک log و payload conflict 409. aggregation stub؛ فقط activity log.
- `ALLOW_DISPOSABLE_DB=1 DB_* ... node scripts/notification-claim-db.integration.cjs`: موفق؛ ۲۰ claim همزمان، جلوگیری از claim مجدد در processing، بازیابی expiry، رد token قدیمی و عدم claim terminal. Provider استفاده نشده.
- `ALLOW_DISPOSABLE_DB=1 DB_* ... node scripts/occurrence-race-db.integration.cjs`: موفق؛ ۲۰ اقدام متضاد، retry و terminal؛ access stub.
- `ALLOW_DISPOSABLE_REDIS=1 node scripts/notification-bullmq-retry.integration.cjs`: موفق؛ Redis واقعی، producer/worker واقعی، یک exception ساختگی و موفقیت تلاش دوم؛ dispatcher stub، نه اثبات retry واقعی provider یا outbox.
- `ALLOW_DISPOSABLE_DB=1 DB_* ... node scripts/idempotency-preauth.integration.cjs`: موفق در fixture محدود احراز؛ در عین حال تکرار mutation بدون idempotency سرویس را نشان داد. JWT این fixture ساختگی است؛ نتیجه با تست Nest واقعی بالا متفاوت است.
- `npx eslint` روی فایل‌های backend همین دور (security، notification claim، occurrence، entity، app.module و pharmacy spec): موفق؛ `npx tsc --noEmit -p tsconfig.build.json` موفق. lint همه تغییرات تاریخی backend تأیید نشده است.
- APP `npx tsc --noEmit`: موفق. full Jest پس از اصلاح token spacing: ۱۸۸ suite و ۱۶۳۴ تست موفق، صفر skip. ESLint فایل‌های تغییرکرده app: صفر error و ۹ warning؛ `npm run lint:ui` پس از اصلاح موفق. `npm run lint` کامل شکست: ۶۱ error و ۲۱۷ warning در کل پروژه؛ نباید موفق تلقی شود.
- `git diff --check` در هر دو repo موفق. یک اجرای app Jest عمداً برای اجتناب از فشار همزمان با backend متوقف و پس از آن مجدداً اجرا شد؛ اجرای متوقف‌شده موفق محسوب نمی‌شود.

### ۵. Native، push و موانع خارجی

Linux x86_64، Java 11؛ `adb`, `emulator`, `sdkmanager`, `gradle`, `xcodebuild`, `xcrun` و EAS در PATH/پروژه یافت نشدند، `ANDROID_HOME` و `ANDROID_SDK_ROOT` خالی، `/dev/kvm` absent، پوشه native `android`/`ios` فعلی وجود ندارد. این‌ها نشان می‌دهند emulator/simulator آماده‌ای در محیط فعلی یافت نشده، **نه اثبات ناممکن بودن نصب Android SDK یا اجرای emulator نرم‌افزاری**. نصب/اجرای آن در این دور تکمیل نشد و نباید مانع خارجی قطعی فرض شود. iOS simulator به macOS/Xcode نیاز دارد؛ مالک باید محیط macOS/Xcode یا دستگاه در اختیار بگذارد تا native permission/reboot/schedule بررسی شود. Expo Go جایگزین native نیست.

Provider انتخاب نشده و credential واقعی وجود ندارد؛ فعال‌کردن ارسال واقعی بدون انتخاب Provider و مجوز مستقل ممنوع است. ساختار فعلی `PROVIDER_NOT_CONFIGURED` را موفقیت نمی‌شمارد. برای اتصال آینده انتخاب provider، حساب، credential امن، تنظیمات Android/iOS و تأیید staging لازم است؛ env name ساختگی اعلام نشده. این blocker فقط ارسال واقعی است و کمبود outbox/تست‌های قابل‌اجرا همچنان کار داخلی ناتمام محسوب می‌شود.

### ۶. تصمیم نهایی

هیچ migration production، deploy، commit یا push انجام نشده و داده واقعی استفاده نشده است. **ماموریت تکمیل نشده است؛ تمام گزینه‌های باقی‌مانده چک‌لیست بدون تیک هستند.** موارد ناتمام قابل‌کنترل شامل idempotency اتمیک همه endpointهای مرتبط، جلوگیری از duplicate در عملیات فعلی بدون کلید دامنه، transactional outbox، retry provider، endpoint authorization کامل، scheduler/capacity/fairness، permission، offline CRUD/conflict و بسیاری آزمون‌های DB/HTTP و native قابل‌اجرا هستند. Production Ready تأیید نمی‌شود.

## P. تکمیل محدود اصلاح dispatcher — ادامه ۱ نوامبر ۲۰۲۶

- در `YARA_BACKEND/src/modules/notification/services/notificationDispatcher.service.ts` dedup process-local بر پایه user/channel/template/plan حذف شد؛ دو اعلان متمایز دیگر به صرف اشتراک این مشخصات حذف نمی‌شوند. هویت تلاش بر اساس notification ID و channel و unique index پایگاه داده است. مسابقهٔ `find`/`save` فقط برای خطای PostgreSQL `23505` روی `UQ_notification_attempt_idempotency_key` با بازخوانی برنده مدیریت می‌شود؛ خطاهای دیگر پنهان نمی‌شوند.
- نتیجهٔ worker با claim از دست‌رفته دیگر وضعیت notification را بازنویسی نمی‌کند. Exception ارائه‌دهنده، در صورت موفقیت finalise، FAILED ثبت می‌شود. provider فاقد تأیید تحویل نمی‌تواند نتیجه را DELIVERED نشان دهد: وضعیت صرفاً accepted/sent است.
- آزمون `YARA_BACKEND/scripts/notification-dispatcher-db.integration.cjs` با PostgreSQL 17 واقعی و **provider آزمایشی بدون push**: ۱۲ فراخوانی هم‌زمان یک اعلان به یک تلاش و یک فراخوانی provider رسید؛ اعلان مستقل هم‌مشخصات حذف نشد؛ retry بعد rate limit موفق؛ claim که عمداً جایگزین شد نتیجهٔ worker قدیمی را روی notification ننوشت؛ exception به FAILED رسید؛ provider فاقد confirmation نتیجهٔ delivered نساخت. این آزمون اثبات provider واقعی، exactly-once یا outbox نیست.
- فرمان: `ALLOW_DISPOSABLE_DB=1 DB_HOST=127.0.0.1 DB_PORT=55432 DB_USERNAME=yara_test DB_NAME=yara_test node scripts/notification-dispatcher-db.integration.cjs` با credential محلی disposable در محیط اجرا؛ موفق. `npx eslint src/modules/notification/services/notificationDispatcher.service.ts` و `npx tsc --noEmit -p tsconfig.build.json` موفق. پس از تغییر، `npm run build` و `RUN_DB_TESTS=1 DB_ACCEPTANCE=1 ... npx jest --runInBand` مجدداً موفق: **۱۹۷ suite، ۱۵۸۱ تست، صفر skip**.
- **ریسک باقی‌مانده:** انقضای claim هنگام ارسال با نتیجهٔ نامعلوم ممکن است باعث ارسال مجدد در provider شود؛ atomicity وضعیت notification و attempt، outbox، retry/backoff واقعی provider و receipt هنوز ثابت نشده‌اند. FAILED پس از exception به معنی اطلاع از عدم ارسال نیست. Rate limit همچنان خطا برمی‌گرداند و تحویل مجدد به queue/sweeper وابسته است.
- سایر ناتمامی‌های بخش‌های قبل از جمله idempotency عمومی post-authorization، outbox، PRN، ledger/refill، offline durable، lint کامل و native پابرجا هستند. **Implementation Complete: خیر؛ Production Ready: خیر.** Push واقعی فعال نشده، migration production و deploy اجرا نشده‌اند.

## Q. دکمه‌های مجوز اعلان

- صفحهٔ مجوز برای وضعیت قابل‌درخواست، دکمهٔ فعال‌سازی درخواست سیستم و برای تمام وضعیت‌های فاقد مجوز، دکمهٔ مستقل بازکردن تنظیمات دارد؛ حتی وقتی وضعیت قابل‌خواندن نیست. راهنمای روشن‌کردن اعلان در تنظیمات و بررسی دوباره اضافه شد. هیچ تیک یا تأیید ساختگی درون اپ وجود ندارد و ادامه وابسته به خواندن موفق مجوز سیستم است. بازکردن تنظیمات در Expo Go به تنظیمات میزبان می‌رود؛ با runtime غیرفعال Expo Go، صرف تغییر تنظیمات قابلیت اعلان را فعال نمی‌کند و نسخهٔ نصب‌شدهٔ سازگار لازم است.
- `useNotificationPermissionGate.test.tsx`: سه تست unreadable/settings، درخواست و ادامه پس از بررسی، و خطای بازکردن تنظیمات موفق. دو suite هدفمند: ۱۸ تست موفق؛ TypeScript، ESLint هدفمند و lint:ui موفق. اجرای کامل اول یک شکست به علت متن تغییرکرده داشت و با حفظ برچسب قبلی برطرف شد؛ اجرای بعدی یک شکست زمان‌بندی در تست نامرتبط progress داشت، suite جداگانه ۲۸ تست موفق و بازاجرای کامل ۱۸۹ suite / ۱۶۳۷ تست موفق شد. آزمون device/native انجام نشده است.
- هشدارهای پایان بخش P دربارهٔ ناتمام‌بودن implementation و ریسک retry بک‌اند برقرار است. کاربر با اطلاع از ریسک، پوش هر دو مخزن را درخواست کرد؛ پوش به معنی deploy یا آمادگی production نیست.
