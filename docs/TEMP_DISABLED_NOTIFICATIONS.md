# TEMPORARILY DISABLED — Notification Features (Expo Go)

## به‌روزرسانی ۲۰۲۶-۱۱-۰۲: تعویق درخواست مجوز در دورهٔ توسعه

این به‌روزرسانی بر توضیحات تاریخی پایین دربارهٔ دکمه یا گیت مجوز اولویت دارد:

- ثبت یادآورهای دارو، شاخص، فعالیت و حال و ویرایش دارو به مجوز اعلان وابسته نیست و در این مسیرها درخواست مجوز یا صفحهٔ مسدودکننده نمایش داده نمی‌شود. درخواست دستی مجوز از صفحهٔ تنظیمات اعلان نیز موقتاً برداشته شده است. هیچ مقدار `granted` ساختگی ثبت نمی‌شود.
- وضعیت مجوز همچنان به‌صورت **خواندنی** در تنظیمات و زیرساخت اعلان بررسی می‌شود؛ یادآور می‌تواند ذخیره و همگام شود، اما بدون مجوز واقعی، اعلان دستگاه نمایش داده نمی‌شود. نتیجهٔ ذخیره یا همگام‌سازی به معنی تحویل اعلان نیست. ذخیرهٔ دارو local-first است؛ ثبت شاخص، فعالیت و حال همچنان به API نیاز دارد و این تغییر آن‌ها را آفلاین‌فرست نمی‌کند.
- حفاظت Expo Go که در ادامه مستند شده، تغییری نکرده است: اعلان محلی در آن محیط همچنان غیرفعال است. رفتار Development Build و سیستم‌عامل باید جداگانه روی دستگاه بررسی شود.
- پیش از انتشار باید تجربهٔ رضایت‌محور درخواست مجوز و بازیابی پس از تغییر وضعیت در تنظیمات سیستم طراحی و آزمایش شود؛ ذخیرهٔ برنامه نباید به دادن مجوز گره بخورد. کد گیت قبلی در تاریخچهٔ Git پیش از این تغییر در دسترس است، اما بازگرداندن بی‌تغییر آن به‌دلیل وابسته‌کردن ثبت یادآور به مجوز مناسب نیست. تست دستگاه، revocation، بازگشت مجوز و تحویل اعلان واقعی الزامی است.

---

> **وضعیت کلی: TEMPORARILY DISABLED (فقط در Expo Go)**
>
> تاریخ: 2026-09-24 (به‌روزرسانی — ریشه‌یابی کامل)
> هدف: اجرای واقعی اپ در **Expo Go (Android)** بدون crash مربوط به
> `expo-notifications`، بدون حذف هیچ کد/dependency.

---

## ۱. ROOT CAUSE واقعی (چرا guardهای قبلی کافی نبود)

**خطای کاربر:**
```
Error: expo-notifications:
Android Push notifications (remote notifications) functionality provided by
expo-notifications was removed from Expo Go with SDK 53.
Stack: warnOfExpoGoPushUsage ← addPushTokenListener ← anonymous@...
```

**ریشهٔ دقیق:**

1. Entry اصلی پکیج `expo-notifications` (`node_modules/expo-notifications/build/index.js`)
   در خط ۳۶ این re-export را دارد:
   ```js
   export { setAutoServerRegistrationEnabledAsync } from './DevicePushTokenAutoRegistration.fx';
   ```

2. ماژول `DevicePushTokenAutoRegistration.fx.js` یک **side effect در سطح ماژول**
   (module scope — «A global scope device push token subscription, never
   cleared») دارد:
   ```js
   if (ServerRegistrationModule.getRegistrationInfoAsync) {
     addPushTokenListener(async (token) => { ... });   // ← هنگام EVALUATE شدن ماژول اجرا می‌شود!
     ServerRegistrationModule.getRegistrationInfoAsync().then(...);
   }
   ```

3. `addPushTokenListener` (در `TokenEmitter.js`) اولین کاری که می‌کند
   `warnOfExpoGoPushUsage()` است — و در `warnOfExpoGoPushUsage.js`:
   ```js
   if (isRunningInExpoGo() && !didWarn) {
     if (Platform.OS === 'android') {
       throw new Error(message);   // ← در Android + Expo Go: THROW، نه warning!
     }
   }
   ```

**نتیجه:** صرفِ `import` کردن `expo-notifications` (حتی اگر هیچ تابعی از آن
نخوانید) در Expo Go Android اپ را **قبل از اولین فریم** کرش می‌کند — در زمان
**evaluate شدن import**، نه در زمان اجرای تابع. بنابراین guardهایی که داخل
توابع قرار داشتند (`if (!areLocalNotificationsActive()) return;`) هرگز فرصت
اجرا پیدا نمی‌کردند: کرش قبل از آن‌ها، در خط ۱ همان فایل‌ها اتفاق می‌افتاد.

### ۱.۱ فایل/فایل‌هایی که crash را ایجاد می‌کردند (import chain کامل)

```
index.js (registerRootComponent)
└─ src/app/App.tsx
   └─ src/app/AppBootstrap.tsx
      └─ src/app/bootstrap/useAppBootstrap.ts
         └─ src/app/offline/localNotifications.ts
            └─ خط ۱: import * as Notifications from "expo-notifications"   ← نقطهٔ کرش
               └─ node_modules/expo-notifications/build/index.js (خط ۳۶)
                  └─ export ... from './DevicePushTokenAutoRegistration.fx'
                     └─ addPushTokenListener(...) در سطح ماژول               ← side effect
                        └─ warnOfExpoGoPushUsage()
                           └─ isRunningInExpoGo() && Platform.OS==='android' → THROW
```

مسیر دوم (هم‌زمان): `src/lib/settings/notificationChannel.ts` هم `expo-notifications`
را static import می‌کرد (از همان `localNotifications.ts` و صفحهٔ تنظیمات
لود می‌شد) — مسیر سوم، `src/lib/settings/deviceState.ts` که `await import(...)`
دYNAMIC داشت ولی در dev build همان ماژول را evaluate می‌کرد (در Expo Go قبل از
تغییر، guard قبل از dynamic import کار می‌کرد و مسدود بود، اما برای تمیزکاری
و single-source به loader مشترک وصل شد).

### ۱.۲ چرا push token در کد اپ نبود ولی خطا «push token» بود؟

هیچ‌جا در `src/` کد `getExpoPushTokenAsync`/`addPushTokenListener` وجود نداشت.
صاحب این صدا، **خود پکیج expo-notifications** است: ماژول fx آن «auto-registration
device push token» را به‌طور خودکار (بدون هیچ کد از ما) هنگام import ثبت می‌کند.
این قابلیت برای Development Build طراحی شده و در Expo Go (SDK 53+) عمداً throw
می‌کند.

---

## ۲. FIX اعمال‌شده

**اصل:** در Expo Go، ماژول `expo-notifications` هرگز EVALUATE نشود. در
Development Build، دقیقاً مثل قبل evaluate شود.

1. **تک‌مکان‌سازی بارگذاری:** `loadNotificationsModule()` در
   `src/lib/settings/notificationsRuntime.ts` — تنها نقطهٔ کل اپ که
   `expo-notifications` را بارگذاری می‌کند:
   - یک `require` در **بدنهٔ تابع** (lazy): Metro ماژول را در bundle دارد ولی
     evaluate آن را به اولین اجرای تابع موکول می‌کند؛
   - دو لایهٔ guard: (الف) call-site قبل از صدا زدن آن `areLocalNotificationsActive()`
     را چک می‌کند، (ب) خود loader هم چک می‌کند و در runtime غیرفعال throw می‌کند.

2. **حذف static import از کل زنجیرهٔ startup:**
   - `src/app/offline/localNotifications.ts`: `import * as Notifications` حذف شد؛
     هر تابع بعد از gate، `const Notifications = loadNotificationsModule()` می‌کند.
     ثبت `setNotificationHandler` (که در سطح ماژول بود) درون
     `if (areLocalNotificationsActive())` و با loader اجرا می‌شود.
   - `src/lib/settings/notificationChannel.ts`: static import حذف شد؛
     `syncReminderChannel` / `readNotificationPermission` / `sendTestNotification`
     / `importanceFor` همه از loader استفاده می‌کنند.
   - `src/lib/settings/deviceState.ts`: `await import(...)` جایگزین با loader مشترک
     (همان رفتار قبلی — در Expo Go به‌دلیل gate، ماژول evaluate نمی‌شود).
   - `src/features/settings/screens/NotificationSettingsScreen.tsx`:
     `await import("expo-notifications")` (دکمهٔ مجوز) به loader مشترک وصل شد
     (defense in depth؛ در Expo Go اصلاً unreachable است چون `canAsk` false است).

3. **تست regression قفل‌کننده:** `src/lib/settings/notificationsRuntime.expoGo.test.ts`
   - Expo Go را شبیه‌سازی می‌کند (`appOwnership="expo"`, `Platform.OS="android"`).
   - ماک `expo-notifications` **در سطح ماژول** با همان پیام خطای واقعی throw می‌کند
     (دقیقاً مثل رفتار واقعی ماژول در Expo Go Android).
   - اگر هر فایلی در زنجیرهٔ startup دوباره `expo-notifications` را static import
     کند، این تست با همان کرش کاربر fail می‌شود.
   - قبل از fix: **FAIL** با پیام دقیق کاربر (اثبات reproducing)؛ بعد از fix: **PASS**.

### ۲.۱ اثبات روی bundle واقعی (Phase 3)

بررسی گراف ماژول‌ها از `index.bundle?platform=android&dev=true` (4244 ماژول):

| بررسی | نتیجه |
|---|---|
| موقعیت‌های `require(..., "expo-notifications")` در کل bundle ۱۶MB | **دقیقاً ۱** — در بدنهٔ تابع `loadNotificationsModule()` (line 102958) |
| ماژول‌هایی که fx module (id 778) را require می‌کنند | فقط داخل خود پکیج (index 769 + getExpoPushTokenAsync 774) — هر دو پشت lazy require ما |
| ماژول‌هایی که index پکیج (id 769) را require می‌کنند | **فقط** `src/lib/settings/notificationsRuntime.ts` (id 768) |
| dependencies ماژول `localNotifications.ts` (id 3428) | `[3, 739, 3200, 768]` — **بدون 769** |
| dependencies ماژول `notificationChannel.ts` (id 3200) | `[3, 768]` — **بدون 769** |
| dependencies ماژول `deviceState.ts` (id 767) | `[3, 768]` — **بدون 769** |

یعنی در Expo Go: entry → … → runtime module evaluate می‌شود (فقط تعریف تابع)،
`require` اجرا نمی‌شود، ماژول `expo-notifications` (و fx و `addPushTokenListener`)
هرگز evaluate نمی‌شوند → **startup بدون کرش**.

---

## ۳. وضعیت فعلی قابلیت‌ها

### ۳.۱ در Expo Go (gate بسته)

| قابلیت | وضعیت | رفتار |
|---|---|---|
| Push/remote notifications (token، listener، auto-registration) | **TEMPORARILY DISABLED** | ماژول اصلاً evaluate نمی‌شود؛ هیچ remote push API اجرا نمی‌شود |
| Local reminders (schedule/cancel/reconcile) | **TEMPORARILY DISABLED** | no-op امن؛ دادهٔ یادآورها در UI همچنان از API می‌آید |
| `setNotificationHandler` | **TEMPORARILY DISABLED** | ثبت نمی‌شود (چیزی schedule هم نمی‌شود) |
| Tap routing (deep link اعلان) | **TEMPORARILY DISABLED** | no-op uninstaller (قرارداد bootstrap دست‌نخورده) |
| Android channel sync | **TEMPORARILY DISABLED** | no-op |
| خواندن مجوز (permission) | **TEMPORARILY DISABLED** | `readable:false` / `null` — UI صادقانه «در این پلتفرم قابل خواندن نیست» نشان می‌دهد |
| اعلان آزمایشی | **TEMPORARILY DISABLED** | `not_supported` + پیام استاندارد صفحه |
| اعلان‌های درون‌برنامه‌ای (API: لیست، unread count، mark-as-read) | **فعال** | native module ندارند — تغییر نکرده‌اند |
| سوییچ‌های `push_enabled`/`email_enabled`/دسته‌بندی‌ها | **فعال** | فقط pref سرور (API) — تغییر نکرده‌اند |
| Deep link `salamat://today/reminder/:id` | **فعال** | مسیر navigation — دست‌نخورده |

### ۳.۲ در Development Build (gate باز)

- `loadNotificationsModule()` اولین بار در bootstrap صدا زده می‌شود (ثبت handler +
  probe مجوز) و ماژول دقیقاً مثل قبل evaluate می‌شود — شامل side effect خود
  auto-registration پکیج (رفتار طراحی‌شدهٔ آن در dev build).
- **هیچ تغییر رفتاری** نسبت به کد اصلی ندارد؛ همهٔ تست‌های موجود (461) + ۲ تست
  regression جدید (463) pass هستند.

---

## ۴. فهرست تغییرات

| فایل | تغییر |
|---|---|
| `src/lib/settings/notificationsRuntime.ts` | **loader جدید** `loadNotificationsModule()` (lazy require + دو لایهٔ guard) + گیت قبلی (`LOCAL_NOTIFICATIONS_ENABLED_IN_EXPO_GO`, `isRunningInExpoGo`, `areLocalNotificationsActive`) |
| `src/app/offline/localNotifications.ts` | حذف static import؛ ۶ نقطهٔ صدا به loader وصل (handler در سطح ماژول + ۵ تابع) + guardها |
| `src/lib/settings/notificationChannel.ts` | حذف static import؛ ۴ نقطه صدا به loader وصل + ۳ guard |
| `src/lib/settings/deviceState.ts` | `await import(...)` → loader مشترک (۱ guard قبلی حفظ شد) |
| `src/features/settings/screens/NotificationSettingsScreen.tsx` | `await import("expo-notifications")` → loader مشترک |
| `src/lib/settings/notificationsRuntime.expoGo.test.ts` | **جدید** — تست regression (شبیه‌سازی Expo Go Android؛ fail با کرش واقعی اگر static import برگردد) |
| `docs/TEMP_DISABLED_NOTIFICATIONS.md` | این سند (به‌روزرسانی با root cause واقعی) |

**حذف‌شده: هیچ.** **Dependency uninstall‌شده: هیچ** (`expo-notifications` و
`expo-dev-client` هر دو سر جایشان). **تغییر در UI / navigation / auth / API /
state / business logic: هیچ.**

---

## ۵. اعتبارسنجی

| بررسی | نتیجه |
|---|---|
| تست regression روی کد **قبل** از fix | FAIL با پیام دقیق کرش کاربر (reproducing اثبات‌شده، stack: `localNotifications.ts:1`) |
| تست regression بعد از fix | PASS (ماژول در Expo Go evaluate نمی‌شود) |
| `npx jest` (کل repo) | **463/463 pass** (۴۴ suite که با ESM `lucide-react-native` می‌افتند از قبل موجود و unrelated است — با stash verify شده) |
| `tsc --noEmit` | فایل‌های source تغییرشده صفر خطا (فقط همان ایراد قدیمی jest-types در فایل‌های تست، repo-wide و از قبل) |
| `npx expo start --go` + fetch bundle | سرور بالا آمد، bundle 4244 ماژول بدون خطا |
| **Module graph آنالیز dev bundle** | دقیقاً ۱ موقعیت require، داخل بدنهٔ تابع؛ زنجیرهٔ startup بدون هیچ require مستقیم به پکیج (جدول ۲.۱) |
| `npx expo export --platform android` | release bundle (Hermes) بدون خطا |
| اجرای واقعی Expo Go روی گوشی | **در این محیط (headless) امکان‌پذیر نیست** — صریحاً اعلام می‌شود. نزدیک‌ترین اثبات‌ها: تست regression + آنالیز module graph بالا |

> **راهنمای اجرا برای شما:**
> ```bash
> npx expo start --go -c
> ```
> (نکته: چون `expo-dev-client` در dependencies است، `expo start` ساده به‌طور
> پیش‌فرض development build را target می‌کند؛ `--go` هدف را قاطع روی Expo Go
> می‌گذارد. پکیج دست‌نخورده ماند چون uninstall ممنوع بود.)

---

## ۶. TODO Checklist — فعال‌سازی مجدد

- [ ] **مرحله ۱ — Development Build (راه اصلی و پیشنهاد Expo برای push):**
  - [ ] `npx expo run:android` یا `eas build --profile development --platform android/ios`
  - [ ] بدون هیچ تغییر کدی: `isRunningInExpoGo()` false است → gate باز → کل زیرسیستم (شامل auto-registration پکیج) مثل قبل فعال است
  - [ ] چک: channel `salamat-reminders` ساخته می‌شود / یادآور schedule و نمایش داده می‌شود / اعلان آزمایشی کار می‌کند
- [ ] **مرحله ۲ — (اختیاری) فعال‌سازی در Expo Go:**
  - [ ] `LOCAL_NOTIFICATIONS_ENABLED_IN_EXPO_GO = true` در `src/lib/settings/notificationsRuntime.ts`
  - [ ] ⚠️ محدودیت پلتفرمی: در Expo Go Android، **remote push** (token/auto-registration)
        باز هم throw می‌کند — این محدودیت خود Expo Go (SDK 53+) است و با هیچ
        تنظیمی در سمت ما رفع نمی‌شود. Local notification در Expo Go «accurately
        simulated» نیست (مستندات رسمی Expo) — حالت flag=true فقط برای دمو سبک مناسب است
  - [ ] اگر flag=true کردید، تست `notificationsRuntime.expoGo.test.ts` باید به‌روزرسانی
        شود (مکانش را در همان فایل در نظر داشته باشید)
- [ ] **مرحله ۳ — (فقط اگر خواستید معماری گیت را هم پاک کنید):**
  - [ ] برگرداندن static import در `localNotifications.ts` و `notificationChannel.ts`
  - [ ] حذف guardها و `loadNotificationsModule`
  - [ ] حذف/بایگانی این سند
- [ ] **مرحله ۴ — (اگر push واقعی لازم شد):**
  - [ ] ثبت token به `salamat_backend` (فقط در dev build؛ در Expo Go عمداً گیت بماند)

---

## ۷. خلاصهٔ یک‌خطی برای تیم

> کرش Expo Go از ماژول‌مان نبود؛ **خود پکیج expo-notifications** هنگام import،
> `addPushTokenListener` را در سطح ماژول صدا می‌زد که در Expo Go Android throw
> می‌کند. ما `expo-notifications` را از کل زنجیرهٔ startup جدا کردیم و فقط از
> یک lazy-loader گیت‌شده بار می‌شود: در Expo Go هرگز evaluate نمی‌شود، در dev
> build دقیقاً مثل قبل. تست regression + آنالیز module graph هر دو این را قفل
> کرده‌اند.

---

## ۸. به‌روزرسانی Mood & Symptoms (2026-10-29)

- نوتیفیکیشن لوکالِ `symptom_plan` از category اختصاصی
  `salamat-symptom-reminder` استفاده می‌کند و دو action صریح دارد:
  **«۵ دقیقه دیگر»** و **«رد این نوبت»**.
- **Snooze** فقط یک درخواست لوکال جدید برای پنج دقیقهٔ بعد می‌سازد؛
  `override_time`، وضعیت occurrence و برنامهٔ تکرارشونده را تغییر نمی‌دهد.
- **Dismiss** فقط همان occurrence را با عملیات durable و owner-scoped صف
  آفلاین `SKIP` می‌کند؛ occurrenceهای آینده و خود برنامه دست‌نخورده می‌مانند.
- برای symptom به‌جای nudge تکرارشوندهٔ دارویی، حداکثر **یک** follow-up
  یک‌باره در `primary + 5m` از پیش arm می‌شود. بازکردن فرم، Snooze، Dismiss
  یا کامل‌شدن occurrence آن را لغو می‌کند؛ بعد از firing خودش دوباره ساخته
  نمی‌شود.
- متن نوتیفیکیشن symptom نام هیچ علامتی را روی lock screen نمی‌گذارد.

محدودیت‌های صادقانهٔ پلتفرم:

- در Expo Go کل gate لوکال‌نوتیفیکیشن بسته است؛ actionها در آن محیط قابل
  مشاهده یا تست واقعی نیستند.
- وقتی سیستم‌عامل پردازش JS در پس‌زمینه را اجرا نمی‌کند یا اپ force-stop
  شده است، تحویل response مربوط به action تضمین نمی‌شود؛ پاسخ در صورت تحویل
  از مسیر listener یا `getLastNotificationResponseAsync` در اجرای بعدی
  پردازش می‌شود و fingerprint/کلید قطعی از Snooze یا SKIP تکراری جلوگیری
  می‌کند.
- follow-up پنج‌دقیقه‌ای یک درخواست زمان‌بندی‌شدهٔ واقعی سیستم‌عامل است، نه
  اثبات اینکه کاربر نوتیفیکیشن را «ندیده» است؛ تعامل‌های قابل تشخیص اپ
  (بازکردن، Snooze، Dismiss و complete) آن را لغو می‌کنند.
- رفتار نهایی روی Android/iOS نیازمند Development Build و تست دستگاه واقعی
  است؛ تست‌های Jest فقط قرارداد JS، payload، identifier و صف آفلاین را ثابت
  می‌کنند.
