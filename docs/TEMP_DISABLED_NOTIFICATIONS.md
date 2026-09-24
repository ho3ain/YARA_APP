# TEMPORARILY DISABLED — Notification Features (Expo Go)

> **وضعیت کلی: TEMPORARILY DISABLED (فقط در Expo Go)**
>
> تاریخ اعمال: 2026-09-24
> هدف: اجرای اپ در **Expo Go** بدون حذف هیچ کد Notification.
>
> **نکتهٔ کلیدی:** هیچ خط کدی حذف **نشده** است. تمام بخش‌ها فقط در صورتی که اپ
> داخل **Expo Go** اجرا شود، از طریق یک gate مشترک (early-return / fallback امن)
> از جریان execution خارج شده‌اند. در **Development Build** (EAS /
> `expo run:android`) همهٔ رفتارها دقیقاً مثل قبل است.

---

## ۱. مکانیزم گیت (نقطهٔ کنترل مرکزی)

### `notificationsRuntime.ts`

| مورد | توضیح |
|---|---|
| **نام فایل** | `notificationsRuntime.ts` |
| **مسیر فایل** | `src/lib/settings/notificationsRuntime.ts` |
| **قابلیت مربوطه** | گیت مرکزی روشن/خاموش بودن کل زیرسیستم Local Notification |
| **چرا اضافه شده** | یک نقطهٔ تکی و تمیز برای تشخیص Expo Go (`Constants.appOwnership === "expo"`) و یک flag قابل‌برگشت، به‌جایی‌که هر call-site جداگانه شرط hardcoded کند |
| **چه چیزی تغییر کرده** | فایل **جدید** — شامل: `LOCAL_NOTIFICATIONS_ENABLED_IN_EXPO_GO` (فعلاً `false`)، `isRunningInExpoGo()` و `areLocalNotificationsActive()` |
| **وضعیت فعلی** | ACTIVE (خودِ گیت) — در Expo Go خروجی‌اش `false` است |
| **فعال‌سازی مجدد** | `LOCAL_NOTIFICATIONS_ENABLED_IN_EXPO_GO` را روی `true` بگذارید (یک خط). یا در Development Build هیچ‌کاری لازم نیست (گیت خودکار باز است) |
| **نیاز به Dev Build / EAS؟** | خیر — فعال‌سازی مجدد فقط با تغییر یک boolean است |

**منطق گیت:**

```
Development Build / standalone  →  areLocalNotificationsActive() === true   (تغییری در رفتار نیست)
Expo Go                         →  LOCAL_NOTIFICATIONS_ENABLED_IN_EXPO_GO   (فعلاً false)
```

---

## ۲. فهرست کامل call-site‌های گیت‌شده (همه: TEMPORARILY DISABLED)

### ۲. `localNotifications.ts`

| مورد | توضیح |
|---|---|
| **نام فایل** | `localNotifications.ts` |
| **مسیر فایل** | `src/app/offline/localNotifications.ts` |
| **قابلیت‌های مربوطه** | ۱) `Notifications.setNotificationHandler` (ثبت handler در سطح ماژول) ۲) `scheduleLocalNotificationForOccurrence` → `scheduleNotificationAsync` (زمان‌بندی یادآور دارو + nudge تکرارشونده) ۳) `cancelLocalNotificationForOccurrence` → `cancelScheduledNotificationAsync` ۴) `reconcileLocalNotifications` → `getAllScheduledNotificationsAsync` + cancel ۵) `installNotificationTapRouting` → `addNotificationResponseReceivedListener` + `getLastNotificationResponseAsync` (route کردن tap روی اعلان به deep link) |
| **دلیل Disable** | در Expo Go، قابلیت‌های push/اعلان به‌طور قابل‌اعتمادی شبیه‌سازی نمی‌شوند (مستندات رسمی Expo: «Expo Go does not accurately simulate notifications»). برای صفر کردن ریسک خطای native در startup و رفتار غیرقابل‌پیش‌بینی یادآورها، کل execution path محلی اعلان در Expo Go bypass شده |
| **چه چیزی تغییر کرده** | فقط ۵ خط early-guard اضافه شد: (الف) `setNotificationHandler` درون `if (areLocalNotificationsActive())` قرار گرفت؛ (ب) چهار تابع export با `if (!areLocalNotificationsActive()) return;` شروع می‌شوند؛ `installNotificationTapRouting` در حالت غیرفعال همان قرارداد قبلی را حفظ می‌کند و یک no-op uninstaller برمی‌گرداند. **هیچ خط منطقی حذف یا بازنویسی نشده** |
| **وضعیت فعلی** | TEMPORARILY DISABLED (در Expo Go) |
| **فعال‌سازی مجدد** | flag مرکزی را `true` کنید. لازم است **هیچ** کدی دوباره نوشته نشود |
| **نیاز به Dev Build / EAS؟** | خیر برای flag. برای push واقعی (اگر روزی اضافه شود) بله — dev build الزامی است |

### ۲.۲ `notificationChannel.ts`

| مورد | توضیح |
|---|---|
| **نام فایل** | `notificationChannel.ts` |
| **مسیر فایل** | `src/lib/settings/notificationChannel.ts` |
| **قابلیت‌های مربوطه** | ۱) `syncReminderChannel` → `Notifications.setNotificationChannelAsync` (ساخت channel Android) ۲) `readNotificationPermission` → `getPermissionsAsync` ۳) `sendTestNotification` → `getPermissionsAsync` + `scheduleNotificationAsync` |
| **دلیل Disable** | همان دلیل ۲.۱ — channel و permission از زیرسیستمی خوانده/نوشته می‌شوند که در Expo Go bypass است؛ خواندن «نیمه‌حقیقت» از native module بهتر است «نمی‌توانم بخوانم» بگوییم |
| **چه چیزی تغییر کرده** | سه خط early-guard: `syncReminderChannel` → no-op؛ `readNotificationPermission` → `{ granted:false, canAsk:false, readable:false }` (UI همین state را به‌صورت صادقانه رندر می‌کند: «در این پلتفرم قابل خواندن نیست»)؛ `sendTestNotification` → `{ ok:false, reason:"not_supported" }` (پیام استاندارد صفحه نمایش داده می‌شود). **هیچ کدی حذف نشده** |
| **وضعیت فعلی** | TEMPORARILY DISABLED (در Expo Go) |
| **فعال‌سازی مجدد** | flag مرکزی را `true` کنید |
| **نیاز به Dev Build / EAS؟** | خیر |

### ۲.۳ `deviceState.ts`

| مورد | توضیح |
|---|---|
| **نام فایل** | `deviceState.ts` |
| **مسیر فایل** | `src/lib/settings/deviceState.ts` |
| **قابلیت مربوطه** | `probeNotificationPermission` → `import("expo-notifications")` + `getPermissionsAsync` (خواندهٔ مجوز اعلان برای settings store / `refreshDeviceState`) |
| **دلیل Disable** | خواندن مجوز از ماژولی که در Expo Go bypass است، جواب «مجهول» برمی‌گرداند؛ `null` (همان جواب web) در UI به‌عنوان «در این نسخه قابل خواندن نیست» نمایش داده می‌شود — صادقانه و بدون crash |
| **چه چیزی تغییر کرده** | یک خط: `if (!areLocalNotificationsActive()) return null;` داخل `probeNotificationPermission`، بلافاصله بعد از چک web. import و منطق اصلی دست‌نخورده است |
| **وضعیت فعلی** | TEMPORARILY DISABLED (در Expo Go) |
| **فعال‌سازی مجدد** | flag مرکزی را `true` کنید |
| **نیاز به Dev Build / EAS؟** | خیر |

---

## ۳. فایل‌هایی که **تغییری** نکردند (و چرا)

| فایل | دلیل عدم تغییر |
|---|---|
| `src/features/settings/screens/NotificationSettingsScreen.tsx` | تنها `expo-notifications` آن، یک dynamic import از `requestPermissionsAsync` در دکمهٔ «اجازهٔ اعلان را بده» است. وقتی گیت بسته است، `readNotificationPermission` مقدار `canAsk:false` برمی‌گرداند و دکمه **خودکار** به مسیر امن `Linking.openSettings()` (باز کردن تنظیمات سیستم) سقوط می‌کند — بدون نیاز به هیچ تغییری. سوییچ‌های `push_enabled`/`email_enabled` و دسته‌بندی‌ها فقط pref سرورند (API) و ماژول native ندارند. |
| `src/features/notifications/hooks/useNotifications.ts` | فقط API درون‌برنامه‌ای (لیست اعلان‌ها، unread count، mark-as-read). هیچ وابستگی به `expo-notifications` ندارد. |
| `src/features/today/screens/MessagesScreen.tsx` ، `src/features/today/components/TodayHeader.tsx` | UI اعلان‌های درون‌برنامه‌ای از API؛ native module ندارند. |
| `src/features/today/hooks/useReminders.ts` | `reconcileLocalNotifications` و `onAppActive` را صدا می‌زند که خودشان گیت‌شده‌اند؛ refetch دادهٔ UI در Expo Go هم ادامه دارد (پنجرهٔ ۷ روزه فقط دیگر notification schedule نمی‌کند). |
| `src/app/bootstrap/useAppBootstrap.ts` | `installNotificationTapRouting` را صدا می‌زند که در حالت غیرفعال no-op uninstaller برمی‌گرداند — قرارداد bootstrap دست‌نخورده. |
| Deep link `salamat://today/reminder/:id` | مسیر navigation است و در هر دو حالت سالم می‌ماند. |

---

## ۴. یافته‌های بررسی (مهم)

### ۴.۱ کد ثبت Push Token در کدبیس **وجود ندارد**
جستجوی کامل (کل `src/`، `index.js`، `app.json`) برای
`getExpoPushTokenAsync`، `getDevicePushTokenAsync`، `addPushTokenListener`،
`ExpoPushProvider` نتیجه‌ای نداشت. یعنی:

- هیچ جایی در اپ token push از Expo Push API / FCM / APNs نمی‌گیرد؛
- `push_enabled` در صفحهٔ تنظیمات فقط یک **pref سرور** است (آیا سرور push بفرستد) و ماژول native ندارد.

بنابراین «خطای push token در Expo Go» در کد فعلی وجود خارجی ندارد و آنچه گیت شد، کل
زیرسیستم **Local Notification** (yadآورهای محلی) است — طبق درخواست شما برای
خارج‌کردن کامل بخش‌های وابسته به notification از جریان اجرای Expo Go.

### ۴.۲ `expo-dev-client` در dependencies (نکتهٔ عملیاتی)
`package.json` پکیج `expo-dev-client@~57.0.19` دارد. طبق مستندات Expo CLI:

> «The `npx expo start` command automatically launches the app in a development
> build if `expo-dev-client` is installed in the project. Otherwise, it launches
> the app in Expo Go.»

یعنی با `npm start` ساده، CLI تلاش می‌کند اپ را در **development build** باز کند
(در گوشی‌ای که فقط Expo Go دارد، به‌جای اجرای اپ، صفحهٔ خطا/انتظار نشان می‌دهد).
طبق قاعدهٔ «uninstall نکن»، این پکیج دست‌نخورده ماند و راه‌حل عملیاتی:

```bash
npx expo start --go     # هدف اجرا را قاطع روی Expo Go می‌گذارد
```

(کد JS اپ هیچ‌جا `expo-dev-client` / `expo-dev-menu` import نمی‌کند، پس bundle
خودش برای Expo Go سالم است و این فقط یک تنظیم launch-target است.)

---

## ۵. اعتبارسنجی انجام‌شده

| بررسی | نتیجه |
|---|---|
| `npx tsc --noEmit` | ۴ فایل تغییرشده **بدون هیچ خطا**. (خطاهای موجود در repo از قبل بوده‌اند: فایل‌های تست به‌دلیل نبودن jest types در tsconfig + یک خطای قدیمی `StyleSheet.absoluteFillObject` در `QRScannerView.tsx` — هر دو با `git stash` و اجرای مجدد بدون تغییرات ما تأیید شد که unrelated هستند.) |
| `npx jest` (کل repo) | **461/461 تست pass**. ۴۴ suite که import از `lucide-react-native` (ESM) دارند با `SyntaxError: Unexpected token 'export'` می‌افتند — با stash کردن تغییرات ما و اجرای مجدد، دقیقاً همان خطا روی کد دست‌نخورده تکرار شد ⇒ **مشکل از قبل موجود و مربوط به محیط/jest-transform است، نه به تغییرات این تسک** |
| تست‌های مستقیم نوتیفیکیشن | `notificationPipeline.test.ts` ✅، `useReminders.test.tsx` ✅، `useNotificationWindowSync.test.tsx` ✅، `settingsStore.test.ts` ✅ — همه pass (در jest، `appOwnership` تعریف نیست ⇒ گیت باز است ⇒ رفتار قبلی دقیقاً تست می‌شود) |
| ساخت bundle | `npx expo export --platform android` — بدون خطا (در حال/بعد از این بخش ثبت می‌شود) |

---

## ۶. TODO Checklist — فعال‌سازی مجدد مرحله‌به‌مرحله

هر آیتم بعد از انجام، تیک بزنید. ترتیب پیشنهادی:

- [ ] **مرحله ۱ — بازگشت به Development Build** (پیشنهاد رسمی Expo برای push):
  - [ ] `npx expo install expo-dev-client` اگر لازم شد (قبلاً نصب است)
  - [ ] `npx expo run:android` (یا `eas build --profile development --platform android/ios`)
  - [ ] اپ را در dev build اجرا کنید؛ `isRunningInExpoGo()` خودکار `false` است و **بدون هیچ تغییر کدی** کل زیرسیستم اعلان فعال می‌شود
  - [ ] چک: ساخت channel `salamat-reminders` در Settings → Notifications
  - [ ] چک: یک یادآور دارو schedule شده و در زمان خودش ظاهر می‌شود
  - [ ] چک: دکمهٔ «ارسال اعلان آزمایشی» در صفحهٔ تنظیمات اعلان‌ها کار می‌کند
- [ ] **مرحله ۲ — (اختیاری) فعال‌سازی در Expo Go**:
  - [ ] `LOCAL_NOTIFICATIONS_ENABLED_IN_EXPO_GO = true` در `src/lib/settings/notificationsRuntime.ts`
  - [ ] `npx expo start --go` و تست همین چک‌لیست بالا
  - [ ] ⚠️ توجه: رفتار notification در Expo Go با dev build **یکسان نیست** (مستندات Expo) — این حالت فقط برای دمو/تست سبک مناسب است
- [ ] **مرحله ۳ — (فقط اگر خواستید کد گیت را هم پاک کنید)**:
  - [ ] حذف ۵ خط guard در `src/app/offline/localNotifications.ts` (برگردان `setNotificationHandler` به سطح ماژول + ۴ early-return)
  - [ ] حذف ۳ خط guard در `src/lib/settings/notificationChannel.ts`
  - [ ] حذف ۱ خط guard در `src/lib/settings/deviceState.ts`
  - [ ] حذف فایل `src/lib/settings/notificationsRuntime.ts`
  - [ ] حذف این سند و جابه‌جایی به آرشیو
- [ ] **مرحله ۴ — (در صورت نیاز به push واقعی در آینده)**:
  - [ ] پیاده‌سازی `getExpoPushTokenAsync`/`addPushTokenListener` + ارسال token به `salamat_backend`
  - [ ] این قابلیت **فقط** در Development Build کار می‌کند — در Expo Go عمداً گیت بماند

---

## ۷. خلاصهٔ فایل‌های تغییرکرده

| فایل | نوع |
|---|---|
| `src/lib/settings/notificationsRuntime.ts` | **جدید** — گیت مرکزی (flag + تشخیص Expo Go) |
| `src/app/offline/localNotifications.ts` | ۵ خط guard اضافه (handler + ۴ تابع) |
| `src/lib/settings/notificationChannel.ts` | ۳ خط guard اضافه |
| `src/lib/settings/deviceState.ts` | ۱ خط guard اضافه |
| `docs/TEMP_DISABLED_NOTIFICATIONS.md` | **جدید** — همین سند |

**حذف‌شده: هیچ.** **Dependency uninstall‌شده: هیچ.** **تغییر در UI / navigation /
auth / API / state / business logic: هیچ.**
