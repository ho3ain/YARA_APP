# صفحهٔ «حساب کاربری» — گزارش بازطراحی

تاریخ: ۱۴۰۵/۰۸/۰۷ (2026-10-29) · دامنه: `YARA_APP` (اپ موبایل) · بک‌اند: بدون تغییر

---

## ۱. چه چیزی عوض شد و چرا

صفحهٔ پروفایل قبلاً سه چیز را هم‌زمان بود: یک هدر با عنوان «پروفایل» و دکمهٔ همبرگری/
تنظیمات، یک کارت هویت، یک کارت «وضعیت درمان» (تحلیل سلامت)، و دو ردیف پراکنده.
یعنی صفحه‌ای که باید «حساب من» باشد، در عمل دومین داشبورد سلامت هم بود.

بازطراحی، صفحه را به همان چیزی برگرداند که عنوانش می‌گوید:

| قبل | بعد |
| --- | --- |
| هدر `Header` با تیتر «پروفایل» + برگر/تنظیمات | تیتر وسط‌چین و کوچک «حساب کاربری» روی لایهٔ ابری، بدون دکمهٔ تکراری |
| کارت «وضعیت درمان» داخل پروفایل | منتقل شد به صفحهٔ درمان، بالای همان برنامه‌ای که خلاصه می‌کند |
| دو ردیف در دو گروه نامرتب | دو گروه برچسب‌دار: «مدیریت شخصی» (۳ ردیف) و «برنامه» (۱ ردیف) |
| «ذخیره‌شده‌ها» | «مقالات ذخیره‌شده» (همان مقصد `Routes.Content.Saved`) |
| نداشتن ورودی به مراقبان | «مراقبان من» → `Root.CareNetwork` |
| کارت Pro با حاشیهٔ ساده | کارت برندشدهٔ mint/teal + CTA پُر با کنتراست تأییدشده |

## ۲. ساختار نهایی صفحه

```
Screen (contentPadding=0)
├─ CloudBackground            ← لایهٔ ابری، absolute، ۳۶۰dp، فقط تزئینی
├─ View.hero                  ← نوار تیتر
│   └─ [بازگشت?]  «حساب کاربری»  [فاصله‌گذار متقارن]
└─ View.body
    ├─ ErrorBanner | ProfileIdentitySkeleton | ProfileIdentityCard
    ├─ AnimatedView → ProfileGroup «مدیریت شخصی»
    │     ├─ مراقبان من           → Root.CareNetwork / CareNetwork.Home
    │     ├─ مسیرهای درمانی من    → Root.Content / Content.Journeys
    │     └─ مقالات ذخیره‌شده     → Root.Content / Content.Saved
    ├─ AnimatedView → ProfileGroup «برنامه»
    │     └─ تنظیمات              → Account.Settings
    └─ AnimatedView → ProfileProCard (کارت برندشدهٔ Pro)
+ AvatarPickerSheet (همان شیت و همان mutationهای قبلی)
```

- **تیتر** `headingSm` (۱۸/۲۸، semibold) — کوچک و ظریف، نه یک هدر تمام‌عیار.
- دکمهٔ بازگشت فقط وقتی رندر می‌شود که صفحه push شده باشد (`getState().index > 0`، مسیر
  ورود از `Account.Onboarding`). اسلات چپ در حالت عادی خالی می‌ماند تا تیتر **واقعاً**
  وسط صفحه باشد، نه وسط فضای باقی‌مانده.
- فاصلهٔ پایین بدنه `spacing["6xl"] + spacing.lg` است (همان مقداری که هاب امروز و درمان
  استفاده می‌کنند) تا آخرین کارت از زیر نوار پایین مشترک بیرون بیاید.

### `ProfileGroup` (جدید)

یک سطح نرم برای هر گروه (گوشهٔ `radius.lg`، حاشیهٔ موی‌باریک، بدون سایه) و جداکننده‌های
داخلی که خودِ گروه تزریق می‌کند: سه ردیف، دو خط. گروه‌بندی با سطح + کپشن منتقل می‌شود، پس
هیچ ردیفی کارت مستقل نمی‌شود.

### `ProfileEntryRow` (بازاستفاده، بدون تغییر ساختاری)

`row-reverse` (آیکون سمت راست، chevron سمت چپ)، target کامل ردیف (`Pressable` کل ردیف)،
`accessibilityLabel` ترکیبی از عنوان و زیرعنوان، ارتفاع یکسان برای هر چهار ردیف (همه
زیرعنوان دارند).

## ۳. پس‌زمینهٔ ابری — جزئیات پیاده‌سازی

`src/components/ui/CloudBackground.tsx` (جدید):

- یک `Svg` ثابت، `viewBox="0 0 390 360"`، `preserveAspectRatio="none"`؛ ارتفاع پیش‌فرض
  `CLOUD_BAND_HEIGHT = 360`.
- چهار `RadialGradient` روی چهار `Ellipse` با مرکزهای نامتقارن و هم‌پوشان؛ هر گرادیانت به
  **کاملاً شفاف** می‌رسد، پس هیچ لبهٔ دایره‌ای دیده نمی‌شود (تفاوت با «سه لکهٔ رنگی»).
- دو `LinearGradient` به‌عنوان پرده:
  - **ورود** (`y: 0 → 0.16`): رنگ صفحهٔ کامل → شفاف. یعنی لبهٔ بالایی لایه رنگ خود صفحه است
    و به نوار وضعیت/هدر «می‌چسبد» بدون درز.
  - **محو شدن** (`y: 0.55 → 1`): شفاف → رنگ صفحهٔ کامل. لایه بدون مرز به صفحه حل می‌شود.
- رنگ‌ها همه از توکن‌های معنایی‌اند: `header.secondary.from` (teal)، `header.secondary.foreground`
  (mint)، `health.surface` (wash)، `background.primary` (رنگ صفحه). هیچ hex جدیدی اضافه نشد.
- **دارک‌مود**: همان ترکیب با `strength = 0.45` — روی صفحهٔ teal تیره، wash روشن می‌درخشد
  و باید نجوا کند. این عدد در تست هم بررسی می‌شود (حداکثر alpha در دارک < روشن).
- **هزینه**: هیچ تصویری، هیچ `blur`، هیچ فیلتر، هیچ انیمیشنی؛ یک SVG ثابت که فقط یک‌بار
  رستر می‌شود → صفر کار در هر فریم هنگام اسکرول. `expo-blur`/`expo-linear-gradient` در این
  پروژه نصب نیستند و استفاده نشدند.
- **دسترس‌پذیری**: `accessibilityElementsHidden` + `importantForAccessibility="no-hide-descendants"`
  + `pointerEvents="none"` → صفحه‌خوان آن را اعلام نمی‌کند و لمس را نمی‌دزدد.
- لایه در بالای **محتوای اسکرول** قرار دارد (نه ثابت روی صفحه)، پس با اسکرول پایین می‌رود و
  محو می‌شود — «محو شدن با اسکرول» بدون هیچ شنوندهٔ اسکرول یا `Animated.Value`.

## ۴. انتقال «وضعیت درمان» به صفحهٔ درمان

- `ProfileProgressCard` → **`src/features/treatment/components/TreatmentProgressCard.tsx`**
- `useProfileProgressSummary` → **`src/features/treatment/hooks/useTreatmentProgressSummary.ts`**
- `profileProgressSummary` (سازندهٔ خلاصه از read model) →
  **`src/features/treatment/utils/treatmentProgressSummary.ts`**
- هر سه با `git mv` منتقل شدند (تاریخچه حفظ شد) و تست‌هایشان هم با آن‌ها جابه‌جا شد.
- در `TreatmentHomeScreen` کارت **بالای** بخش‌های آکاردئونی رندر می‌شود؛ دو مقصدش:
  - «مشاهده وضعیت کامل درمان» → `navigationRef.navigate(Root.Progress, { screen: Progress.Home })`
  - «ثبت در امروز» → `navigationRef.navigate(Tabs.Today, { screen: Today.Home })`
- رفتار کارت تغییر نکرده: همان read model، همان کش مشترک (`progressKeys`)، همان حالت‌های
  loading/error/unavailable/empty/ready و همان قاعده که هیچ درصدی در اپ محاسبه نمی‌شود.
- `TreatmentScreen.test.tsx` این hook را به حالت `unavailable` پین می‌کند تا ۲۰ تستش دربارهٔ
  خود آکاردئون‌ها بماند؛ قرارداد کامل کارت در فایل تازه‌تر
  `treatmentProgressSection.test.tsx` تست می‌شود.

## ۵. کارت «یارا پرو»

- سطح: `health.surface` (روشن: mint `#EFF7F5` · تیره: teal `#183D3D`) + حاشیهٔ
  `health.muted` + `radius.xl` هم‌خانوادهٔ بقیهٔ کارت‌ها.
- تیتر محصول: **«یارا پرو»** (`PRO_CARD_TITLE`)، با آیکون `Sparkles` در رنگ `health.strong`.
- CTA پُر، تنها کنترل پُر صفحه: پس‌زمینه `health.primary` (روشن health-500، تیره health-300)
  و متن `health.surface` — چون رمپ دو سرش را با هم برمی‌گرداند: **۵٫۹۷:۱** در روشن و
  **۵٫۸۸:۱** در تیره. (سفید روی brand-500 فقط ۳٫۶۵:۱ بود و برای متن کوچک رد شد.)
- متن دکمه کاملاً از وضعیت واقعی می‌آید:
  - `active` / `pending` / `grace` / `cancelled` → «مدیریت اشتراک»
  - `expired` / `not_configured` → «مشاهده امکانات Pro»
  - هر دو به تنها مسیر موجود، `Routes.Pro.Landing`، می‌روند (در این بیلد مسیر مدیریت/خرید
    وجود ندارد و ساخته نشد).
- `not_configured` مبهم نیست: جملهٔ «در این نسخه از اپ، خرید اشتراک فعال نیست.» می‌ماند،
  هیچ قیمت/طرح/تاریخی ادعا نمی‌شود، و headline به «تجربهٔ کامل‌تر با یارا پرو» رسید.
- نام‌گذاری: `Salamat Pro` → «یارا پرو» در `PRO_CARD_TITLE`، کپی صفحهٔ Pro، و
  `ctaBack` («بازگشت به حساب کاربری»)، تا با wordmark یارا یکی باشد.

## ۶. داده‌ها

- هیچ mock، هیچ endpoint جدید، هیچ فیلد جدید.
- صفحهٔ حساب **هیچ درخواستی اضافه نکرد**؛ برعکس، با حذف کارت درمان یک خواندن کامل
  (persons + aggregate) از این صفحه حذف شد. تست «the page itself › repeats no health
  analysis and asks the progress API for nothing» این را پین می‌کند.
- شمارش مراقبان عمداً نمایش داده نمی‌شود: تنها راهِ عدد واقعی، یک خواندن جدید روی صفحه‌ای
  است که قرار است سبک بماند، و عدد تزئینی ممنوع است. ردیف، محتوای خود را با زیرعنوان
  توضیح می‌دهد و مقصدش همان صفحهٔ واقعی است.

## ۷. ناوبری

| ردیف | مقصد | مکانیزم |
| --- | --- | --- |
| ویرایش/تکمیل پروفایل | `Account.EditPatient` / `Account.CreatePatient` / `Account.EditCaregiver` / `Account.CreateCaregiver` | `useNavigation` (stack حساب) — بدون تغییر |
| جزئیات حساب | `Account.Details` | stack |
| مراقبان من | `Root.CareNetwork` → `CareNetwork.Home` | `navigationRef` |
| مسیرهای درمانی من | `Root.Content` → `Content.Journeys` | `navigationRef` |
| مقالات ذخیره‌شده | `Root.Content` → `Content.Saved` | `navigationRef` |
| تنظیمات | `Account.Settings` | stack |
| کارت Pro | `Pro.Landing` | stack |

- نسخهٔ دوم از نوار پایین ساخته نشد؛ همان `MainTabBar` مشترک است.
- deep-link/back/auth guardها دست نخوردند (مسیرها فقط فراخوانی شدند، نه بازتعریف).

## ۸. تست

فایل‌های تست تغییر‌یافته/جدید:

| فایل | چه چیزی را پین می‌کند |
| --- | --- |
| `screens/profileHubScreen.test.tsx` | ۲۱ تست: هویت، خطای هویت، ساختار صفحه (تیتر/گروه‌ها/مقصدها)، Pro، و «هیچ تحلیل سلامتی و هیچ درخواست progress» |
| `profileHubRtl.test.tsx` | ساختار RTL: آواتار پیشرو، پرشدن نوار از راست، ردیف مقصد (آیکون→متن→chevron)، گروه (۳ ردیف/۲ خط)، chevron چپ در همهٔ درها، کنتراست هر دو تم، `textAlign` صریح |
| `components/cloudBackground.test.tsx` | تزئینی بودن، ارتفاع، محو شدن دو سر، افت شدت در دارک‌مود، نبود انیمیشن |
| `treatment/screens/treatmentProgressSection.test.tsx` | ۱۰ تست منتقل‌شده: gauge، fallback عددی، skeleton، خطا و retry، empty→امروز، 404 بدون درخواست تکراری، خواندن از کش |
| `treatment/components/treatmentProgressCard.rtl.test.tsx` | ساختار RTL کارت منتقل‌شده + کنتراست هر دو تم + `textAlign` |
| `treatment/screens/TreatmentScreen.test.tsx` | ۲۰ تست قبلی (پین کردن hook خلاصه به `unavailable`) |
| `pro/screens/proLandingScreen.test.tsx`، `pro/utils/proCardModel.test.ts` | کپی و CTAهای جدید |

نتایج اجرای واقعی (این تسک، روی همین درخت):

```
npx tsc --noEmit                      → ۰ خطا
npx jest --silent                     → 165/165 suite · 1455/1455 test pass
npm run lint:ui                       → 446 فایل، ۱ تخلف (pre-existing، خارج از این تغییر)
npx eslint --quiet <files touched>    → ۰ خطا (۳ خطای موجود در Create/Edit profile screens، pre-existing)
```

> هیچ تست/دستگاه/screenshot‌ای ادعا نشده که اجرا نشده باشد. اجرا روی Development Build
> دستگاه واقعی همچنان از وظایف باقی‌ماندهٔ کارفرماست.

## ۹. فایل‌ها

**جدید**

- `src/components/ui/CloudBackground.tsx`
- `src/components/ui/cloudBackground.test.tsx`
- `src/features/account/components/ProfileGroup.tsx`
- `src/features/treatment/components/treatmentProgressCard.rtl.test.tsx`
- `src/features/treatment/screens/treatmentProgressSection.test.tsx`

**منتقل‌شده (git mv)**

- `account/components/ProfileProgressCard.tsx` → `treatment/components/TreatmentProgressCard.tsx`
- `account/hooks/useProfileProgressSummary{,.test}.tsx` → `treatment/hooks/useTreatmentProgressSummary{,.test}.tsx`
- `account/utils/profileProgressSummary{,.test}.ts` → `treatment/utils/treatmentProgressSummary{,.test}.ts`

**تغییر‌یافته**

- `src/features/account/screens/ProfileHomeScreen.tsx` (بازنویسی)
- `src/features/account/components/{ProfileIdentityCard,ProfileProCard,index}.tsx|ts`
- `src/features/account/{index.ts,hooks/index.ts}`
- `src/features/account/{profileHubScreen,profileHubRtl,profileAvatar.integration,caregiverAvatar.integration}.test.tsx`
- `src/features/pro/{types.ts,copy.ts,utils/proCardModel.ts,state/proStore.ts,screens/ProLandingScreen.tsx}` + تست‌هایشان
- `src/features/treatment/screens/{TreatmentScreen.tsx,TreatmentScreen.test.tsx}`

## ۱۰. آنچه در این تسک انجام نشد (آگاهانه)

- مسیر «مدیریت اشتراک» ساخته نشد: در این بیلد وجود ندارد و CTA به `Pro.Landing` می‌رود.
- شمارش مراقبان نمایش داده نمی‌شود (بخش ۶).
- Migration/Seed/بک‌اند: هیچ تغییری لازم نبود.
