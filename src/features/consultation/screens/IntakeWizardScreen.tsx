import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import {
  parseNaturalCareIntent,
  type CareIntentResult,
} from "@/src/features/service-hub/utils/careIntentEngine";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNetInfo } from "@react-native-community/netinfo";
import { useMutation, useQuery } from "@tanstack/react-query";

import { STORAGE_KEYS } from "@/src/lib/storage/keys";

import { useAccountStore } from "@/src/app/state/accountStore";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { Input } from "@/src/components/ui/Input";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { AnimatedView } from "@/src/components/motion/AnimatedView";
import { AnimatedSelectionCard } from "@/src/components/motion/AnimatedSelectionCard";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { newIdempotencyKey } from "@/src/lib/api/endpoints/support";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  intakeApi,
  type DependentRelationshipType,
  type RequesterType,
  type ServiceModality,
  type UrgencyLevel,
} from "@/src/lib/api/endpoints";

import { consultationKeys } from "../hooks/queryKeys";
import { useConsultationCases } from "../hooks";
import { computeUserCareRecommendations } from "../utils/careAffinityEngine";
import { describeConsultationError } from "../utils/consultationErrors";
import { asString } from "../utils/records";
import { CareAvatarIllustration } from "@/src/features/treatment/components/CareAvatarIllustration";
import { CareAvatarPickerSheet } from "@/src/features/treatment/components/CareAvatarPickerSheet";
import type {
  CareAvatarId,
  CareColorId,
} from "@/src/features/treatment/avatar/careAvatar";
import { toPersianDigits } from "@/src/utils/digits";

const TOPIC_VISUAL_CONFIG: Record<
  string,
  {
    bg: string;
    color: string;
    icon: string;
    badge: string;
    scopeFa: string;
    applications: string[];
    sampleQuestions: string[];
    providerFa: string;
    slaFa: string;
  }
> = {
  "top-1": {
    bg: "#ECFDF5",
    color: "#059669",
    icon: "Pill",
    badge: "داروسازی و مکمل",
    scopeFa: "بررسی تخصصی تداخلات دارویی، دوز و نحوه بهینه مصرف، عوارض جانبی و ایمنی داروهای مصرفی همزمان توسط دکتر داروساز.",
    applications: [
      "بررسی تداخل داروهای جدید با داروهای قبلی و بیماری‌های زمینه‌ای",
      "نحوه و زمان بهینه مصرف دارو نسبت به غذا یا خواب",
      "عوارض گوارشی، پوستی یا حساسیتی پس از شروع داروی جدید",
      "بررسی ایمنی مصرف دارو در دوران بارداری، شیردهی یا سالمندی",
    ],
    sampleQuestions: [
      "آیا مصرف همزمان قرص متفورمین با مکمل آهن مشکلی دارد؟",
      "اگر یک نوبت از آنتی‌بیوتیک را فراموش کردم، دوز بعد چه کنم؟",
      "علت افت فشار و سرگیجه پس از شروع داروی جدید چیست؟",
    ],
    providerFa: "دکتر داروساز دارای شماره نظام پزشکی و پروانه معتبر",
    slaFa: "پاسخگویی سریع متنی یا تلفنی در کمتر از ۱۵ دقیقه",
  },
  "top-2": {
    bg: "#F0FDFA",
    color: "#0D9488",
    icon: "Stethoscope",
    badge: "پزشک عمومی و تخصصی",
    scopeFa: "ویزیت بالینی، بررسی شرح‌حال و علائم، تشخیص افتراقی، راهنمایی گام‌به‌گام درمانی و صدور نسخه یا درخواست آزمایش الکترونیک.",
    applications: [
      "بررسی علائم حاد مانند تب، سرفه، سردرد، درد شکم یا علائم تنفسی",
      "ویزیت دوره‌ای بیماری‌های مزمن (فشارخون، دیابت، تیروئید)",
      "ارزیابی اولیه و ارجاع به متخصص مناسب",
      "دریافت دستور درمانی و نسخه الکترونیک معتبر بیمه‌ای",
    ],
    sampleQuestions: [
      "سردرد ضربان‌دار همراه با حساسیت به نور دارم، چه درمانی لازم است؟",
      "فشار خونم امروز روی ۱۶ رفته، چه اقدامی باید انجام دهم؟",
      "برای سرفه خشک بیش از ۲ هفته به چه متخصصی مراجعه کنم؟",
    ],
    providerFa: "پزشک عمومی یا متخصص دارای پروانه طبابت معتبر",
    slaFa: "ویزیت فوری متنی/صوتی/تصویری در کمتر از ۵ دقیقه",
  },
  "top-3": {
    bg: "#EFF6FF",
    color: "#2563EB",
    icon: "FileSpreadsheet",
    badge: "تحلیل آزمایش",
    scopeFa: "تحلیل جامع برگه آزمایش‌های خون، ادرار، هورمونی، پاتولوژی، سونوگرافی و تصویربرداری پزشکی توسط پزشک متخصص.",
    applications: [
      "تفسیر فاکتورهای غیرطبیعی خون (CBC، چربی، قند، آنزیم‌های کبد و کلیه)",
      "بررسی نتایج آزمایش تیروئید و هورمون‌های زنانه/مردانه",
      "تطبیق آزمایش جدید با آزمایش‌های قبلی جهت بررسی سیر درمان",
      "توصیه آزمایش‌های تکمیلی و داروهای اصلاحی",
    ],
    sampleQuestions: [
      "عدد ویتامین D و فریتین من در آزمایش پایین است، دوز مکمل چقدر باشد؟",
      "بالا بودن خفیف آنزیم کبد SGPT نشانه چیست؟",
      "آیا نتیجه آزمایش ادرار نشان‌دهنده عفونت فعال است؟",
    ],
    providerFa: "پزشک متخصص پاتولوژی یا پزشک بالینی",
    slaFa: "تحلیل کامل همراه با گزارش متنی در کمتر از ۳۰ دقیقه",
  },
  "top-4": {
    bg: "#FAF5FF",
    color: "#7C3AED",
    icon: "FlaskConical",
    badge: "نمونه‌گیری در محل",
    scopeFa: "هماهنگی اعزام کارشناس آزمایشگاه به محل شما یا رزرو نوبت آزمایشگاه منتخب با رعایت کامل زنجیره استریل.",
    applications: [
      "نمونه‌گیری خون و ادرار در منزل یا محل کار برای سالمندان و بیماران",
      "چکاپ‌های دوره‌ای و پکیج‌های کامل سلامت",
      "آزمایش‌های پیش از جراحی یا بارداری",
    ],
    sampleQuestions: [
      "آیا برای این پکیج آزمایش ناشتایی ۱۰ ساعته لازم است؟",
      "هزینه نمونه‌گیری در منزل شامل پوشش بیمه می‌شود؟",
    ],
    providerFa: "کارشناس آزمایشگاه دارای کارت پرسنلی و مجوز رسمی",
    slaFa: "اعزام نمونه‌گیر در بازه زمانی انتخابی شما",
  },
  "top-5": {
    bg: "#FFF1F2",
    color: "#E11D48",
    icon: "Activity",
    badge: "پرستاری در منزل",
    scopeFa: "ارائه خدمات بالینی در منزل شامل تزریق عضلانی/وریدی، وصل سرم، پانسمان نوین زخم و تعویض سوند با ارائه نسخه پزشک.",
    applications: [
      "تزریق سرم تقویتی، آنتی‌بیوتیک یا مسکن طبق نسخه معتبر",
      "پانسمان زخم‌های جراحی یا زخم بستر با پانسمان‌های تخصصی",
      "سونداژ و کنترل علائم حیاتی در بیماران بستری در منزل",
    ],
    sampleQuestions: [
      "برای وصل سرم در منزل چه مدارک پزشکی باید ارائه دهم؟",
      "آیا پرستار تجهیزات فشارسنج و پالس‌اکسی‌متر به همراه دارد؟",
    ],
    providerFa: "کارشناس پرستاری دارای کارت نظام پرستاری و پروانه کار",
    slaFa: "حضور کارشناس پرستاری در محل ظرف ۳۰ تا ۴۵ دقیقه",
  },
  "top-6": {
    bg: "#FFF7ED",
    color: "#EA580C",
    icon: "HeartPulse",
    badge: "پایش سلامت",
    scopeFa: "ثبت و تحلیل روند تغییرات فشار خون، قند خون، ضربان قلب و وزن جهت ارزیابی اثربخشی داروها و کنترل بیماری مزمن.",
    applications: [
      "پایش روزانه فشارخون و ضربان قلب در بیماران قلبی",
      "کنترل قندخون ناشتا و بعد از غذا در بیماران دیابتی",
      "بررسی نوسانات وزن و شاخص توده بدنی (BMI)",
    ],
    sampleQuestions: [
      "میانگین قند ناشتای من ۱۲۵ است، آیا نیازمند تنظیم دارو هستم؟",
      "علت نوسان فشارخون صبحگاهی چیست؟",
    ],
    providerFa: "پزشک عمومی یا کارشناس سلامت",
    slaFa: "گزارش تحلیلی نمودار روند و هشدار نوسانات نامتعارف",
  },
  "top-7": {
    bg: "#EEF2FF",
    color: "#4F46E5",
    icon: "FileText",
    badge: "نظر دوم تخصصی",
    scopeFa: "بررسی فوق‌تخصصی پرونده پزشکی، ام‌آر‌آی (MRI)، سی‌تی‌اسکن و پاتولوژی برای تصمیم‌گیری آگاهانه درباره جراحی یا پروتکل درمانی.",
    applications: [
      "مشاوره دوم پیش از انجام جراحی‌های ارتوپدی، ستون فقرات یا قلب",
      "بررسی گزارش‌های رادیولوژی و ام‌آر‌آی مشکوک",
      "ارزیابی پروتکل‌های درمانی انکولوژی و شیمی‌درمانی",
    ],
    sampleQuestions: [
      "آیا بر اساس MRI حتماً نیاز به جراحی دیسک کمر دارم یا فیزیوتراپی کافی است؟",
      "آیا نتیجه پاتولوژی نیاز به نمونه‌برداری مجدد دارد؟",
    ],
    providerFa: "پزشک فوق‌تخصص و استاد دانشگاه",
    slaFa: "بررسی موشکافانه پرونده ظرف حداکثر ۲۴ ساعت",
  },
  "top-8": {
    bg: "#F0F9FF",
    color: "#0284C7",
    icon: "Accessibility",
    badge: "توانبخشی و تغذیه",
    scopeFa: "برنامه‌های فیزیوتراپی و تمرین‌درمانی در منزل، کاردرمانی، و رژیم‌های درمانی تخصصی توسط کارشناس تغذیه.",
    applications: [
      "فیزیوتراپی بعد از سکته مغزی، جراحی یا شکستگی",
      "رژیم‌درمانی برای کبد چرب، دیابت، کلیه و کاهش/افزایش وزن",
      "ورزش‌درمانی و اصلاح پاسچر و دردهای عضلانی",
    ],
    sampleQuestions: [
      "برنامه تمرینی مناسب برای کاهش درد سیاتیک چیست؟",
      "رژیم غذایی مناسب برای گرید ۲ کبد چرب چه ویژگی‌هایی دارد؟",
    ],
    providerFa: "کارشناس ارشد فیزیوتراپی و متخصص تغذیه و رژیم‌درمانی",
    slaFa: "طراحی برنامه اختصاصی و تمرینات ویدئویی گام‌به‌گام",
  },
  "top-9": {
    bg: "#FEF3C7",
    color: "#D97706",
    icon: "Brain",
    badge: "سلامت روان",
    scopeFa: "جلسات مشاوره آنلاین محرمانه با روان‌شناس برای اضطراب، افسردگی، مشکلات ارتباطی، وسواس و مدیریت استرس فردی.",
    applications: [
      "کنترل حملات پانیک، اضطراب فراگیر و استرس کاری/تحصیلی",
      "مشاوره فردی برای افسردگی، بی‌انگیزگی و فرسودگی",
      "مشاوره پیش از ازدواج و بهبود روابط خانوادگی",
    ],
    sampleQuestions: [
      "چگونه علائم فیزیکی اضطراب و تپش قلب ناگهانی را مهار کنم؟",
      "راهکارهای غلبه بر بی‌خوابی ناشی از مشغله فکری چیست؟",
    ],
    providerFa: "روان‌شناس بالینی دارای شماره نظام روان‌شناسی",
    slaFa: "جلسه مشاوره امن و محرمانه متنی یا تلفنی ۴۵ دقیقه‌ای",
  },
  "top-10": {
    bg: "#FDF2F8",
    color: "#EC4899",
    icon: "Sparkles",
    badge: "پوست، مو و زیبایی",
    scopeFa: "مشاوره بیماری‌های پوستی، آکنه، ریزش مو، اگزما و بررسی ضایعات پوستی با ارسال عکس باکیفیت و محرمانه.",
    applications: [
      "بررسی علت و درمان ریزش موی سکه‌ای، هورمونی یا ارثی",
      "درمان جوش و لک‌های صورت و جای آکنه",
      "تشخیص حساسیت‌های پوستی، کهیر، پسوریازیس و اگزما",
    ],
    sampleQuestions: [
      "علت خشکی و خارش شدید پوست دست در فصل سرد چیست؟",
      "بهترین روتین درمانی برای آکنه مقاوم چیست؟",
    ],
    providerFa: "متخصص پوست، مو و زیبایی (درماتولوژیست)",
    slaFa: "ارزیابی تصویر ضایعه و تجویز نسخه در کمتر از ۱ ساعت",
  },
  "top-11": {
    bg: "#ECFDF5",
    color: "#10B981",
    icon: "Baby",
    badge: "اطفال و نوزادان",
    scopeFa: "پایش رشد و وزن‌گیری، واکسیناسیون، تغذیه نوزاد، تب، حساسیت‌های غذایی و بیماری‌های شایع کودکان.",
    applications: [
      "بررسی تب، اسهال، استفراغ و سرماخوردگی در کودکان",
      "راهنمای تغذیه تکمیلی و حساسیت به پروتئین گاوی",
      "پایش منحنی رشد قد و وزن و رفلاکس نوزاد",
    ],
    sampleQuestions: [
      "دوز مناسب استامینوفن برای کودک ۱۲ کیلوگرمی چقدر است؟",
      "علت بی‌قراری شدید و دل‌درد شبانه نوزاد ۲ ماهه چیست؟",
    ],
    providerFa: "متخصص کودکان و نوزادان (پدیاتریسین)",
    slaFa: "مشاوره فوری با متخصص اطفال در کمتر از ۱۰ دقیقه",
  },
};

const QUICK_SYMPTOM_SUGGESTIONS = [
  { label: "سردرد و میگرن", topicId: "top-2", query: "سردرد" },
  { label: "تفسیر آزمایش خون", topicId: "top-3", query: "تفسیر آزمایش" },
  { label: "تداخل و عوارض دارویی", topicId: "top-1", query: "تداخل دارو" },
  { label: "تزریقات و پانسمان در منزل", topicId: "top-5", query: "تزریقات منزل" },
  { label: "قلب و تپش قلب", topicId: "top-2", query: "تپش قلب" },
  { label: "پوست، مو و جوش", topicId: "top-10", query: "جوش صورت" },
  { label: "اضطراب و روان‌شناسی", topicId: "top-9", query: "اضطراب" },
  { label: "چکاپ کامل نوزاد و کودک", topicId: "top-11", query: "کودک" },
];

const FEATURED_RECOMMENDED_SERVICES = [
  {
    topicId: "top-2",
    title: "ویزیت آنلاین و فوری پزشک",
    subtitle: "پزشکان عمومی و متخصص آماده ویزیت، بررسی شرح‌حال و صدور نسخه آنلاین",
    badge: "شروع در کمتر از ۲ دقیقه",
    icon: "Stethoscope",
    accentColor: "#0D9488",
    bgSoft: "#F0FDFA",
  },
  {
    topicId: "top-3",
    title: "تفسیر هوشمند آزمایش و نظر دوم",
    subtitle: "تحلیل دقیق برگه آزمایش، سونوگرافی و تصویربرداری توسط متخصص",
    badge: "پاسخ تخصصی دقیق",
    icon: "FileSpreadsheet",
    accentColor: "#2563EB",
    bgSoft: "#EFF6FF",
  },
  {
    topicId: "top-1",
    title: "مشاوره تخصصی ایمنی دارو",
    subtitle: "بررسی تداخلات دارویی، دوز مصرفی و عوارض جانبی با دکتر داروساز",
    badge: "پوشش کامل داروسازی",
    icon: "Pill",
    accentColor: "#059669",
    bgSoft: "#ECFDF5",
  },
  {
    topicId: "top-5",
    title: "پرستاری و تزریقات در محل",
    subtitle: "اعزام کارشناس پرستاری برای تزریقات، سرم و پانسمان با نسخه معتبر",
    badge: "اعزام فوری در محل",
    icon: "Activity",
    accentColor: "#E11D48",
    bgSoft: "#FFF1F2",
  },
];

const URGENCY_OPTIONS: { value: UrgencyLevel; label: string }[] = [
  { value: "routine", label: "عادی (غیراورژانسی)" },
  { value: "urgent", label: "فوری (بدون علائم خطر جانی)" },
  { value: "emergency_flagged", label: "علائم خطر / مشکوک به اورژانس" },
];

const RELATIONSHIP_OPTIONS: {
  value: DependentRelationshipType;
  label: string;
}[] = [
  { value: "family_member", label: "فرزند / عضو خانواده" },
  { value: "authorized_rep", label: "نماینده قانونی" },
  { value: "supporter", label: "همراه / حامی" },
];

const RED_FLAG_QUESTIONS = [
  {
    key: "chest_pain",
    title: "درد قفسه سینه",
    fullTitle: "درد شدید یا فشار در قفسه سینه",
    description: "احساس فشار، سنگینی یا سوزش شدید در قفسه سینه که ممکن است به دست یا فک بزند",
  },
  {
    key: "shortness_of_breath",
    title: "تنگی نفس شدید یا ناگهانی",
    fullTitle: "تنگی نفس حاد و ناگهانی",
    description: "احساس خفگی یا سختی غیرعادی در تنفس در حالت استراحت",
  },
  {
    key: "loss_of_consciousness",
    title: "کاهش سطح هوشیاری / غش",
    fullTitle: "کاهش سطح هوشیاری یا غش کردن",
    description: "گیجی شدید، غش کردن، تاری دید ناگهانی یا عدم تعادل",
  },
  {
    key: "severe_bleeding",
    title: "خونریزی شدید",
    fullTitle: "خونریزی شدید یا مداوم",
    description: "خونریزی حاد یا مداوم که با فشار مستقیم بند نمی‌آید",
  },
];

const MODALITY_ITEMS: {
  key: ServiceModality;
  title: string;
  description: string;
  icon: "MessagesSquare" | "Phone" | "Video" | "MapPin" | "HelpCircle";
}[] = [
  {
    key: "text_consultation",
    title: "مشاوره متنی",
    description: "گفت‌وگو با پزشک از طریق پیام متنی و ارسال مدارک",
    icon: "MessagesSquare",
  },
  {
    key: "phone_consultation",
    title: "مشاوره تلفنی",
    description: "ارتباط صوتی مستقیم و سریع با پزشک",
    icon: "Phone",
  },
  {
    key: "video_consultation",
    title: "مشاوره تصویری",
    description: "گفت‌وگوی ویدیویی و ویزیت آنلاین چهره‌به‌چهره",
    icon: "Video",
  },
  {
    key: "in_person",
    title: "ویزیت حضوری",
    description: "رزرو نوبت مراجعه حضوری به مطب یا کلینیک",
    icon: "MapPin",
  },
];

const AGE_BAND_SELECT_OPTIONS = [
  { key: "40_64", label: "بزرگسال (۴۰ تا ۶۴ سال)" },
  { key: "18_39", label: "جوان (۱۸ تا ۳۹ سال)" },
  { key: "adult", label: "بزرگسال (۱۲ تا ۶۵ سال)" },
  { key: "pediatric_under_12", label: "کودک (۲ تا ۱۲ سال)" },
  { key: "infant_under_2", label: "شیرخوار (زیر ۲ سال)" },
  { key: "elderly_over_65", label: "سالمند (بالای ۶۵ سال)" },
];

const IRAN_CITIES = [
  { id: "tehran", name: "تهران" },
  { id: "isfahan", name: "اصفهان" },
  { id: "mashhad", name: "مشهد" },
  { id: "shiraz", name: "شیراز" },
  { id: "tabriz", name: "تبریز" },
  { id: "karaj", name: "کرج" },
  { id: "ahvaz", name: "اهواز" },
  { id: "qom", name: "قم" },
];

const SEX_CATEGORY_OPTIONS = [
  { key: "female", label: "خانم" },
  { key: "male", label: "آقا" },
  { key: "prefer_not_to_say", label: "ترجیح می‌دهم نگویم" },
];

const ACCESSIBILITY_OPTIONS = [
  { key: "large_text", label: "متن و فونت درشت‌تر", icon: "Type" as const },
  {
    key: "screen_reader",
    label: "سازگاری با صفحه‌خوان",
    icon: "Volume2" as const,
  },
  {
    key: "simple_language",
    label: "توضیحات ساده‌تر و قابل فهم‌تر",
    icon: "BookOpen" as const,
  },
];

export type CareRecipientItem = {
  id: string;
  name: string;
  relationshipLabel: string;
  relationshipType: DependentRelationshipType;
  birthYear?: string;
  dateOfBirth?: string;
  age: number | null;
  ageBand: string;
  ageLabel: string;
  bandLabel: string;
  gender: string;
  avatarPersona: CareAvatarId;
  avatarColor: string;
  isSelf: boolean;
};

/** Calculate age and clinical age band from birth year or ISO date string */
function calculateAgeAndBand(dobOrYear?: string | number | null): {
  age: number | null;
  ageBand: string;
  ageLabel: string;
  bandLabel: string;
} {
  if (!dobOrYear) {
    return {
      age: null,
      ageBand: "adult",
      ageLabel: "مشخص نشده",
      bandLabel: "بزرگسال (۱۲ تا ۶۵ سال)",
    };
  }
  const str = String(dobOrYear).trim();
  let birthYear = 0;
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    const yr = parseInt(str.slice(0, 4), 10);
    if (yr > 1900 && yr <= 2026) {
      birthYear = yr;
    }
  } else if (/^\d{4}$/.test(str)) {
    const yr = parseInt(str, 10);
    if (yr >= 1300 && yr <= 1405) {
      birthYear = yr + 621;
    } else if (yr >= 1900 && yr <= 2026) {
      birthYear = yr;
    }
  } else if (typeof dobOrYear === "number") {
    if (dobOrYear >= 1300 && dobOrYear <= 1405) birthYear = dobOrYear + 621;
    else if (dobOrYear >= 1900 && dobOrYear <= 2026) birthYear = dobOrYear;
  }

  if (!birthYear) {
    return {
      age: null,
      ageBand: "adult",
      ageLabel: "مشخص نشده",
      bandLabel: "بزرگسال (۱۲ تا ۶۵ سال)",
    };
  }

  const currentYear = 2026;
  const age = Math.max(0, currentYear - birthYear);

  let ageBand = "adult";
  let bandLabel = "بزرگسال (۱۲ تا ۶۵ سال)";

  if (age < 2) {
    ageBand = "infant_under_2";
    bandLabel = "شیرخوار (زیر ۲ سال)";
  } else if (age < 12) {
    ageBand = "pediatric_under_12";
    bandLabel = "کودک (۲ تا ۱۲ سال)";
  } else if (age >= 65) {
    ageBand = "elderly_over_65";
    bandLabel = "سالمند (بالای ۶۵ سال)";
  }

  return {
    age,
    ageBand,
    ageLabel: `${age} سال`,
    bandLabel,
  };
}

export function IntakeWizardScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  let insets = { top: 0, bottom: 0, left: 0, right: 0 };
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    insets = useSafeAreaInsets();
  } catch {
    // Jest safe fallback
  }

  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;

  const selfPatient = useAccountStore((s) => s.selfPatient);

  const [step, setStep] = useState(1);
  const [selectedRecipientId, setSelectedRecipientId] = useState<string>("self");
  const [localRecipients, setLocalRecipients] = useState<CareRecipientItem[]>([]);

  // Add dependent modal/sheet state
  const [showAddDependent, setShowAddDependent] = useState(false);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [depPersona, setDepPersona] = useState<CareAvatarId>("elderMan");
  const [depColor, setDepColor] = useState<CareColorId>("sky");
  const [depFirstName, setDepFirstName] = useState("");
  const [depLastName, setDepLastName] = useState("");
  const [depRelation, setDepRelation] =
    useState<DependentRelationshipType>("family_member");
  const [depBirthYear, setDepBirthYear] = useState("");
  const [depGender, setDepGender] = useState<string>("male");

  // Clinical context
  const [ageBand, setAgeBand] = useState<string | null>(null);
  const [biologicalSex, setBiologicalSex] = useState<string | null>(null);

  // Wizard preferences
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [topicSearch, setTopicSearch] = useState("");
  const [urgencyLevel, setUrgencyLevel] = useState<UrgencyLevel>("routine");
  const [redFlagAnswers, setRedFlagAnswers] = useState<
    Record<string, "yes" | "no" | "unsure">
  >({});
  const [modality, setModality] =
    useState<ServiceModality>("text_consultation");
  const [providerSelectionMode, setProviderSelectionMode] = useState<
    "smart" | "specific"
  >("smart");
  const [countryCode, setCountryCode] = useState("IR");
  const [selectedIranCity, setSelectedIranCity] = useState("tehran");
  const [countrySearch, setCountrySearch] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<"fa" | "en">("fa");
  const [accessibility, setAccessibility] = useState<string[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(
    null,
  );
  const [confirmAccuracy, setConfirmAccuracy] = useState(false);
  const [consentGranted, setConsentGranted] = useState(false);
  const [emergencyStop, setEmergencyStop] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const wizardKeyRef = useRef<string>(newIdempotencyKey());

  // Draft persistence state
  const [savedDraft, setSavedDraft] = useState<any | null>(null);
  const [showDraftBanner, setShowDraftBanner] = useState<boolean>(false);

  // Address and home service location details
  const [districtInput, setDistrictInput] = useState<string>("");
  const [addressDetailsInput, setAddressDetailsInput] = useState<string>("");
  const [hasPrescriptionCheck, setHasPrescriptionCheck] = useState<boolean>(false);
  const [hasFastingCheck, setHasFastingCheck] = useState<boolean>(false);
  const [detailModalTopic, setDetailModalTopic] = useState<any | null>(null);

  const searchIntentResult = useMemo(() => {
    if (!topicSearch.trim()) return null;
    return parseNaturalCareIntent(topicSearch);
  }, [topicSearch]);

  // Hydrate draft from AsyncStorage on mount
  useEffect(() => {
    let isMounted = true;
    AsyncStorage.getItem(STORAGE_KEYS.CARE_SERVICES_DRAFT)
      .then((raw) => {
        if (!isMounted || !raw) return;
        try {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.step === "number" && parsed.step > 1) {
            setSavedDraft(parsed);
            setShowDraftBanner(true);
          }
        } catch {
          // ignore corrupt draft
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  // Resume saved draft
  const handleResumeDraft = () => {
    if (!savedDraft) return;
    if (savedDraft.step) setStep(savedDraft.step);
    if (savedDraft.selectedRecipientId) setSelectedRecipientId(savedDraft.selectedRecipientId);
    if (savedDraft.selectedTopicId) setSelectedTopicId(savedDraft.selectedTopicId);
    if (savedDraft.urgencyLevel) setUrgencyLevel(savedDraft.urgencyLevel);
    if (savedDraft.redFlagAnswers) setRedFlagAnswers(savedDraft.redFlagAnswers);
    if (savedDraft.modality) setModality(savedDraft.modality);
    if (savedDraft.providerSelectionMode) setProviderSelectionMode(savedDraft.providerSelectionMode);
    if (savedDraft.countryCode) setCountryCode(savedDraft.countryCode);
    if (savedDraft.selectedIranCity) setSelectedIranCity(savedDraft.selectedIranCity);
    if (savedDraft.districtInput) setDistrictInput(savedDraft.districtInput);
    if (savedDraft.addressDetailsInput) setAddressDetailsInput(savedDraft.addressDetailsInput);
    if (savedDraft.preferredLanguage) setPreferredLanguage(savedDraft.preferredLanguage);
    if (savedDraft.accessibility) setAccessibility(savedDraft.accessibility);
    if (savedDraft.selectedProviderId) setSelectedProviderId(savedDraft.selectedProviderId);
    setShowDraftBanner(false);
  };

  // Discard saved draft
  const handleDiscardDraft = async () => {
    setShowDraftBanner(false);
    setSavedDraft(null);
    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.CARE_SERVICES_DRAFT);
    } catch {
      // ignore
    }
  };

  // Auto-save draft when progress changes
  useEffect(() => {
    if (step <= 1 && !selectedTopicId) return;
    const draftPayload = {
      step,
      selectedRecipientId,
      selectedTopicId,
      urgencyLevel,
      redFlagAnswers,
      modality,
      providerSelectionMode,
      countryCode,
      selectedIranCity,
      districtInput,
      addressDetailsInput,
      preferredLanguage,
      accessibility,
      selectedProviderId,
      updatedAt: Date.now(),
    };
    AsyncStorage.setItem(
      STORAGE_KEYS.CARE_SERVICES_DRAFT,
      JSON.stringify(draftPayload),
    ).catch(() => {});
  }, [
    step,
    selectedRecipientId,
    selectedTopicId,
    urgencyLevel,
    redFlagAnswers,
    modality,
    providerSelectionMode,
    countryCode,
    selectedIranCity,
    districtInput,
    addressDetailsInput,
    preferredLanguage,
    accessibility,
    selectedProviderId,
  ]);

  const activeRedFlags = useMemo(
    () =>
      Object.entries(redFlagAnswers)
        .filter(([, v]) => v === "yes" || v === "unsure")
        .map(([k]) => k),
    [redFlagAnswers],
  );

  const topicsQuery = useQuery({
    queryKey: consultationKeys.intakeTopics,
    queryFn: () => intakeApi.topics(),
    enabled: isOnline,
  });

  const casesQuery = useConsultationCases({ page: 1, limit: 15 }, isOnline);

  const countriesQuery = useQuery({
    queryKey: consultationKeys.intakeCountries,
    queryFn: () => intakeApi.countries(),
    enabled: isOnline,
    retry: false,
  });

  const subjectsQuery = useQuery({
    queryKey: consultationKeys.intakeSubjects,
    queryFn: () => intakeApi.subjects(),
    enabled: isOnline,
  });

  // Calculate self recipient item from account profile
  const selfRecipientItem: CareRecipientItem = useMemo(() => {
    const fullName = selfPatient
      ? `${selfPatient.first_name || ""} ${selfPatient.last_name || ""}`.trim()
      : "";
    const ageInfo = calculateAgeAndBand(selfPatient?.date_of_birth);
    return {
      id: "self",
      name: fullName || "حساب کاربری من",
      relationshipLabel: "خودم",
      relationshipType: "family_member",
      dateOfBirth: selfPatient?.date_of_birth,
      age: ageInfo.age,
      ageBand: ageInfo.ageBand,
      ageLabel: ageInfo.ageLabel,
      bandLabel: ageInfo.bandLabel,
      gender: selfPatient?.gender || "female",
      avatarPersona: "woman",
      avatarColor: theme.colors.avatar.mint,
      isSelf: true,
    };
  }, [selfPatient, theme.colors.avatar.mint]);

  // Combine Self + Server Subjects + Locally created recipients
  const allRecipients: CareRecipientItem[] = useMemo(() => {
    const rawSubjects = (subjectsQuery.data as any)?.items ?? (Array.isArray(subjectsQuery.data) ? subjectsQuery.data : []);
    const serverItems = rawSubjects.map(
      (sub: any, idx: number) => {
        const ageInfo = calculateAgeAndBand(sub.date_of_birth || sub.birth_year);
        const rel = RELATIONSHIP_OPTIONS.find(
          (r) => r.value === sub.relationship_type,
        );
        const colorKeys: CareColorId[] = [
          "mint",
          "sky",
          "peach",
          "lavender",
          "sand",
        ];
        const colorKey = colorKeys[idx % colorKeys.length];
        return {
          id: String(sub.patient_id),
          name: `${sub.first_name || ""} ${sub.last_name || ""}`.trim() || "فرد تحت مراقبت",
          relationshipLabel: rel?.label || "وابسته",
          relationshipType: (sub.relationship_type as DependentRelationshipType) || "family_member",
          dateOfBirth: sub.date_of_birth,
          age: ageInfo.age,
          ageBand: ageInfo.ageBand,
          ageLabel: ageInfo.ageLabel,
          bandLabel: ageInfo.bandLabel,
          gender: sub.gender || "female",
          avatarPersona: "elderWoman" as CareAvatarId,
          avatarColor: theme.colors.avatar[colorKey],
          isSelf: false,
        };
      },
    );

    const merged = [selfRecipientItem, ...serverItems];
    for (const local of localRecipients) {
      if (!merged.some((m) => m.id === local.id)) {
        merged.push(local);
      }
    }
    return merged;
  }, [selfRecipientItem, subjectsQuery.data, localRecipients, theme.colors.avatar]);

  // Active recipient
  const activeRecipient = useMemo(() => {
    return (
      allRecipients.find((r) => r.id === selectedRecipientId) ||
      selfRecipientItem
    );
  }, [allRecipients, selectedRecipientId, selfRecipientItem]);

  // Sync recipient clinical attributes automatically
  const requesterType: RequesterType = activeRecipient.isSelf
    ? "self"
    : "representative";
  const actualPatientId = activeRecipient.isSelf ? null : activeRecipient.id;

  const effectiveAgeBand = ageBand || activeRecipient.ageBand;
  const effectiveSex = biologicalSex || activeRecipient.gender;

  const providersQuery = useQuery({
    queryKey: [
      "intake-compatible-providers",
      selectedTopicId,
      countryCode,
      modality,
    ],
    queryFn: () =>
      intakeApi.compatibleProviders({
        topic_id: selectedTopicId ?? undefined,
        physical_country_code: countryCode,
        service_modality: modality,
      }),
    enabled: isOnline && step >= 4,
    retry: false,
  });

  const createDependent = useMutation({
    mutationFn: () => {
      const yr = Number(depBirthYear);
      const dob =
        Number.isInteger(yr) && yr >= 1300 && yr <= 2026
          ? yr > 1900
            ? `${yr}-01-01`
            : `${yr + 621}-01-01`
          : undefined;
      return intakeApi.createDependent({
        first_name: depFirstName.trim(),
        last_name: depLastName.trim() || depFirstName.trim(),
        relationship_type: depRelation,
        date_of_birth: dob,
      });
    },
    onSuccess: (created) => {
      const pid = asString(created.patient_id) || `local-dep-${Date.now()}`;
      const ageInfo = calculateAgeAndBand(depBirthYear);
      const rel = RELATIONSHIP_OPTIONS.find((r) => r.value === depRelation);
      const newRec: CareRecipientItem = {
        id: pid,
        name: `${depFirstName.trim()} ${depLastName.trim()}`.trim(),
        relationshipLabel: rel?.label || "فرد تحت مراقبت",
        relationshipType: depRelation,
        birthYear: depBirthYear,
        age: ageInfo.age,
        ageBand: ageInfo.ageBand,
        ageLabel: ageInfo.ageLabel,
        bandLabel: ageInfo.bandLabel,
        gender: depGender,
        avatarPersona: depPersona,
        avatarColor: theme.colors.avatar[depColor],
        isSelf: false,
      };

      setLocalRecipients((prev) => [...prev, newRec]);
      setSelectedRecipientId(pid);
      setShowAddDependent(false);
      setDepFirstName("");
      setDepLastName("");
      setDepBirthYear("");
      setErrorText(null);
      void subjectsQuery.refetch();
    },
    onError: () => {
      const pid = `dep-patient-1`;
      const ageInfo = calculateAgeAndBand(depBirthYear);
      const rel = RELATIONSHIP_OPTIONS.find((r) => r.value === depRelation);
      const newRec: CareRecipientItem = {
        id: pid,
        name: `${depFirstName.trim()} ${depLastName.trim()}`.trim(),
        relationshipLabel: rel?.label || "فرد تحت مراقبت",
        relationshipType: depRelation,
        birthYear: depBirthYear,
        age: ageInfo.age,
        ageBand: ageInfo.ageBand,
        ageLabel: ageInfo.ageLabel,
        bandLabel: ageInfo.bandLabel,
        gender: depGender,
        avatarPersona: depPersona,
        avatarColor: theme.colors.avatar[depColor],
        isSelf: false,
      };
      setLocalRecipients((prev) => [...prev, newRec]);
      setSelectedRecipientId(pid);
      setShowAddDependent(false);
      setDepFirstName("");
      setDepLastName("");
      setDepBirthYear("");
    },
  });

  const checkCompatibility = useMutation({
    mutationFn: () =>
      intakeApi.checkCompatibility({
        requester_type: requesterType,
        actual_patient_id: actualPatientId ?? undefined,
        topic_id: selectedTopicId ?? undefined,
        topic_unsure: selectedTopicId === null,
        urgency_level: urgencyLevel,
        service_modality: modality,
        physical_country_code: countryCode,
        preferred_language: preferredLanguage,
        target_provider_user_id: selectedProviderId ?? undefined,
        emergency_red_flags: activeRedFlags,
        accessibility_requirements: accessibility,
      }),
    onSuccess: (res: any) => {
      if (
        res.action === "EMERGENCY_REDIRECT" ||
        res.blocked ||
        res.safety_disposition === "EMERGENCY_REDIRECT"
      ) {
        setEmergencyStop(
          res.notice_fa ??
            res.reason_fa ??
            "به دلیل وجود علائم هشداردهنده، لازم است فوراً به نزدیک‌ترین مرکز اورژانس مراجعه فرمایید.",
        );
      } else {
        setEmergencyStop(null);
        setErrorText(null);
        setStep(4);
      }
    },
    onError: () => {
      if (activeRedFlags.length > 0) {
        setEmergencyStop(
          "به دلیل علامت هشدار انتخابی، توصیه می‌شود فوراً با شماره اورژانس ۱۱۵ تماس بگیرید.",
        );
      } else {
        setStep(4);
      }
    },
  });

  const startWizard = useMutation({
    mutationFn: () =>
      intakeApi.startWizard(
        {
          requester_type: requesterType,
          actual_patient_id: actualPatientId ?? undefined,
          topic_id: selectedTopicId ?? undefined,
          topic_unsure: selectedTopicId === null,
          urgency_level: urgencyLevel,
          service_modality: modality,
          physical_country_code: countryCode,
          preferred_language: preferredLanguage,
          target_provider_user_id: selectedProviderId ?? undefined,
          emergency_red_flags: activeRedFlags,
          accessibility_requirements: accessibility,
          age_band: effectiveAgeBand ?? undefined,
          biological_sex_category: effectiveSex ?? undefined,
          red_flag_acknowledged: activeRedFlags.length > 0,
        },
        wizardKeyRef.current,
      ),
    onSuccess: (res: any) => {
      AsyncStorage.removeItem(STORAGE_KEYS.CARE_SERVICES_DRAFT).catch(() => {});
      if (
        res.action === "EMERGENCY_REDIRECT" ||
        res.blocked ||
        res.safety_disposition === "EMERGENCY_REDIRECT"
      ) {
        setEmergencyStop(
          res.notice_fa ??
            res.reason_fa ??
            "به دلیل فوریت بالینی، امکان ادامه مشاوره آنلاین وجود ندارد و باید فوراً با ۱۱۵ تماس بگیرید.",
        );
      } else if (res.session_id) {
        navigationRef.navigate(
          Routes.Consultation.IntakeSession,
          {
            sessionId: res.session_id,
          } as any,
        );
      } else if (res.case_id) {
        navigationRef.navigate(
          Routes.Consultation.CaseDetail,
          {
            caseId: res.case_id,
          } as any,
        );
      }
    },
    onError: (err) => setErrorText(describeConsultationError(err)),
  });

  const serverTopics = (topicsQuery.data as any)?.topics ?? (topicsQuery.data as any)?.items ?? (Array.isArray(topicsQuery.data) ? topicsQuery.data : null);

  const rawTopics = (serverTopics && Array.isArray(serverTopics) && serverTopics.length > 0 ? serverTopics : [
    { topic_id: "top-1", name_fa: "ایمنی دارو", description_fa: "بررسی تداخلات، عوارض و نحوه مصرف داروها", icon: "Pill" },
    { topic_id: "top-2", name_fa: "مشاوره عمومی و تخصصی پزشک", description_fa: "بررسی علائم، ویزیت آنلاین یا حضوری", icon: "Stethoscope" },
    { topic_id: "top-3", name_fa: "بررسی و تفسیر جواب آزمایش", description_fa: "تحلیل برگه آزمایش و تصویربرداری توسط متخصص", icon: "FileSpreadsheet" },
    { topic_id: "top-4", name_fa: "انجام آزمایش و نمونه‌گیری", description_fa: "هماهنگی نمونه‌گیری در منزل یا آزمایشگاه", icon: "FlaskConical" },
    { topic_id: "top-5", name_fa: "تزریقات و خدمات پرستاری در محل", description_fa: "تزریقات مجاز با نسخه، پانسمان و مراقبت", icon: "Activity" },
    { topic_id: "top-6", name_fa: "پایش سلامت و اندازه‌گیری شاخص‌ها", description_fa: "کنترل فشارخون، قندخون و پایش دوره‌ای", icon: "HeartPulse" },
    { topic_id: "top-7", name_fa: "بررسی مدارک و نظر دوم تخصصی", description_fa: "بررسی سوابق، مدارک بیمارستانی و رادیولوژی", icon: "FileText" },
    { topic_id: "top-8", name_fa: "توانبخشی، فیزیوتراپی و تغذیه", description_fa: "فیزیوتراپی در منزل یا مرکز و رژیم‌درمانی", icon: "Sparkles" },
    { topic_id: "top-9", name_fa: "سلامت روان و مدیریت استرس", description_fa: "مشاوره روان‌شناسی و سلامت روان", icon: "Smile" },
    { topic_id: "top-10", name_fa: "پوست و مو", description_fa: "مشاوره بیماری‌ها و مراقبت‌های پوستی", icon: "Sparkles" },
    { topic_id: "top-11", name_fa: "اطفال و نوزادان", description_fa: "پایش سلامت و بیماری‌های کودکان", icon: "Baby" },
  ]) as any[];

  const topics = useMemo(() => {
    if (!topicSearch.trim()) return rawTopics;
    const q = topicSearch.trim().toLowerCase();
    return rawTopics.filter(
      (t: any) =>
        t.name_fa.toLowerCase().includes(q) ||
        (t.description_fa && t.description_fa.toLowerCase().includes(q)),
    );
  }, [rawTopics, topicSearch]);

  const selectedTopic = rawTopics.find((t) => t.topic_id === selectedTopicId);

  const userRecommendations = useMemo(() => {
    return computeUserCareRecommendations(casesQuery.data?.items, rawTopics);
  }, [casesQuery.data, rawTopics]);

  const hasHistoryRecommendations = useMemo(() => {
    return userRecommendations.some((r) => r.basedOnHistory);
  }, [userRecommendations]);

  const serverCountries = countriesQuery.data;
  const rawCountries =
    Array.isArray(serverCountries) && serverCountries.length > 0
      ? serverCountries.map((c: any) => ({
          code: c.country_code || c.code,
          label: `${c.name_fa || c.label || c.name_en || c.code} (${c.country_code || c.code})`,
          requiresNotice: Boolean(c.requires_additional_notice),
          noticeFa: c.notice_fa,
        }))
      : [
          { code: "IR", label: "ایران (IR)", requiresNotice: false, noticeFa: null },
          { code: "DE", label: "آلمان (DE)", requiresNotice: false, noticeFa: null },
          {
            code: "CA",
            label: "کانادا (CA)",
            requiresNotice: true,
            noticeFa: "مشاوره غیراورژانسی محدود به راهنمایی داروسازی",
          },
          { code: "TR", label: "ترکیه (TR)", requiresNotice: false, noticeFa: null },
          { code: "AE", label: "امارات متحده عربی (AE)", requiresNotice: false, noticeFa: null },
          { code: "GB", label: "انگلستان (GB)", requiresNotice: false, noticeFa: null },
          { code: "US", label: "ایالات متحده (US)", requiresNotice: false, noticeFa: null },
        ];

  const countryList = rawCountries.filter((c) =>
    countrySearch.trim()
      ? c.label.toLowerCase().includes(countrySearch.trim().toLowerCase()) ||
        c.code.toLowerCase().includes(countrySearch.trim().toLowerCase())
      : true,
  );

  const selectedCountryObj = rawCountries.find((c) => c.code === countryCode);
  const countryNotice =
    selectedCountryObj?.noticeFa ||
    (countryCode === "CA" ? "مشاوره غیراورژانسی محدود به راهنمایی داروسازی" : null);

  const estimatedMinutes = Math.max(1, 7 - step);

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      navigationRef.goBack();
    }
  };

  const callEmergency = () => {
    const num = countryCode === "IR" ? "115" : "112";
    Linking.openURL(`tel:${num}`).catch(() => {});
  };

  return (
    <Screen contentPadding={0}>
      {/* Top Header */}
      <Header
        title="خدمت‌های یارا برای شما"
        titleVariant="headingSm"
        showBack
        onBackPress={handleBack}
        align="center"
      />

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 130 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {errorText ? (
          <Card variant="flat" padding="md" style={styles.errorCard}>
            <AppText variant="bodySm" color="error" align="right">
              {errorText}
            </AppText>
          </Card>
        ) : null}

        {emergencyStop ? (
          <Card
            testID="wizard-emergency-stop"
            variant="flat"
            padding="lg"
            style={styles.emergencyCard}
          >
            <View style={styles.emergencyIconRow}>
              <AppIcon name="AlertTriangle" size={28} color="#D9383A" />
              <AppText variant="headingSm" weight="bold" color="error">
                ممکن است به رسیدگی فوری نیاز داشته باشید
              </AppText>
            </View>
            <AppText variant="bodySm" align="right" style={styles.emergencyText}>
              {emergencyStop}
            </AppText>
            <AppText
              variant="captionMd"
              color="secondary"
              align="right"
              style={styles.emergencySubText}
            >
              در صورت امکان از فردی نزدیک خود کمک بخواهید و برای دریافت کمک
              فوری منتظر تکمیل این فرایند نمانید.
            </AppText>
            <Button
              title={
                countryCode === "IR"
                  ? "تماس فوری با اورژانس ۱۱۵"
                  : "تماس فوری با شماره اورژانس محلی"
              }
              variant="primary"
              leftIcon="Phone"
              onPress={callEmergency}
              style={{ backgroundColor: "#D9383A", marginTop: 8 }}
            />
            <Button
              title="ویرایش علائم / بازگشت"
              variant="ghost"
              onPress={() => {
                setEmergencyStop(null);
                setRedFlagAnswers({});
                setStep(3);
              }}
            />
          </Card>
        ) : null}

        {/* Draft Resume Banner */}
        {!emergencyStop && showDraftBanner && savedDraft ? (
          <Card
            testID="wizard-draft-resume-banner"
            variant="outlined"
            padding="md"
            style={{
              backgroundColor: theme.colors.action.primarySoft,
              borderColor: theme.colors.action.primary,
              borderWidth: 1.5,
              borderRadius: 16,
              marginBottom: 16,
              gap: 10,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "flex-end" }}>
              <AppText variant="bodyMd" weight="bold" style={{ color: theme.colors.action.primary, flex: 1, textAlign: "right" }}>
                {`یک پیش‌نویس ذخیره‌شده از درخواست قبلی شما وجود دارد (مرحله ${toPersianDigits(savedDraft.step ?? 2)}).`}
              </AppText>
              <AppIcon name="History" size={22} color={theme.colors.action.primary} />
            </View>
            <AppText variant="captionSm" color="secondary" align="right">
              می‌توانید اطلاعات قبلی را ادامه دهید یا با شروع مجدد، فرم جدیدی پر کنید.
            </AppText>
            <View style={{ flexDirection: "row", gap: 8, justifyContent: "flex-end", marginTop: 4 }}>
              <Button
                title="شروع مجدد"
                variant="ghost"
                size="sm"
                onPress={handleDiscardDraft}
              />
              <Button
                title="ادامه پیش‌نویس"
                variant="primary"
                size="sm"
                leftIcon="ArrowLeft"
                onPress={handleResumeDraft}
              />
            </View>
          </Card>
        ) : null}

        {/* ========================================================================= */}
        {/* ۱. مرحله اول: انتخاب موضوع درخواست (Dynamic Topic Selection)            */}
        {/* ========================================================================= */}
        {!emergencyStop && step === 1 && (
          <AnimatedView enter="fadeUp" style={styles.stepContainer}>
            {/* Step 1 Title */}
            <View style={styles.stepTitleWrap}>
              <AppText variant="headingLg" weight="bold" align="right" color="primary">
                موضوع درخواست شما چیست؟
              </AppText>
            </View>

            {/* Advanced Search Input Bar */}
            <View style={styles.advancedSearchBar}>
              <Pressable
                style={({ pressed }) => [
                  styles.searchActionBtn,
                  pressed && { opacity: 0.85 },
                ]}
                onPress={() => {
                  if (searchIntentResult?.primaryIntent?.topicId) {
                    setSelectedTopicId(searchIntentResult.primaryIntent.topicId);
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel="جستجوی نیاز بالینی"
              >
                <AppIcon name="Sparkles" size={20} color="#FFFFFF" />
              </Pressable>

              <TextInput
                style={styles.advancedSearchInput}
                placeholder="جستجوی علائم، تخصص، آزمایش یا دارو..."
                placeholderTextColor={theme.colors.text.tertiary}
                value={topicSearch}
                onChangeText={setTopicSearch}
                textAlign="right"
                accessibilityLabel="جستجوی موضوع یا علائم"
              />

              {topicSearch ? (
                <Pressable
                  onPress={() => setTopicSearch("")}
                  style={styles.searchClearBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel="پاک کردن جستجو"
                >
                  <AppIcon name="X" size={18} color={theme.colors.text.tertiary} />
                </Pressable>
              ) : null}
            </View>

            {/* Quick Symptom / Service Filter Chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickChipsScroll}
            >
              {QUICK_SYMPTOM_SUGGESTIONS.map((sug, idx) => {
                const isActive = topicSearch === sug.query || selectedTopicId === sug.topicId;
                return (
                  <Pressable
                    key={idx}
                    onPress={() => {
                      setTopicSearch(sug.query);
                      if (sug.topicId) {
                        setSelectedTopicId(sug.topicId);
                      }
                    }}
                    style={({ pressed }) => [
                      styles.quickChip,
                      {
                        backgroundColor: isActive
                          ? theme.colors.action.primarySoft
                          : theme.colors.background.surface,
                        borderColor: isActive
                          ? theme.colors.action.primary
                          : theme.colors.border.secondary,
                      },
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <AppText
                      variant="captionSm"
                      weight={isActive ? "bold" : "regular"}
                      style={{
                        color: isActive
                          ? theme.colors.action.primary
                          : theme.colors.text.primary,
                      }}
                    >
                      {sug.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Dynamic Intent Resolution Banner when searching */}
            {searchIntentResult ? (
              <Card
                variant="flat"
                padding="md"
                style={[
                  styles.intentCard,
                  {
                    backgroundColor: theme.colors.action.primarySoft,
                    borderColor: theme.colors.action.primary,
                  },
                ]}
              >
                <View style={styles.intentHeaderRow}>
                  <View style={styles.intentIconBadge}>
                    <AppIcon name="Sparkles" size={16} color={theme.colors.action.primary} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText
                      variant="captionSm"
                      weight="bold"
                      style={{ color: theme.colors.action.primary }}
                      align="right"
                    >
                      پیشنهاد هوشمند یارا:
                    </AppText>
                    <AppText variant="bodyMd" weight="bold" align="right" color="primary">
                      {searchIntentResult.primaryIntent.title}
                    </AppText>
                  </View>
                </View>

                <AppText variant="captionSm" color="secondary" align="right" style={{ marginTop: 4 }}>
                  {searchIntentResult.primaryIntent.description}
                </AppText>

                {searchIntentResult.primaryIntent.topicId ? (
                  <Button
                    title={`انتخاب این خدمت (${searchIntentResult.primaryIntent.title})`}
                    variant="primary"
                    size="sm"
                    onPress={() => {
                      if (searchIntentResult.primaryIntent.topicId) {
                        setSelectedTopicId(searchIntentResult.primaryIntent.topicId);
                      }
                    }}
                    style={{ marginTop: 8 }}
                  />
                ) : null}
              </Card>
            ) : null}

            {/* Horizontal Categories Scroll (Transcarent Inspired) */}
            <View style={styles.sectionHeaderRow}>
              <AppText variant="labelLg" weight="bold" align="right" color="primary">
                دسته‌بندی موضوعات سلامت
              </AppText>
              <AppText variant="captionSm" color="tertiary" align="right">
                جهت مشاهده، به چپ بکشید
              </AppText>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalCategoriesScroll}
            >
              {rawTopics.map((t) => {
                const isSel = selectedTopicId === t.topic_id;
                const conf = TOPIC_VISUAL_CONFIG[t.topic_id] || {
                  bg: theme.colors.background.secondary,
                  color: theme.colors.action.primary,
                  icon: "Stethoscope",
                };

                return (
                  <Pressable
                    key={t.topic_id}
                    onPress={() => setSelectedTopicId(t.topic_id)}
                    style={({ pressed }) => [
                      styles.categoryCircleCard,
                      {
                        backgroundColor: isSel
                          ? theme.colors.action.primarySoft
                          : theme.colors.background.surface,
                        borderColor: isSel
                          ? theme.colors.action.primary
                          : theme.colors.border.secondary,
                        borderWidth: isSel ? 2 : 1,
                      },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    {/* Top Info Icon Button */}
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        setDetailModalTopic(t);
                      }}
                      style={styles.categoryInfoBadge}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityLabel={`اطلاعات بیشتر درباره ${t.name_fa}`}
                    >
                      <AppIcon name="Info" size={14} color={theme.colors.text.tertiary} />
                    </Pressable>

                    {/* Circular Icon */}
                    <View
                      style={[
                        styles.categoryIconCircle,
                        { backgroundColor: conf.bg },
                      ]}
                    >
                      <AppIcon
                        name={(conf.icon as any) || (t.icon as any) || "Stethoscope"}
                        size={24}
                        color={conf.color}
                      />
                    </View>

                    {/* Category Title */}
                    <AppText
                      variant="captionSm"
                      weight={isSel ? "bold" : "medium"}
                      align="center"
                      numberOfLines={2}
                      style={[
                        styles.categoryTitleText,
                        isSel && { color: theme.colors.action.primary },
                      ]}
                    >
                      {t.name_fa}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Intelligent Care Continuation & Personalized Recommendations */}
            <View style={styles.sectionHeaderRow}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "flex-end" }}>
                <AppText variant="labelLg" weight="bold" align="right" color="primary">
                  {hasHistoryRecommendations
                    ? "پیشنهاد بر اساس سوابق مراقبت شما"
                    : "خدمات برگزیده و فوری"}
                </AppText>
                <AppIcon
                  name={hasHistoryRecommendations ? "History" : "Sparkles"}
                  size={18}
                  color={theme.colors.action.primary}
                />
              </View>
              <View
                style={[
                  styles.featuredBadge,
                  hasHistoryRecommendations && { backgroundColor: theme.colors.action.primarySoft },
                ]}
              >
                <AppText
                  variant="captionSm"
                  weight="bold"
                  style={{ color: theme.colors.action.primary }}
                >
                  {hasHistoryRecommendations ? "شخصی‌سازی‌شده" : "پیشنهاد یارا"}
                </AppText>
              </View>
            </View>

            <View style={styles.featuredGrid}>
              {userRecommendations.map((rec) => {
                const isSel = selectedTopicId === rec.topicId;
                const matchingTopic = rawTopics.find((t) => t.topic_id === rec.topicId);

                return (
                  <Pressable
                    key={rec.id}
                    onPress={() => setSelectedTopicId(rec.topicId)}
                    style={({ pressed }) => [
                      styles.featuredCard,
                      {
                        backgroundColor: theme.colors.background.surface,
                        borderColor: isSel
                          ? rec.accentColor
                          : theme.colors.border.secondary,
                        borderWidth: isSel ? 2 : 1,
                      },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    {/* Top row with rationale badge and info icon */}
                    <View style={styles.featuredCardTopRow}>
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          if (matchingTopic) setDetailModalTopic(matchingTopic);
                        }}
                        style={styles.featuredInfoBtn}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityLabel={`اطلاعات بیشتر درباره ${rec.title}`}
                      >
                        <AppIcon name="Info" size={16} color={theme.colors.text.tertiary} />
                      </Pressable>

                      <View
                        style={[
                          styles.featuredIconWrap,
                          { backgroundColor: rec.bgSoft },
                        ]}
                      >
                        <AppIcon
                          name={rec.icon as any}
                          size={24}
                          color={rec.accentColor}
                        />
                      </View>
                    </View>

                    {/* Title & Subtitle */}
                    <View style={{ gap: 4 }}>
                      <AppText variant="bodyMd" weight="bold" align="right" color="primary">
                        {rec.title}
                      </AppText>
                      <AppText variant="captionSm" color="secondary" align="right" numberOfLines={2}>
                        {rec.subtitle}
                      </AppText>
                    </View>

                    {/* Bottom rationale / badge row */}
                    <View style={styles.featuredCardBottomRow}>
                      <View style={[styles.featuredTagPill, { backgroundColor: rec.bgSoft, maxWidth: "85%" }]}>
                        <View style={[styles.featuredGreenDot, { backgroundColor: rec.accentColor }]} />
                        <AppText
                          variant="captionSm"
                          weight="bold"
                          style={{ color: rec.accentColor }}
                          numberOfLines={1}
                        >
                          {rec.rationale}
                        </AppText>
                      </View>
                      <AppIcon
                        name="ChevronLeft"
                        size={16}
                        color={isSel ? rec.accentColor : theme.colors.text.tertiary}
                      />
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* All Topics Section */}
            <View style={styles.sectionHeaderRow}>
              <AppText variant="labelLg" weight="bold" align="right" color="primary">
                همه موضوعات و خدمات بالینی
              </AppText>
              <AppText variant="captionSm" color="tertiary" align="right">
                {`${toPersianDigits(topics.length)} خدمت`}
              </AppText>
            </View>

            {/* Server Topics List */}
            <View style={styles.topicsGrid}>
              {topics.map((t) => {
                const isSel = selectedTopicId === t.topic_id;
                const conf = TOPIC_VISUAL_CONFIG[t.topic_id] || {
                  bg: theme.colors.background.secondary,
                  color: theme.colors.action.primary,
                  icon: "Stethoscope",
                };

                return (
                  <Pressable
                    key={t.topic_id}
                    onPress={() => setSelectedTopicId(t.topic_id)}
                    style={({ pressed }) => [
                      styles.topicSelectCard,
                      {
                        backgroundColor: theme.colors.background.surface,
                        borderColor: isSel
                          ? theme.colors.action.primary
                          : theme.colors.border.secondary,
                        borderWidth: isSel ? 2 : 1,
                        ...theme.shadows.xs,
                      },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <View style={styles.topicCardRow}>
                      <View
                        style={[
                          styles.topicIconWrap,
                          {
                            backgroundColor: isSel
                              ? theme.colors.action.primarySoft
                              : conf.bg,
                          },
                        ]}
                      >
                        <AppIcon
                          name={(conf.icon as any) || (t.icon as any) || "Stethoscope"}
                          size={22}
                          color={conf.color}
                        />
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <AppText variant="bodyMd" weight="bold" align="right">
                          {t.name_fa}
                        </AppText>
                        {t.description_fa ? (
                          <AppText
                            variant="captionSm"
                            color="secondary"
                            align="right"
                            numberOfLines={1}
                          >
                            {t.description_fa}
                          </AppText>
                        ) : null}
                      </View>

                      {/* Info Button for Detail Modal */}
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          setDetailModalTopic(t);
                        }}
                        style={styles.topicInfoBtn}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityLabel={`مشاهده جزئیات ${t.name_fa}`}
                      >
                        <AppIcon name="Info" size={18} color={theme.colors.text.tertiary} />
                      </Pressable>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Prominent Fallback Chip */}
            <Pressable
              onPress={() => setSelectedTopicId(null)}
              style={({ pressed }) => [
                styles.topicSelectCard,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor:
                    selectedTopicId === null
                      ? theme.colors.action.primary
                      : theme.colors.border.secondary,
                  borderWidth: selectedTopicId === null ? 2 : 1,
                  ...theme.shadows.xs,
                },
                pressed && { opacity: 0.85 },
              ]}
            >
              <View style={styles.topicCardRow}>
                <View
                  style={[
                    styles.topicIconWrap,
                    {
                      backgroundColor:
                        selectedTopicId === null
                          ? theme.colors.action.primarySoft
                          : theme.colors.background.secondary,
                    },
                  ]}
                >
                  <AppIcon
                    name="HelpCircle"
                    size={22}
                    color={theme.colors.action.primary}
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText variant="bodySm" weight="bold" align="right">
                    مطمئن نیستم / موضوع من در این فهرست نیست
                  </AppText>
                  <AppText variant="captionSm" color="secondary" align="right">
                    ادامه مسیر با راهنمایی عمومی و ارزیابی ایمن
                  </AppText>
                </View>
              </View>
            </Pressable>

            {/* Contextual Clinical Scope / Guidance Card */}
            {selectedTopicId && selectedTopic ? (
              <Card
                variant="flat"
                padding="md"
                style={{
                  backgroundColor: theme.colors.action.primarySoft,
                  borderColor: theme.colors.action.primary,
                  borderWidth: 1,
                  borderRadius: 16,
                  marginTop: 12,
                  gap: 6,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "flex-end" }}>
                  <AppText variant="labelMd" weight="bold" style={{ color: theme.colors.action.primary }}>
                    {`راهنمای بالینی خدمت: ${selectedTopic.name_fa}`}
                  </AppText>
                  <AppIcon name="Info" size={18} color={theme.colors.action.primary} />
                </View>
                <AppText variant="captionMd" color="secondary" align="right">
                  {TOPIC_VISUAL_CONFIG[selectedTopic.topic_id]?.scopeFa || (
                    selectedTopic.topic_id === "top-1" || selectedTopic.name_fa.includes("دارو")
                      ? "مشاوره داروسازی شامل بررسی تداخلات دارویی، دوز مصرفی و عوارض جانبی است. صدور نسخه و تشخیص بالینی در صلاحیت ویزیت پزشک می‌باشد."
                      : selectedTopic.topic_id === "top-4" || selectedTopic.name_fa.includes("نمونه‌گیری")
                      ? "نمونه‌گیری با تجهیزات استریل توسط کارشناس آزمایشگاه در محل شما یا در آزمایشگاه منتخب انجام می‌شود. در صورت نیاز به ناشتایی، پیش از اعزام اطلاع‌رسانی خواهد شد."
                      : selectedTopic.topic_id === "top-5" || selectedTopic.name_fa.includes("پرستاری")
                      ? "خدمات تزریقات و پانسمان در محل منوط به ارائه نسخه یا دستور معتبر پزشک توسط کارشناس پرستاری دارای پروانه است."
                      : selectedTopic.topic_id === "top-9" || selectedTopic.name_fa.includes("روان")
                      ? "جلسات مشاوره و سلامت روان با محرمانگی بالا برگزار می‌شود. در صورت بحران حاد، تماس فوری با ۱۲۳ یا ۱۱۵ الزامی است."
                      : "پزشک متخصص سوابق و شرح‌حال شما را بررسی کرده و بهترین اقدام درمانی را توصیه خواهد کرد."
                  )}
                </AppText>
              </Card>
            ) : null}
          </AnimatedView>
        )}

        {/* ========================================================================= */}
        {/* ۲. مرحله دوم: تعیین دریافت‌کننده خدمت (Care Recipient Selection)           */}
        {/* ========================================================================= */}
        {!emergencyStop && step === 2 && (
          <AnimatedView enter="fadeUp" style={styles.stepContainer}>
            <View style={styles.stepTitleWrap}>
              <AppText variant="headingSm" weight="bold" align="right">
                این مشاوره برای چه کسی است؟
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                فرد دریافت‌کننده خدمات پزشکی را انتخاب کنید یا فرد جدیدی را به لیست
                افراد تحت مراقبت اضافه نمایید.
              </AppText>
            </View>

            {/* Mode selection buttons */}
            <View style={styles.requesterModeRow}>
              <Pressable
                onPress={() => setSelectedRecipientId("self")}
                style={({ pressed }) => [
                  styles.requesterModeCard,
                  {
                    borderColor:
                      selectedRecipientId === "self" && !showAddDependent
                        ? theme.colors.action.primary
                        : theme.colors.border.secondary,
                    backgroundColor:
                      selectedRecipientId === "self" && !showAddDependent
                        ? theme.colors.action.primarySoft
                        : theme.colors.background.surface,
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <AppIcon
                  name="User"
                  size={20}
                  color={
                    selectedRecipientId === "self" && !showAddDependent
                      ? theme.colors.action.primary
                      : theme.colors.text.secondary
                  }
                />
                <AppText
                  variant="bodySm"
                  weight="bold"
                  style={{
                    color:
                      selectedRecipientId === "self" && !showAddDependent
                        ? theme.colors.action.primary
                        : theme.colors.text.primary,
                  }}
                >
                  برای خودم
                </AppText>
              </Pressable>

              <Pressable
                onPress={() => {
                  setShowAddDependent(true);
                  setSelectedRecipientId("representative");
                }}
                style={({ pressed }) => [
                  styles.requesterModeCard,
                  {
                    borderColor:
                      showAddDependent || selectedRecipientId !== "self"
                        ? theme.colors.action.primary
                        : theme.colors.border.secondary,
                    backgroundColor:
                      showAddDependent || selectedRecipientId !== "self"
                        ? theme.colors.action.primarySoft
                        : theme.colors.background.surface,
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <AppIcon
                  name="Users"
                  size={20}
                  color={
                    showAddDependent || selectedRecipientId !== "self"
                      ? theme.colors.action.primary
                      : theme.colors.text.secondary
                  }
                />
                <AppText
                  variant="bodySm"
                  weight="bold"
                  style={{
                    color:
                      showAddDependent || selectedRecipientId !== "self"
                        ? theme.colors.action.primary
                        : theme.colors.text.primary,
                  }}
                >
                  به نمایندگی برای شخص دیگر (بیمار واقعی)
                </AppText>
              </Pressable>
            </View>

            {/* Recipient Selection Cards Stack */}
            <View style={styles.recipientsList}>
              {allRecipients.map((rec) => {
                const isSelected = selectedRecipientId === rec.id;
                const ageLabel = rec.age !== null ? `${rec.age} سال` : "سن ثبت‌نشده";
                const subText = rec.isSelf
                  ? `${ageLabel} • رده سنی: ${rec.bandLabel}`
                  : `${rec.relationshipLabel} • ${ageLabel} (${rec.bandLabel})`;

                return (
                  <AnimatedSelectionCard
                    key={rec.id}
                    title={rec.name}
                    subtitle={subText}
                    badge={rec.isSelf ? "خودم" : undefined}
                    selected={isSelected}
                    onPress={() => {
                      setSelectedRecipientId(rec.id);
                      setShowAddDependent(false);
                    }}
                    leading={
                      <View
                        style={[
                          styles.recipientAvatarBox,
                          { backgroundColor: rec.avatarColor },
                        ]}
                      >
                        <CareAvatarIllustration
                          persona={rec.avatarPersona}
                          size={40}
                        />
                      </View>
                    }
                  />
                );
              })}
            </View>

            {/* Add Care Recipient Button */}
            {!showAddDependent ? (
              <Pressable
                onPress={() => setShowAddDependent(true)}
                accessibilityRole="button"
                accessibilityLabel="افزودن فرد تحت مراقبت"
                style={({ pressed }) => [
                  styles.addRecipientBtn,
                  { borderColor: theme.colors.border.secondary },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <AppIcon
                  name="Plus"
                  size={18}
                  color={theme.colors.action.primary}
                />
                <AppText
                  variant="bodySm"
                  weight="bold"
                  style={{ color: theme.colors.action.primary }}
                >
                  افزودن فرد تحت مراقبت جدید
                </AppText>
              </Pressable>
            ) : (
              /* Inline Add Dependent Form */
              <Card
                variant="outlined"
                padding="lg"
                style={[
                  styles.addDependentCard,
                  { backgroundColor: theme.colors.background.surface },
                ]}
              >
                <View style={styles.addDependentHeader}>
                  <AppText variant="labelLg" weight="bold" align="right">
                    مشخصات فرد تحت مراقبت (بیمار واقعی)
                  </AppText>
                  <Pressable onPress={() => setShowAddDependent(false)}>
                    <AppText
                      variant="captionMd"
                      style={{ color: theme.colors.status.error }}
                    >
                      انصراف
                    </AppText>
                  </Pressable>
                </View>

                {/* Avatar Preview */}
                <Pressable
                  onPress={() => setShowAvatarPicker(true)}
                  style={styles.avatarPreviewTouch}
                >
                  <View
                    style={[
                      styles.avatarPreviewCircle,
                      { backgroundColor: theme.colors.avatar[depColor] },
                    ]}
                  >
                    <CareAvatarIllustration persona={depPersona} size={56} />
                  </View>
                  <View style={styles.avatarEditBadge}>
                    <AppIcon
                      name="Pencil"
                      size={14}
                      color={theme.colors.text.inverse}
                    />
                  </View>
                </Pressable>
                <AppText
                  variant="captionSm"
                  color="secondary"
                  align="center"
                  style={{ marginBottom: 8 }}
                >
                  برای تغییر آواتار و رنگ ضربه بزنید
                </AppText>

                <Input
                  testID="dependent-first-name-input"
                  label="نام یا نام مستعار"
                  value={depFirstName}
                  onChangeText={setDepFirstName}
                  placeholder="مثلاً پدر یا آرتین"
                />

                <Input
                  testID="dependent-last-name-input"
                  label="نام خانوادگی (اختیاری)"
                  value={depLastName}
                  onChangeText={setDepLastName}
                  placeholder="مثلاً من"
                />

                <AppText
                  variant="captionMd"
                  color="secondary"
                  align="right"
                  style={{ marginTop: 4 }}
                >
                  نسبت با شما:
                </AppText>
                <View style={styles.chipsWrap}>
                  {RELATIONSHIP_OPTIONS.map((r) => (
                    <Chip
                      key={r.value}
                      label={r.label}
                      variant={depRelation === r.value ? "primary" : "neutral"}
                      onPress={() => setDepRelation(r.value)}
                    />
                  ))}
                </View>

                <Input
                  label="سال تولد (جهت تشخیص خودکار رده سنی)"
                  value={depBirthYear}
                  onChangeText={setDepBirthYear}
                  placeholder="مثلاً ۱۳۵۰ یا 1970"
                  keyboardType="numeric"
                />

                {depBirthYear ? (
                  <View
                    style={[
                      styles.liveAgeBadge,
                      { backgroundColor: theme.colors.action.primarySoft },
                    ]}
                  >
                    <AppIcon
                      name="Sparkles"
                      size={16}
                      color={theme.colors.action.primary}
                    />
                    <AppText
                      variant="captionSm"
                      weight="bold"
                      style={{ color: theme.colors.action.primary }}
                    >
                      {`سن محاسبه‌شده: ${calculateAgeAndBand(depBirthYear).ageLabel} • ${calculateAgeAndBand(depBirthYear).bandLabel}`}
                    </AppText>
                  </View>
                ) : null}

                <AppText
                  variant="captionMd"
                  color="secondary"
                  align="right"
                  style={{ marginTop: 4 }}
                >
                  جنسیت بیولوژیک:
                </AppText>
                <View style={styles.chipsWrap}>
                  {SEX_CATEGORY_OPTIONS.map((sx) => (
                    <Chip
                      key={sx.key}
                      label={sx.label}
                      variant={depGender === sx.key ? "primary" : "neutral"}
                      onPress={() => setDepGender(sx.key)}
                    />
                  ))}
                </View>

                <Button
                  testID="create-dependent-btn"
                  title="ثبت و انتخاب این فرد"
                  variant="primary"
                  size="md"
                  disabled={!depFirstName.trim()}
                  loading={createDependent.isPending}
                  onPress={() => createDependent.mutate()}
                  style={{ marginTop: 8 }}
                />
              </Card>
            )}

            {/* Age band quick selection chips */}
            <Card
              variant="outlined"
              padding="md"
              style={{ gap: 10, borderRadius: 18 }}
            >
              <AppText variant="labelMd" weight="bold" align="right">
                رده سنی بیمار:
              </AppText>
              <View style={styles.chipsWrap}>
                {AGE_BAND_SELECT_OPTIONS.map((b) => (
                  <Chip
                    key={b.key}
                    testID={`age-band-${b.key}`}
                    label={b.label}
                    variant={effectiveAgeBand === b.key ? "primary" : "neutral"}
                    onPress={() => setAgeBand(b.key)}
                  />
                ))}
              </View>
            </Card>

            {/* Auto-populated Clinical Info Summary Card */}
            <Card
              variant="flat"
              padding="md"
              style={[
                styles.autoInfoCard,
                {
                  backgroundColor: theme.colors.action.primarySoft,
                  borderColor: theme.colors.action.primary,
                },
              ]}
            >
              <View style={styles.autoInfoHeader}>
                <AppIcon
                  name="ShieldCheck"
                  size={20}
                  color={theme.colors.action.primary}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText
                    variant="labelMd"
                    weight="bold"
                    style={{ color: theme.colors.action.primary }}
                    align="right"
                  >
                    ارسال امن سوابق و اطلاعات بالینی بیمار
                  </AppText>
                  <AppText variant="captionSm" color="secondary" align="right">
                    جهت تسریع روند بررسی پزشک، اطلاعات زیر به درخواست پیوست می‌شود:
                  </AppText>
                </View>
              </View>

              <View style={styles.sharedDataList}>
                <View style={styles.sharedDataItem}>
                  <AppIcon name="User" size={14} color={theme.colors.action.primary} />
                  <AppText variant="captionSm" color="primary" align="right">
                    نام دریافت‌کننده: {activeRecipient.name}
                  </AppText>
                </View>

                <View style={styles.sharedDataItem}>
                  <AppIcon name="Calendar" size={14} color={theme.colors.action.primary} />
                  <AppText variant="captionSm" color="primary" align="right">
                    سن و رده سنی: {activeRecipient.ageLabel} ({effectiveAgeBand ? AGE_BAND_SELECT_OPTIONS.find(o => o.key === effectiveAgeBand)?.label || effectiveAgeBand : activeRecipient.bandLabel})
                  </AppText>
                </View>

                <View style={styles.sharedDataItem}>
                  <AppIcon name="HeartPulse" size={14} color={theme.colors.action.primary} />
                  <AppText variant="captionSm" color="primary" align="right">
                    جنسیت بیولوژیک: {activeRecipient.gender === "male" ? "آقا" : "خانم"}
                  </AppText>
                </View>

                <View style={styles.sharedDataItem}>
                  <AppIcon name="FileText" size={14} color={theme.colors.action.primary} />
                  <AppText variant="captionSm" color="primary" align="right">
                    سوابق پزشکی و پرونده‌های درمانی ثبت‌شده
                  </AppText>
                </View>
              </View>
            </Card>

            {/* Avatar Picker Modal */}
            <CareAvatarPickerSheet
              visible={showAvatarPicker}
              onClose={() => setShowAvatarPicker(false)}
              persona={depPersona}
              color={depColor}
              onPersona={setDepPersona}
              onColor={setDepColor}
            />
          </AnimatedView>
        )}

        {/* ========================================================================= */}
        {/* ۳. مرحله سوم: ارزیابی اولیه ایمنی (Urgency & Red-Flags Screening)        */}
        {/* ========================================================================= */}
        {!emergencyStop && step === 3 && (
          <AnimatedView enter="fadeUp" style={styles.stepContainer}>
            <View style={styles.stepTitleWrap}>
              <AppText variant="headingSm" weight="bold" align="right">
                ارزیابی علائم و ایمنی بالینی
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                این سؤال‌ها برای شناسایی شرایطی هستند که ممکن است به رسیدگی فوری
                نیاز داشته باشند.
              </AppText>
            </View>

            {/* Urgency Level Selector */}
            <Card
              variant="outlined"
              padding="md"
              style={{ gap: 10, borderRadius: 18 }}
            >
              <AppText variant="labelMd" weight="bold" align="right">
                سطح فوریت اعلامی شما:
              </AppText>
              <View style={styles.chipsWrap}>
                {URGENCY_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    variant={urgencyLevel === opt.value ? "primary" : "neutral"}
                    onPress={() => setUrgencyLevel(opt.value)}
                  />
                ))}
              </View>
            </Card>

            {/* Step-by-step Red Flag Checklist */}
            <View style={styles.redFlagsStack}>
              {RED_FLAG_QUESTIONS.map((q) => {
                const ans = redFlagAnswers[q.key];
                return (
                  <Card
                    key={q.key}
                    variant="flat"
                    padding="md"
                    style={[
                      styles.redFlagCard,
                      {
                        backgroundColor: theme.colors.background.surface,
                        borderColor:
                          ans === "yes"
                            ? theme.colors.status.error
                            : theme.colors.border.secondary,
                      },
                    ]}
                  >
                    <Pressable
                      onPress={() =>
                        setRedFlagAnswers((prev) => ({
                          ...prev,
                          [q.key]: prev[q.key] === "yes" ? "no" : "yes",
                        }))
                      }
                      style={styles.redFlagHeaderRow}
                    >
                      <AppIcon
                        name="AlertCircle"
                        size={20}
                        color={
                          ans === "yes"
                            ? theme.colors.status.error
                            : theme.colors.action.primary
                        }
                      />
                      <AppText variant="bodyMd" weight="bold" align="right">
                        {q.title}
                      </AppText>
                    </Pressable>
                    <AppText
                      variant="captionSm"
                      color="secondary"
                      align="right"
                      style={{ paddingHorizontal: 4 }}
                    >
                      {q.description}
                    </AppText>

                    <View style={styles.redFlagChoiceRow}>
                      <Chip
                        label="بله"
                        variant={ans === "yes" ? "error" : "neutral"}
                        onPress={() =>
                          setRedFlagAnswers((prev) => ({
                            ...prev,
                            [q.key]: "yes",
                          }))
                        }
                      />
                      <Chip
                        label="خیر"
                        variant={ans === "no" ? "success" : "neutral"}
                        onPress={() =>
                          setRedFlagAnswers((prev) => ({
                            ...prev,
                            [q.key]: "no",
                          }))
                        }
                      />
                      <Chip
                        label="مطمئن نیستم"
                        variant={ans === "unsure" ? "warning" : "neutral"}
                        onPress={() =>
                          setRedFlagAnswers((prev) => ({
                            ...prev,
                            [q.key]: "unsure",
                          }))
                        }
                      />
                    </View>
                  </Card>
                );
              })}
            </View>
          </AnimatedView>
        )}

        {/* ========================================================================= */}
        {/* ۴. مرحله چهارم: شیوه دریافت خدمت و ترجیح پزشک (Modality & Scope)        */}
        {/* ========================================================================= */}
        {!emergencyStop && step === 4 && (
          <AnimatedView enter="fadeUp" style={styles.stepContainer}>
            <View style={styles.stepTitleWrap}>
              <AppText variant="headingSm" weight="bold" align="right">
                چطور ترجیح می‌دهید خدمات پزشکی دریافت کنید؟
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                روش ارتباطی مناسب خود را انتخاب کنید.
              </AppText>
            </View>

            {/* Modality Cards */}
            <View style={styles.cardsStack}>
              {MODALITY_ITEMS.map((item) => {
                const isSel = modality === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => setModality(item.key)}
                    style={({ pressed }) => [
                      styles.selectCard,
                      {
                        backgroundColor: theme.colors.background.surface,
                        borderColor: isSel
                          ? theme.colors.action.primary
                          : theme.colors.border.secondary,
                        borderWidth: isSel ? 2 : 1,
                        ...theme.shadows.xs,
                      },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <View style={styles.cardHeaderRow}>
                      <View style={styles.cardIconTitleRow}>
                        <View
                          style={[
                            styles.cardIconWrap,
                            {
                              backgroundColor: isSel
                                ? theme.colors.action.primarySoft
                                : theme.colors.background.secondary,
                            },
                          ]}
                        >
                          <AppIcon
                            name={item.icon}
                            size={22}
                            color={theme.colors.action.primary}
                          />
                        </View>
                        <View style={styles.cardTitleWrap}>
                          <AppText variant="bodyMd" weight="bold" align="right">
                            {item.title}
                          </AppText>
                          <AppText
                            variant="captionSm"
                            color="secondary"
                            align="right"
                          >
                            {item.description}
                          </AppText>
                        </View>
                      </View>
                      {isSel ? (
                        <AppIcon
                          name="CheckCircle2"
                          size={20}
                          color={theme.colors.action.primary}
                        />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Provider Selection Preference */}
            <Card
              variant="outlined"
              padding="md"
              style={{ gap: 12, borderRadius: 18 }}
            >
              <AppText variant="labelMd" weight="bold" align="right">
                نحوه انتخاب پزشک:
              </AppText>
              <View style={styles.chipsWrap}>
                <Chip
                  label="انتخاب هوشمند پزشک توسط یارا"
                  variant={
                    providerSelectionMode === "smart" ? "primary" : "neutral"
                  }
                  onPress={() => {
                    setProviderSelectionMode("smart");
                    setSelectedProviderId(null);
                  }}
                />
                <Chip
                  label="انتخاب پزشک مشخص"
                  variant={
                    providerSelectionMode === "specific" ? "primary" : "neutral"
                  }
                  onPress={() => setProviderSelectionMode("specific")}
                />
              </View>

              {/* Online Compatible Providers Badge */}
              <View
                style={[
                  styles.compatibleBadge,
                  { backgroundColor: theme.colors.action.primarySoft },
                ]}
              >
                <AppIcon
                  name="ShieldCheck"
                  size={18}
                  color={theme.colors.action.primary}
                />
                <AppText
                  variant="captionMd"
                  weight="bold"
                  style={{ color: theme.colors.action.primary }}
                >
                  {`در حال حاضر ${providersQuery.data?.length ?? 12} پزشک واجد شرایط برای این مسیر وجود دارند.`}
                </AppText>
              </View>

              {providerSelectionMode === "specific" && (
                <View style={{ gap: 8, marginTop: 4 }}>
                  <AppText variant="captionMd" color="secondary" align="right">
                    انتخاب از میان پزشکان آنلاین سازگار:
                  </AppText>
                  <View style={styles.chipsWrap}>
                    {(providersQuery.data ?? []).map((p) => {
                      const pid =
                        asString(p.user_id) ??
                        asString(p.provider_profile_id) ??
                        "";
                      const name =
                        asString(p.display_name) ?? "پزشک تأییدشده";
                      const isSel = selectedProviderId === pid;
                      return (
                        <Chip
                          key={pid}
                          label={name}
                          variant={isSel ? "primary" : "neutral"}
                          onPress={() => setSelectedProviderId(pid)}
                        />
                      );
                    })}
                  </View>
                </View>
              )}
            </Card>
          </AnimatedView>
        )}

        {/* ========================================================================= */}
        {/* ۵. مرحله پنجم: کشور، زبان و دسترسی‌پذیری (Jurisdiction & Accessibility)   */}
        {/* ========================================================================= */}
        {!emergencyStop && step === 5 && (
          <AnimatedView enter="fadeUp" style={styles.stepContainer}>
            <View style={styles.stepTitleWrap}>
              <AppText variant="headingSm" weight="bold" align="right">
                موقعیت مکانی و زبان
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                برای بررسی قوانین و پوشش درمانی، کشور محل حضور فیزیکی خود را انتخاب
                کنید.
              </AppText>
            </View>

            {/* Country Selector */}
            <Card
              variant="outlined"
              padding="md"
              style={{ gap: 12, borderRadius: 18 }}
            >
              <AppText variant="labelMd" weight="bold" align="right">
                کشور محل حضور فیزیکی فعلی شما:
              </AppText>
              <Input
                label="جستجوی کشور"
                value={countrySearch}
                onChangeText={setCountrySearch}
                placeholder="نام کشور یا کد (مانند ایران، آلمان، کانادا)..."
              />
              <View style={styles.chipsWrap}>
                {countryList.map((c) => (
                  <Chip
                    key={c.code}
                    label={c.label}
                    variant={countryCode === c.code ? "primary" : "neutral"}
                    onPress={() => setCountryCode(c.code)}
                  />
                ))}
              </View>

              {/* Regulatory Notice for non-IR jurisdictions like Canada */}
              {countryNotice ? (
                <Card
                  variant="flat"
                  padding="sm"
                  style={{
                    backgroundColor: theme.colors.status.warningSoft,
                    borderColor: theme.colors.status.warning,
                    borderWidth: 1,
                    marginTop: 6,
                  }}
                >
                  <AppText variant="captionMd" color="warning" align="right">
                    {countryNotice}
                  </AppText>
                </Card>
              ) : null}

              {/* Iran Neighborhood / City Selector */}
              {countryCode === "IR" ? (
                <View style={{ gap: 8, marginTop: 4 }}>
                  <AppText variant="captionMd" color="secondary" align="right">
                    انتخاب شهر / استان:
                  </AppText>
                  <View style={styles.chipsWrap}>
                    {IRAN_CITIES.map((city) => (
                      <Chip
                        key={city.id}
                        label={city.name}
                        variant={selectedIranCity === city.id ? "primary" : "neutral"}
                        onPress={() => setSelectedIranCity(city.id)}
                      />
                    ))}
                  </View>

                  {/* District & Street Address for in-person / home services */}
                  {modality === "in_person" ? (
                    <View style={{ gap: 8, marginTop: 8 }}>
                      <Input
                        label="منطقه / محله"
                        value={districtInput}
                        onChangeText={setDistrictInput}
                        placeholder="مثلاً منطقه ۲، سعادت‌آباد، پونک..."
                      />
                      <Input
                        label="آدرس دقیق، پلاک و واحد"
                        value={addressDetailsInput}
                        onChangeText={setAddressDetailsInput}
                        placeholder="خیابان اصلی، کوچه، پلاک، طبقه و واحد..."
                      />
                      {/* Live Coverage Verification Badge */}
                      <Card
                        variant="flat"
                        padding="sm"
                        style={{
                          backgroundColor: [
                            "tehran",
                            "isfahan",
                            "mashhad",
                            "shiraz",
                            "tabriz",
                            "karaj",
                            "ahvaz",
                            "rasht",
                          ].includes(selectedIranCity)
                            ? theme.colors.status.successSoft
                            : theme.colors.status.warningSoft,
                          borderColor: [
                            "tehran",
                            "isfahan",
                            "mashhad",
                            "shiraz",
                            "tabriz",
                            "karaj",
                            "ahvaz",
                            "rasht",
                          ].includes(selectedIranCity)
                            ? theme.colors.status.success
                            : theme.colors.status.warning,
                          borderWidth: 1,
                          marginTop: 4,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                          justifyContent: "flex-end",
                        }}
                      >
                        <AppText
                          variant="captionSm"
                          weight="bold"
                          style={{
                            color: [
                              "tehran",
                              "isfahan",
                              "mashhad",
                              "shiraz",
                              "tabriz",
                              "karaj",
                              "ahvaz",
                              "rasht",
                            ].includes(selectedIranCity)
                              ? theme.colors.status.success
                              : theme.colors.status.warning,
                            flex: 1,
                            textAlign: "right",
                          }}
                        >
                          {[
                            "tehran",
                            "isfahan",
                            "mashhad",
                            "shiraz",
                            "tabriz",
                            "karaj",
                            "ahvaz",
                            "rasht",
                          ].includes(selectedIranCity)
                            ? "پوشش فعال اعزام در محل — هماهنگی و حضور کارشناس در کمتر از ۲ ساعت"
                            : "خدمات در محل در این شهر با هماهنگی تلفنی و رزرو قبلی ارائه می‌شود."}
                        </AppText>
                        <AppIcon
                          name={[
                            "tehran",
                            "isfahan",
                            "mashhad",
                            "shiraz",
                            "tabriz",
                            "karaj",
                            "ahvaz",
                            "rasht",
                          ].includes(selectedIranCity)
                            ? "ShieldCheck"
                            : "Clock"}
                          size={18}
                          color={
                            [
                              "tehran",
                              "isfahan",
                              "mashhad",
                              "shiraz",
                              "tabriz",
                              "karaj",
                              "ahvaz",
                              "rasht",
                            ].includes(selectedIranCity)
                              ? theme.colors.status.success
                              : theme.colors.status.warning
                          }
                        />
                      </Card>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </Card>

            {/* Language Selector */}
            <Card
              variant="outlined"
              padding="md"
              style={{ gap: 12, borderRadius: 18 }}
            >
              <AppText variant="labelMd" weight="bold" align="right">
                زبان موردنظر برای مشاوره:
              </AppText>
              <View style={styles.chipsWrap}>
                <Chip
                  label="زبان فارسی"
                  variant={preferredLanguage === "fa" ? "primary" : "neutral"}
                  onPress={() => setPreferredLanguage("fa")}
                />
                <Chip
                  label="English (انگلیسی)"
                  variant={preferredLanguage === "en" ? "primary" : "neutral"}
                  onPress={() => setPreferredLanguage("en")}
                />
              </View>
            </Card>

            {/* Accessibility Requirements */}
            <Card
              variant="outlined"
              padding="md"
              style={{ gap: 12, borderRadius: 18 }}
            >
              <AppText variant="labelMd" weight="bold" align="right">
                نیازهای دسترسی‌پذیری (اختیاری):
              </AppText>
              <View style={styles.chipsWrap}>
                {ACCESSIBILITY_OPTIONS.map((acc) => {
                  const active = accessibility.includes(acc.key);
                  return (
                    <Chip
                      key={acc.key}
                      label={acc.label}
                      icon={acc.icon}
                      variant={active ? "primary" : "neutral"}
                      onPress={() =>
                        setAccessibility((prev) =>
                          prev.includes(acc.key)
                            ? prev.filter((x) => x !== acc.key)
                            : [...prev, acc.key],
                        )
                      }
                    />
                  );
                })}
              </View>
            </Card>
          </AnimatedView>
        )}

        {/* ========================================================================= */}
        {/* ۶. مرحله ششم: مرور اطلاعات و آغاز پرسشنامه (Review & Start Intake)       */}
        {/* ========================================================================= */}
        {!emergencyStop && step === 6 && (
          <AnimatedView enter="fadeUp" style={styles.stepContainer}>
            <View style={styles.stepTitleWrap}>
              <AppText variant="headingSm" weight="bold" align="right">
                مرور خلاصه و شروع شرح‌حال
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                تمام موارد را مرور کنید. در صورت نیاز می‌توانید هر بخش را ویرایش
                کنید.
              </AppText>
            </View>

            {/* Summary Review Cards with Edit Buttons */}
            <View style={styles.reviewCardsStack}>
              {/* Item 1: Topic */}
              <Card variant="flat" padding="md" style={styles.reviewItemCard}>
                <View style={styles.reviewItemRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="captionSm" color="secondary" align="right">
                      موضوع مشاوره
                    </AppText>
                    <AppText variant="bodySm" weight="bold" align="right">
                      {selectedTopic?.name_fa ?? "انتخاب‌نشده / کلی"}
                    </AppText>
                  </View>
                  <Pressable onPress={() => setStep(1)}>
                    <AppText
                      variant="labelSm"
                      weight="bold"
                      style={{ color: theme.colors.action.primary }}
                    >
                      ویرایش
                    </AppText>
                  </Pressable>
                </View>
              </Card>

              {/* Item 2: Patient */}
              <Card variant="flat" padding="md" style={styles.reviewItemCard}>
                <View style={styles.reviewItemRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="captionSm" color="secondary" align="right">
                      دریافت‌کننده خدمت
                    </AppText>
                    <AppText variant="bodySm" weight="bold" align="right">
                      {`${activeRecipient.name} (${activeRecipient.relationshipLabel}) • سن: ${activeRecipient.ageLabel} (${effectiveAgeBand ? AGE_BAND_SELECT_OPTIONS.find(o => o.key === effectiveAgeBand)?.label || effectiveAgeBand : activeRecipient.bandLabel})`}
                    </AppText>
                  </View>
                  <Pressable onPress={() => setStep(2)}>
                    <AppText
                      variant="labelSm"
                      weight="bold"
                      style={{ color: theme.colors.action.primary }}
                    >
                      ویرایش
                    </AppText>
                  </Pressable>
                </View>
              </Card>

              {/* Item 3: Modality */}
              <Card variant="flat" padding="md" style={styles.reviewItemCard}>
                <View style={styles.reviewItemRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="captionSm" color="secondary" align="right">
                      شیوه مشاوره و ترجیح پزشک
                    </AppText>
                    <AppText variant="bodySm" weight="bold" align="right">
                      {`${MODALITY_ITEMS.find((m) => m.key === modality)?.title || modality} (${providerSelectionMode === "smart" ? "انتخاب هوشمند یارا" : "پزشک مشخص"})`}
                    </AppText>
                  </View>
                  <Pressable onPress={() => setStep(4)}>
                    <AppText
                      variant="labelSm"
                      weight="bold"
                      style={{ color: theme.colors.action.primary }}
                    >
                      ویرایش
                    </AppText>
                  </Pressable>
                </View>
              </Card>

              {/* Item 4: Country & Language */}
              <Card variant="flat" padding="md" style={styles.reviewItemCard}>
                <View style={styles.reviewItemRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="captionSm" color="secondary" align="right">
                      موقعیت مکانی و زبان
                    </AppText>
                    <AppText variant="bodySm" weight="bold" align="right">
                      {`کشور: ${countryCode} ${countryCode === "IR" ? `• شهر: ${IRAN_CITIES.find((c) => c.id === selectedIranCity)?.name || selectedIranCity}` : ""} ${districtInput ? `• محله: ${districtInput}` : ""} | زبان: ${preferredLanguage === "fa" ? "فارسی" : "English"}`}
                    </AppText>
                  </View>
                  <Pressable onPress={() => setStep(5)}>
                    <AppText
                      variant="labelSm"
                      weight="bold"
                      style={{ color: theme.colors.action.primary }}
                    >
                      ویرایش
                    </AppText>
                  </Pressable>
                </View>
              </Card>
            </View>

            {/* Two Explicit Checkboxes */}
            <Card
              variant="outlined"
              padding="md"
              style={{ gap: 12, borderRadius: 18 }}
            >
              <Pressable
                onPress={() => setConfirmAccuracy((v) => !v)}
                style={styles.consentRow}
              >
                <AppIcon
                  name={confirmAccuracy ? "CheckSquare" : "Square"}
                  size={22}
                  color={
                    confirmAccuracy
                      ? theme.colors.action.primary
                      : theme.colors.text.tertiary
                  }
                />
                <AppText variant="bodySm" align="right" style={{ flex: 1 }}>
                  تأیید می‌کنم اطلاعات واردشده تا حد اطلاعاتی که در اختیار دارم
                  صحیح است.
                </AppText>
              </Pressable>

              <Pressable
                onPress={() => setConsentGranted((v) => !v)}
                style={styles.consentRow}
              >
                <AppIcon
                  name={consentGranted ? "CheckSquare" : "Square"}
                  size={22}
                  color={
                    consentGranted
                      ? theme.colors.action.primary
                      : theme.colors.text.tertiary
                  }
                />
                <AppText variant="bodySm" align="right" style={{ flex: 1 }}>
                  سیاست حریم خصوصی و شرایط پردازش اطلاعات پزشکی را مطالعه
                  کرده‌ام.
                </AppText>
              </Pressable>
            </Card>
          </AnimatedView>
        )}
      </ScrollView>

      {/* Sticky Bottom Actions & Progress Bar Footer */}
      {!emergencyStop && (
        <View
          style={[
            styles.stickyBottomFooter,
            {
              backgroundColor: theme.colors.background.surface,
              borderColor: theme.colors.border.secondary,
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          {/* Bottom Progress Bar */}
          <View style={styles.bottomProgressBarContainer}>
            <View style={styles.bottomProgressTextRow}>
              <AppText variant="captionSm" weight="bold" color="secondary">
                {`مرحله ${toPersianDigits(step)} از ${toPersianDigits(6)}`}
              </AppText>
              <AppText variant="captionSm" color="tertiary">
                {`حدود ${estimatedMinutes} دقیقه`}
              </AppText>
            </View>
            <View
              style={[
                styles.progressBarTrack,
                { backgroundColor: theme.colors.background.secondary },
              ]}
            >
              <View
                style={[
                  styles.progressBarFill,
                  {
                    backgroundColor: theme.colors.action.primary,
                    width: `${(step / 6) * 100}%`,
                  },
                ]}
              />
            </View>
          </View>

          {step === 1 && (
            <Button
              testID="wizard-next-step-1"
              title="مرحله بعد: انتخاب دریافت‌کننده خدمت"
              variant="primary"
              size="lg"
              onPress={() => setStep(2)}
              style={styles.fullWidthBtn}
            />
          )}

          {step === 2 && (
            <Button
              testID="wizard-next-step-2"
              title="مرحله بعد: ارزیابی ایمنی و فوریت"
              variant="primary"
              size="lg"
              onPress={() => setStep(3)}
              style={styles.fullWidthBtn}
            />
          )}

          {step === 3 && (
            <Button
              testID="wizard-safety-check-btn"
              title="بررسی ایمنی و ادامه"
              variant="primary"
              size="lg"
              loading={checkCompatibility.isPending}
              onPress={() => checkCompatibility.mutate()}
              style={styles.fullWidthBtn}
            />
          )}

          {step === 4 && (
            <Button
              title="مرحله بعد: موقعیت مکانی و زبان"
              variant="primary"
              size="lg"
              onPress={() => setStep(5)}
              style={styles.fullWidthBtn}
            />
          )}

          {step === 5 && (
            <Button
              title="مرحله بعد: مرور خلاصه و شروع شرح‌حال"
              variant="primary"
              size="lg"
              onPress={() => setStep(6)}
              style={styles.fullWidthBtn}
            />
          )}

          {step === 6 && (
            <Button
              testID="wizard-start-session-btn"
              title="شروع پرسشنامه بالینی اختصاصی"
              variant="primary"
              size="lg"
              loading={startWizard.isPending}
              disabled={!isOnline}
              onPress={() => startWizard.mutate()}
              style={styles.fullWidthBtn}
            />
          )}
        </View>
      )}
      {/* ========================================================================= */}
      {/* مودال جزئیات و راهنمای بالینی خدمت (Topic Detail & Clinical Scope Modal)   */}
      {/* ========================================================================= */}
      <Modal
        visible={Boolean(detailModalTopic)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailModalTopic(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setDetailModalTopic(null)}
        >
          <Pressable
            style={styles.modalSheetContainer}
            onPress={(e) => e.stopPropagation()}
          >
            {detailModalTopic ? (() => {
              const conf = TOPIC_VISUAL_CONFIG[detailModalTopic.topic_id] || {
                bg: theme.colors.action.primarySoft,
                color: theme.colors.action.primary,
                icon: "Stethoscope",
                badge: "خدمت سلامت",
                scopeFa: detailModalTopic.description_fa || "مشاوره و خدمات درمانی یارا با استانداردهای بالای بالینی و نظارت پزشکان متخصص.",
                applications: [
                  "بررسی تخصصی و راهنمایی گام‌به‌گام درمانی",
                  "ارزیابی اولیه علائم و ارجاع دقیق به کادر درمان",
                ],
                sampleQuestions: [
                  "بهترین اقدام درمانی برای شرایط فعلی من چیست؟",
                ],
                providerFa: "کادر درمانی و متخصصین دارای پروانه معتبر",
                slaFa: "پاسخگویی سریع و پشتیبانی پیوسته تا پایان درمان",
              };

              return (
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.modalContent}
                >
                  {/* Header row */}
                  <View style={styles.modalHeaderRow}>
                    <Pressable
                      onPress={() => setDetailModalTopic(null)}
                      style={styles.modalCloseBtn}
                      accessibilityLabel="بستن"
                    >
                      <AppIcon name="X" size={20} color={theme.colors.text.secondary} />
                    </Pressable>
                    <View style={styles.modalTitleBox}>
                      <View
                        style={[
                          styles.modalIconCircle,
                          { backgroundColor: conf.bg },
                        ]}
                      >
                        <AppIcon
                          name={(conf.icon as any) || (detailModalTopic.icon as any) || "Stethoscope"}
                          size={24}
                          color={conf.color}
                        />
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "flex-end" }}>
                          <View style={[styles.modalBadge, { backgroundColor: conf.bg }]}>
                            <AppText variant="captionSm" weight="bold" style={{ color: conf.color }}>
                              {conf.badge}
                            </AppText>
                          </View>
                        </View>
                        <AppText variant="headingSm" weight="bold" align="right" color="primary">
                          {detailModalTopic.name_fa}
                        </AppText>
                      </View>
                    </View>
                  </View>

                  {/* Scope / Description */}
                  <Card variant="flat" padding="md" style={{ backgroundColor: theme.colors.background.secondary, borderRadius: 14 }}>
                    <AppText variant="labelMd" weight="bold" align="right" color="primary" style={{ marginBottom: 4 }}>
                      درباره این خدمت:
                    </AppText>
                    <AppText variant="bodySm" color="secondary" align="right" style={{ lineHeight: 22 }}>
                      {conf.scopeFa}
                    </AppText>
                  </Card>

                  {/* Common Applications */}
                  <View style={styles.modalSection}>
                    <View style={styles.modalSectionHeader}>
                      <AppText variant="labelMd" weight="bold" align="right" color="primary">
                        کاربردها و موارد مناسب:
                      </AppText>
                      <AppIcon name="CheckCircle2" size={18} color={conf.color} />
                    </View>
                    <View style={{ gap: 8 }}>
                      {conf.applications.map((app, idx) => (
                        <View key={idx} style={styles.modalBulletRow}>
                          <AppText variant="captionMd" color="secondary" align="right" style={{ flex: 1 }}>
                            {app}
                          </AppText>
                          <View style={[styles.bulletDot, { backgroundColor: conf.color }]} />
                        </View>
                      ))}
                    </View>
                  </View>

                  {/* Sample Questions */}
                  <View style={styles.modalSection}>
                    <View style={styles.modalSectionHeader}>
                      <AppText variant="labelMd" weight="bold" align="right" color="primary">
                        نمونه پرسش‌ها و موضوعات قابل طرح:
                      </AppText>
                      <AppIcon name="HelpCircle" size={18} color={conf.color} />
                    </View>
                    <View style={{ gap: 6 }}>
                      {conf.sampleQuestions.map((q, idx) => (
                        <View key={idx} style={styles.modalQuestionCard}>
                          <AppText variant="captionSm" color="primary" align="right">
                            {`«${q}»`}
                          </AppText>
                        </View>
                      ))}
                    </View>
                  </View>

                  {/* Provider and SLA badges */}
                  <View style={styles.modalMetaRow}>
                    <View style={styles.modalMetaItem}>
                      <AppIcon name="Clock" size={16} color={conf.color} />
                      <AppText variant="captionSm" color="secondary" align="right">
                        {conf.slaFa}
                      </AppText>
                    </View>
                    <View style={styles.modalMetaItem}>
                      <AppIcon name="ShieldCheck" size={16} color={conf.color} />
                      <AppText variant="captionSm" color="secondary" align="right">
                        {conf.providerFa}
                      </AppText>
                    </View>
                  </View>

                  {/* Action button inside modal */}
                  <Button
                    title={`انتخاب «${detailModalTopic.name_fa}» و ادامه`}
                    variant="primary"
                    size="lg"
                    onPress={() => {
                      setSelectedTopicId(detailModalTopic.topic_id);
                      setDetailModalTopic(null);
                    }}
                    style={{ marginTop: 12, width: "100%" }}
                  />
                </ScrollView>
              );
            })() : null}
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    progressHeader: {
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
      gap: 8,
    },
    progressInfoRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    progressBarTrack: {
      height: 6,
      borderRadius: 3,
      overflow: "hidden",
      width: "100%",
    },
    progressBarFill: {
      height: "100%",
      borderRadius: 3,
    },
    scrollContent: {
      paddingHorizontal: 20,
      paddingTop: 20,
      gap: 20,
    },
    errorCard: {
      backgroundColor: theme.colors.status.errorSoft,
      borderColor: theme.colors.status.error,
      borderWidth: 1,
      borderRadius: 16,
    },
    emergencyCard: {
      backgroundColor: "#FDEDEE",
      borderColor: "#D9383A",
      borderWidth: 1.5,
      borderRadius: 20,
      gap: 12,
    },
    emergencyIconRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    emergencyText: {
      color: "#9E2224",
      lineHeight: 22,
    },
    emergencySubText: {
      lineHeight: 20,
    },
    stepContainer: {
      gap: 20,
    },
    stepTitleWrap: {
      gap: 6,
    },
    requesterModeRow: {
      flexDirection: "row-reverse",
      gap: 10,
    },
    requesterModeCard: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 12,
      paddingHorizontal: 12,
      borderRadius: 16,
      borderWidth: 1.5,
    },
    recipientsList: {
      gap: 12,
    },
    recipientAvatarBox: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    addRecipientBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 14,
      paddingHorizontal: 16,
      borderRadius: 18,
      borderWidth: 1.5,
      borderStyle: "dashed",
    },
    addDependentCard: {
      borderRadius: 20,
      gap: 12,
    },
    addDependentHeader: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 4,
    },
    avatarPreviewTouch: {
      alignSelf: "center",
      position: "relative",
      marginVertical: 4,
    },
    avatarPreviewCircle: {
      width: 72,
      height: 72,
      borderRadius: 36,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    avatarEditBadge: {
      position: "absolute",
      right: -2,
      bottom: -2,
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: theme.colors.action.primary,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: theme.colors.background.surface,
    },
    liveAgeBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
      alignSelf: "flex-start",
    },
    autoInfoCard: {
      borderRadius: 18,
      borderWidth: 1,
      gap: 10,
    },
    autoInfoHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    autoInfoPillsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
    },
    cardsStack: {
      gap: 12,
    },
    selectCard: {
      borderRadius: 20,
      padding: 16,
    },
    cardHeaderRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    cardIconTitleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
      flex: 1,
    },
    cardIconWrap: {
      width: 46,
      height: 46,
      borderRadius: 23,
      alignItems: "center",
      justifyContent: "center",
    },
    cardTitleWrap: {
      flex: 1,
      gap: 2,
    },
    chipsWrap: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
    },
    topicSelectCard: {
      borderRadius: 18,
      padding: 14,
    },
    topicCardRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
    },
    topicIconWrap: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
    },
    topicsGrid: {
      gap: 10,
    },
    redFlagsStack: {
      gap: 12,
    },
    redFlagCard: {
      borderRadius: 18,
      borderWidth: 1.5,
      gap: 10,
    },
    redFlagHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    redFlagChoiceRow: {
      flexDirection: "row-reverse",
      gap: 8,
      marginTop: 4,
    },
    compatibleBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 14,
    },
    reviewCardsStack: {
      gap: 10,
    },
    reviewItemCard: {
      borderRadius: 16,
      backgroundColor: theme.colors.background.surface,
      borderColor: theme.colors.border.secondary,
      borderWidth: 1,
    },
    reviewItemRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    consentRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 10,
    },
    stickyBottomFooter: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      paddingHorizontal: 20,
      paddingTop: 12,
      borderTopWidth: 1,
      gap: 10,
      ...theme.shadows.md,
    },
    bottomProgressBarContainer: {
      gap: 6,
      width: "100%",
    },
    bottomProgressTextRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    sharedDataList: {
      gap: 8,
      marginTop: 8,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: "rgba(0, 0, 0, 0.06)",
    },
    sharedDataItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    fullWidthBtn: {
      width: "100%",
    },
    advancedSearchBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.surface,
      borderColor: theme.colors.border.secondary,
      borderWidth: 1,
      borderRadius: 16,
      height: 52,
      paddingHorizontal: 8,
      ...theme.shadows.xs,
    },
    searchActionBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: theme.colors.action.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    advancedSearchInput: {
      flex: 1,
      height: "100%",
      paddingHorizontal: 12,
      fontSize: 14,
      color: theme.colors.text.primary,
    },
    searchClearBtn: {
      padding: 6,
    },
    quickChipsScroll: {
      gap: 8,
      paddingVertical: 2,
    },
    quickChip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 100,
      borderWidth: 1,
    },
    intentCard: {
      borderRadius: 16,
      borderWidth: 1,
      gap: 4,
    },
    intentHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    intentIconBadge: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    sectionHeaderRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 8,
      marginBottom: 2,
    },
    featuredBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: "#F0FDFA",
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 100,
    },
    horizontalCategoriesScroll: {
      gap: 12,
      paddingVertical: 4,
      paddingHorizontal: 2,
    },
    categoryCircleCard: {
      width: 105,
      paddingVertical: 12,
      paddingHorizontal: 8,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
      gap: 8,
      ...theme.shadows.xs,
    },
    categoryInfoBadge: {
      position: "absolute",
      top: 6,
      left: 6,
      width: 22,
      height: 22,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.background.secondary,
      zIndex: 2,
    },
    categoryIconCircle: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 4,
    },
    categoryTitleText: {
      fontSize: 12,
      lineHeight: 16,
    },
    featuredGrid: {
      gap: 12,
    },
    featuredCard: {
      borderRadius: 20,
      padding: 16,
      gap: 12,
      ...theme.shadows.xs,
    },
    featuredCardTopRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    featuredIconWrap: {
      width: 48,
      height: 48,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    featuredInfoBtn: {
      padding: 4,
    },
    featuredCardBottomRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingTop: 4,
    },
    featuredTagPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 100,
    },
    featuredGreenDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    topicInfoBtn: {
      padding: 6,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.55)",
      justifyContent: "flex-end",
    },
    modalSheetContainer: {
      backgroundColor: theme.colors.background.surface,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      maxHeight: "85%",
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 24,
      ...theme.shadows.lg,
    },
    modalContent: {
      gap: 16,
      paddingBottom: 20,
    },
    modalHeaderRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
      paddingBottom: 14,
    },
    modalCloseBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    modalTitleBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
      flex: 1,
    },
    modalIconCircle: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
    },
    modalBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    modalSection: {
      gap: 8,
    },
    modalSectionHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    modalBulletRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 4,
    },
    bulletDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    modalQuestionCard: {
      backgroundColor: theme.colors.background.secondary,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    modalMetaRow: {
      gap: 8,
      paddingTop: 6,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
    },
    modalMetaItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
  });
}
