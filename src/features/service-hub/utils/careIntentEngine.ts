/**
 * Intelligent Natural Language Care Intent & Medical Semantic Search Engine
 *
 * Provides deep Persian health text normalization, typo-tolerance (Levenshtein),
 * symptom-to-specialty clinical taxonomy mapping, entity extraction (recipient, modality, urgency),
 * and dynamic multi-category ambiguity resolution.
 */

export type CareIntentMatch = {
  title: string;
  description: string;
  category: string;
  topicId?: string;
  modality?: string;
  recipientHint?: string;
  confidence: "high" | "medium" | "low";
  score?: number;
};

export type CareIntentAlternative = {
  title: string;
  description: string;
  topicId?: string;
  category: string;
};

export type CareIntentResult = {
  query: string;
  primaryIntent: CareIntentMatch;
  alternatives: CareIntentAlternative[];
  extractedDetails: {
    recipient?: string;
    modality?: string;
    urgency?: string;
  };
};

/**
 * 1. Persian Text Normalization & Cleaning
 */
export function normalizePersianText(text: string): string {
  if (!text) return "";
  return text
    .trim()
    .toLowerCase()
    .replace(/[\u200c\u200b\u200e\u200f\uFEFF]/g, " ") // Replace half-spaces & zero-width chars with space
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/[ة]/g, "ه")
    .replace(/[ؤإأآ]/g, "ا")
    .replace(/[ئ]/g, "ی")
    .replace(/[\u064B-\u065F]/g, "") // Remove Arabic diacritics (fatha, tanwin, etc.)
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 1776)) // Arabic digits
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 1776)) // Persian digits
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, " ") // Clean punctuation
    .replace(/\s+/g, " ")
    .trim();
}

const PERSIAN_COMMON_VERBS = new Set([
  "دارم", "داری", "دارد", "داریم", "دارید", "دارند",
  "داشتم", "داشتی", "داشت", "داشتیم", "داشتید", "داشتند",
  "هستم", "هستی", "هست", "هستیم", "هستید", "هستند",
  "بودم", "بودی", "بود", "بودیم", "بودید", "بودند",
  "شدم", "شدی", "شد", "شدیم", "شدید", "شدند",
  "میخوام", "میخواهم", "میخواهیم", "میخواستم",
  "کنید", "کنم", "کنی", "کند", "کنیم", "کنند",
  "کمک", "کمکم", "مشکل", "مشکلی", "برای", "واسه", "روی", "توی", "داخل"
]);

/**
 * 2. Stemming and light suffix removal for Persian words
 */
function getWordStems(word: string): string[] {
  if (PERSIAN_COMMON_VERBS.has(word)) return [word];
  const stems = [word];
  const suffixes = [
    "ها", "های", "هایم", "هایت", "هایش", "مان", "تان", "شان",
    "ام", "ات", "اش", "یم", "ید", "ند", "تر", "ترین",
    "یی", "گی", "ای", "ی"
  ];
  for (const suf of suffixes) {
    if (word.endsWith(suf) && word.length > suf.length + 2) {
      const stem = word.slice(0, -suf.length);
      if (!PERSIAN_COMMON_VERBS.has(stem)) {
        stems.push(stem);
      }
    }
  }
  return stems;
}

/**
 * 3. Levenshtein Distance for Typo Tolerance
 */
function levenshteinDistance(a: string, b: string): number {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  if (a === b) return 0;

  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          matrix[i][j - 1] + 1,     // insertion
          matrix[i - 1][j] + 1      // deletion
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

/**
 * Clinical Topics Knowledge Base (KB)
 */
type TopicDefinition = {
  id: string;
  category: string;
  title: string;
  description: string;
  defaultModality?: string;
  keywords: string[];
  symptoms: string[];
  relatedCategories?: string[];
};

const CLINICAL_KB: TopicDefinition[] = [
  // --- A. Doctor Specialties ---
  {
    id: "doctor_cardiology",
    category: "پزشک متخصص قلب و عروق",
    title: "مشاوره با متخصص قلب و عروق",
    description: "بررسی علائم قلبی، تپش قلب، درد قفسه سینه، فشار خون و نوار قلب.",
    keywords: ["قلب", "عروق", "تپش", "تاکی کاردی", "اریتمی", "فشار بالا", "اکو", "انژیو", "رگ", "گرفتگی رگ", "سکته قلبی"],
    symptoms: ["درد سینه", "درد قفسه سینه", "سوزش قلب", "تپش شدید", "تنگی نفس در فعالیت", "درد بازوی چپ", "سرگیجه با افت فشار"],
  },
  {
    id: "doctor_gastroenterology",
    category: "پزشک متخصص گوارش و کبد",
    title: "مشاوره با متخصص گوارش و کبد",
    description: "تشخیص و درمان مشکلات معده، روده، کبد چرب، ریفلاکس و دردهای شکمی.",
    keywords: ["معده", "گوارش", "کبد", "کبد چرب", "ریفلاکس", "رفلاکس", "هلیکوباکتر", "سوزش معده", "نفخ", "اندوسکوپی", "کولونوسکوپی", "روده", "هموروئید", "بواسیر", "شقاق"],
    symptoms: ["دل درد", "دل پیچه", "سوزش سر دل", "ترش کردن", "اسهال", "یبوست", "تهوع", "استفراغ", "خون در مدفوع", "ورم شکم"],
  },
  {
    id: "doctor_pediatrics",
    category: "پزشک متخصص اطفال و کودکان",
    title: "مشاوره با متخصص کودکان و نوزادان",
    description: "مراقبت‌های دوره‌ای، رشد کودک، تب و بیماری‌های شایع نوزادان و اطفال.",
    keywords: ["اطفال", "کودک", "نوزاد", "بچه", "کودکان", "واکسن", "ختنه", "شیرخوار", "رشد کودک", "متخصص اطفال"],
    symptoms: ["تب کودک", "اسهال کودک", "دل درد کودک", "بی قراری نوزاد", "گریه مدام نوزاد", "شیر نخوردن", "دندان درآوردن", "زردی نوزاد"],
  },
  {
    id: "doctor_gynecology",
    category: "پزشک متخصص زنان و زایمان",
    title: "مشاوره با متخصص زنان، زایمان و نازایی",
    description: "مشاوره بارداری، بررسی اختلالات قاعدگی، عفونت‌ها، کیست و مراقبت‌های بانوان.",
    keywords: ["زنان", "زایمان", "بارداری", "پریود", "قاعدگی", "تخمدان", "کیست", "پاپ اسمیر", "سزارین", "سونوگرافی جنین", "یائسگی", "نازایی", "جلوگیری", "pcos"],
    symptoms: ["تاخیر پریود", "پریود نامنظم", "درد شدید قاعدگی", "عفونت واژن", "سوزش واژن", "خونریزی غیرعادی", "حالت تهوع بارداری", "ترشحات غیرطبیعی"],
  },
  {
    id: "doctor_orthopedics",
    category: "پزشک متخصص ارتوپدی و مفاصل",
    title: "مشاوره با متخصص ارتوپدی و ستون فقرات",
    description: "ارزیابی دردهای عضلانی-اسکلتی، مفاصل، دیسک کمر، زانو و شکستگی‌ها.",
    keywords: ["ارتوپد", "ارتوپدی", "استخوان", "مفصل", "مفاصل", "شکستگی", "دررفتگی", "دیسک کمر", "سیاتیک", "مینیسک", "رباط صلیبی", "ارتروز", "پوکی استخوان", "خار پاشنه"],
    symptoms: ["کمر درد", "زانو درد", "گردن درد", "پا درد", "خشکی مفاصل", "درد شانه", "پیچ خوردگی مچ", "تیر کشیدن پا"],
  },
  {
    id: "doctor_dermatology",
    category: "پزشک متخصص پوست، مو و زیبایی",
    title: "مشاوره با متخصص پوست و مو",
    description: "تشخیص و درمان آکنه، اگزما، ریزش مو، حساسیت‌های پوستی و ضایعات.",
    keywords: ["پوست", "مو", "زیبایی", "جوش", "اکنه", "ریزش مو", "اگزما", "کهیر", "پسوریازیس", "زگیل", "تبخال", "کچلی", "شوره", "کاشت مو", "قارچ پوستی"],
    symptoms: ["خارش پوست", "قرمزی پوست", "ریزش شدید مو", "لکه پوستی", "تاول", "پوسته پوسته شدن سر", "خشکی شدید پوست"],
  },
  {
    id: "doctor_ent",
    category: "پزشک متخصص گوش، حلق و بینی",
    title: "مشاوره با متخصص گوش، حلق و بینی (ENT)",
    description: "درمان سینوزیت، عفونت گوش، لوزه، مشکلات تنفسی بینی و گرفتگی صدا.",
    keywords: ["گوش", "حلق", "بینی", "لوزه", "سینوزیت", "شنوایی", "پولیپ", "انحراف بینی", "شستشوی گوش", "خلط گلو"],
    symptoms: ["گلو درد", "گوش درد", "گرفتگی بینی", "وزوز گوش", "کاهش شنوایی", "سرگیجه", "گرفتگی صدا", "چرک گلو"],
  },
  {
    id: "doctor_ophthalmology",
    category: "پزشک متخصص چشم‌پزشکی",
    title: "مشاوره با متخصص چشم و بینایی",
    description: "ارزیابی تاری دید، عفونت چشم، آب مروارید، تعیین نمره عینک و خشکی چشم.",
    keywords: ["چشم", "بینایی", "چشم پزشک", "اب مروارید", "لیزیک", "نمره چشم", "عینک", "ناخنک", "گل مژه", "استیگمات"],
    symptoms: ["تاری دید", "قرمزی چشم", "سوزش چشم", "خشکی چشم", "عفونت چشم", "خارش چشم", "دیدن جرقه", "درد چشم"],
  },
  {
    id: "doctor_neurology",
    category: "پزشک متخصص مغز و اعصاب",
    title: "مشاوره با متخصص مغز و اعصاب (نورولوژی)",
    description: "بررسی سردردهای شدید و میگرن، صرع، تشنج، ام‌اس، سرگیجه و بی‌حسی اندام‌ها.",
    keywords: ["مغز و اعصاب", "نورولوژی", "میگرن", "تشنج", "صرع", "ام اس", "پارکینسون", "الزایمر", "سکته مغزی", "فراموشی"],
    symptoms: ["سردرد شدید", "سردرد مزمن", "بی حسی دست", "بی حسی پا", "گزگز", "لرزش دست", "عدم تعادل", "فلج موقت"],
  },
  {
    id: "doctor_urology",
    category: "پزشک متخصص کلیه و مجاری ادرار",
    title: "مشاوره با متخصص کلیه، مجاری ادرار و اورولوژی",
    description: "تشخیص و درمان سنگ کلیه، پروستات، عفونت‌های ادراری و نارسایی کلیه.",
    keywords: ["کلیه", "اورولوژی", "پروستات", "سنگ کلیه", "واریکوسل", "بیضه", "دفع پروتئین", "مجاری ادرار"],
    symptoms: ["سوزش ادرار", "درد پهلو", "خون در ادرار", "تکرر ادرار", "بی اختیاری ادرار", "قطره قطره آمدن ادرار"],
  },
  {
    id: "doctor_pulmonology",
    category: "پزشک متخصص ریه و تنفس",
    title: "مشاوره با متخصص ریه و دستگاه تنفسی",
    description: "درمان تنگی نفس، آسم، سرفه‌های مزمن، برونشیت و عفونت‌های ریوی.",
    keywords: ["ریه", "تنفس", "اسم", "سالبوتامول", "اسپری تنفسی", "برونشیت", "کرونا", "عفونت ریه", "ذات الریه"],
    symptoms: ["تنگی نفس", "سرفه خشک", "سرفه شدید", "خلط دار بودن سرفه", "خس خس سینه", "احساس خفگی"],
  },
  {
    id: "doctor_endocrinology",
    category: "پزشک متخصص غدد و دیابت",
    title: "مشاوره با متخصص غدد، متابولیسم و تیروئید",
    description: "کنترل دیابت، کم‌کاری و پرکاری تیروئید، اختلالات هورمونی و رشد.",
    keywords: ["غدد", "دیابت", "قند خون", "تیروئید", "کم کاری تیروئید", "پرکاری تیروئید", "هورمون", "انسولین", "ندول"],
    symptoms: ["افت قند", "قند بالای ۲۰۰", "کاهش وزن ناگهانی", "افزایش وزن ناگهانی", "تعریق زیاد", "پرنوشی و پرادراری"],
  },
  {
    id: "doctor_general_medicine",
    category: "پزشک عمومی و اورژانس",
    title: "مشاوره آنلاین با پزشک عمومی",
    description: "ارزیابی اولیه علائم، سرماخوردگی، تجویز دارو، نسخه و ارجاع به متخصص.",
    keywords: ["پزشک عمومی", "دکتر عمومی", "ویزیت عمومی", "نسخه", "گواهی استعلاجی", "سرماخوردگی", "انفولانزا", "داروی عمومی"],
    symptoms: ["تب و لرز", "بی حالی", "ضعف عمومی", "بدن درد", "آبریزش بینی", "عطسه", "گلودرد ملایم", "کسالت"],
  },

  // --- B. Lab & Diagnostics ---
  {
    id: "lab_review",
    category: "آزمایشگاه و تشخیص",
    title: "بررسی و تفسیر نتیجه آزمایش توسط پزشک",
    description: "دریافت و تحلیل برگه آزمایش موجود؛ پاسخ سریع و بدون نیاز به تکرار آزمایش.",
    keywords: ["تفسیر آزمایش", "جواب آزمایش", "بررسی آزمایش", "تحلیل آزمایش", "برگه آزمایش", "نتیجه آزمایش", "خواندن آزمایش", "عکس آزمایش", "پاتولوژی"],
    symptoms: ["دیدن جواب آزمایش", "بررسی جواب", "بالا بودن آنزیم", "تفسیر چکاپ"],
  },
  {
    id: "lab_order",
    category: "آزمایشگاه و تشخیص",
    title: "درخواست انجام آزمایش و چکاپ کامل",
    description: "ثبت نسخه و درخواست انجام آزمایش‌های روتین، هورمونی، ویتامین‌ها و چکاپ کامل.",
    keywords: ["ازمایش خون", "چکاپ کامل", "ازمایش ادرار", "کشت ادرار", "ازمایش مدفوع", "چربی خون", "کلسترول", "قند ناشتا", "تست cbc", "تست ویتامین d", "فریتین", "ازمایشگاه"],
    symptoms: ["انجام آزمایش جدید", "درخواست چکاپ", "نیاز به تست خون"],
  },
  {
    id: "home_sampling",
    category: "خدمات آزمایشگاهی در منزل",
    title: "نمونه‌گیری و آزمایش در منزل",
    description: "اعزام کارشناس آزمایشگاه به محل سکونت شما جهت خون‌گیری و نمونه‌گیری تمیز و ایمن.",
    defaultModality: "اعزام به منزل",
    keywords: ["نمونه گیری در منزل", "خونگیری در خانه", "ازمایش در خانه", "ازمایش در منزل", "خون گیری در محل"],
    symptoms: ["ناتوانی در رفتن به ازمایشگاه", "نمونه گیری بیمار در منزل"],
  },

  // --- C. Home Nursing & Clinical ---
  {
    id: "home_nursing_injection",
    category: "پرستاری در منزل",
    title: "اعزام پرستار جهت تزریقات و سرم‌تراپی در منزل",
    description: "تزریق انواع آمپول، وصل کردن سرم قندی/نمکی و رگ‌گیری ایمن توسط پرستار مجرب.",
    defaultModality: "اعزام به منزل",
    keywords: ["تزریقات", "تزریق", "سرم", "وصل سرم", "سرم تراپی", "تزریق امپول", "تزریق وریدی", "تزریق عضلانی", "پرستار منزل"],
    symptoms: ["نیاز به سرم فوری", "تزریق داروی تقویتی", "تزریق امپول مسکن"],
  },
  {
    id: "home_nursing_wound",
    category: "پرستاری در منزل",
    title: "پانسمان و مراقبت از زخم در منزل",
    description: "تعویض پانسمان تخصصی زخم‌های جراحی، زخم بستر، زخم دیابتی و کشیدن بخیه در محل.",
    defaultModality: "اعزام به منزل",
    keywords: ["پانسمان", "زخم", "زخم بستر", "زخم دیابتی", "تعویض پانسمان", "کشیدن بخیه", "پانسمان ضد اب", "بخیه"],
    symptoms: ["عفونت زخم", "ترشح از زخم", "باز شدن بخیه", "زخم فشاری"],
  },
  {
    id: "home_nursing_catheter",
    category: "پرستاری در منزل",
    title: "خدمات سونداژ و لوله معده (NGT) در منزل",
    description: "تعبیه، تعویض و مراقبت از سوند ادراری، لوله تغذیه معده و گاواژ در محل سکونت.",
    defaultModality: "اعزام به منزل",
    keywords: ["سونداژ", "سوند", "سوند ادراری", "تعویض سوند", "لوله معده", "ngt", "گاواژ", "تراکئوستومی", "استومی"],
    symptoms: ["مسدود شدن سوند", "نشت سوند", "نیاز به تعویض لوله معده"],
  },
  {
    id: "home_elderly_care",
    category: "پرستاری در منزل",
    title: "مراقبت و نگهداری از سالمند و بیمار در منزل",
    description: "پرستاری روزانه یا شبانه‌روزی، کمک در امور بهداشتی و حرکتی سالمندان و بیماران.",
    defaultModality: "اعزام به منزل",
    keywords: ["مراقبت سالمند", "پرستار سالمند", "نگهداری سالمند", "همیار بیمار", "پرستار شبانه روزی", "بهیار در منزل"],
    symptoms: ["سالمند زمین گیر", "نیاز به مراقب مداوم"],
  },

  // --- D. Pharmacy & Medications ---
  {
    id: "pharmacist_consultation",
    category: "مشاوره داروسازی",
    title: "مشاوره تخصصی با داروساز",
    description: "بررسی تداخلات دارویی، عوارض جانبی، زمان‌بندی و دستور صحیح مصرف داروها.",
    keywords: ["دارو", "داروساز", "قرص", "کپسول", "شربت", "پماد", "تداخل دارویی", "عوارض دارو", "نحوه مصرف دارو", "دوز دارو", "فراموشی قرص"],
    symptoms: ["مصرف اشتباه دارو", "تداخل دو قرص", "حساسیت به دارو", "عوارض بعد از قرص"],
  },
  {
    id: "pharmacist_availability",
    category: "مشاوره داروسازی",
    title: "راهنمایی تامین و جست‌وجوی دارویاب",
    description: "استعلام موجودی داروهای کمیاب، داروهای خاص و جایگزین‌های ژنریک.",
    keywords: ["دارویاب", "داروی کمیاب", "موجودی دارو", "تامین دارو", "داروی خارجی", "داروخانه شبانه روزی"],
    symptoms: ["پیدا نکردن دارو", "نبود داروی تجویزی در داروخانه"],
  },

  // --- E. Medical Documents & Second Opinion ---
  {
    id: "medical_imaging_review",
    category: "مدارک پزشکی و نظر دوم",
    title: "بررسی تصویربرداری پزشکی (MRI، سی‌تی‌اسکن و سونوگرافی)",
    description: "بررسی و تحلیل دقیق گزارش MRI، CT Scan، عکس رادیولوژی و سونوگرافی توسط متخصص.",
    keywords: ["ام ار ای", "mri", "سی تی اسکن", "ct scan", "رادیولوژی", "سونوگرافی", "ماموگرافی", "عکس رادیولوژی", "گزارش تصویربرداری"],
    symptoms: ["تفسیر گزارش ام ار ای", "بررسی عکس سی تی اسکن", "مشاهده نتیجه سونو"],
  },
  {
    id: "medical_second_opinion",
    category: "مدارک پزشکی و نظر دوم",
    title: "دریافت نظر دوم پزشکی (Second Opinion)",
    description: "مشورت تخصصی درباره ضرورت عمل جراحی، طرح‌های درمانی پیچیده و کمیسیون پزشکی.",
    keywords: ["نظر دوم", "سکند اپینیون", "کمیسیون پزشکی", "نیاز به عمل", "عمل جراحی", "مشورت جراحی", "پاتولوژی بیوپسی"],
    symptoms: ["تردید در انجام عمل جراحی", "تشخیص های متناقض پزشکان"],
  },

  // --- F. Vital Signs & Monitoring ---
  {
    id: "vital_monitoring",
    category: "پایش علائم حیاتی",
    title: "پایش و مراقبت مداوم علائم حیاتی",
    description: "کنترل فشار خون، نوسانات قند خون، ثبت نوار قلب و پایش بیماری‌های مزمن.",
    keywords: ["فشارسنج", "دستگاه قند", "پایش قند", "پایش فشار", "علائم حیاتی", "هولتر ریتم", "هولتر فشار", "پالس اکسیمتر", "اکسیژن خون"],
    symptoms: ["فشار خون نوسانی", "قند خون کنترل نشده", "افت اکسیژن"],
  },

  // --- G. Rehabilitation & PT ---
  {
    id: "rehabilitation_physio",
    category: "توان‌بخشی و فیزیوتراپی",
    title: "خدمات فیزیوتراپی و توان‌بخشی حرکتی",
    description: "فیزیوتراپی در منزل یا کلینیک، تمرین‌درمانی، رفع خشکی مفصل و بازتوانی بعد از جراحی یا سکته.",
    defaultModality: "خدمات حضوری/منزل",
    keywords: ["فیزیوتراپی", "فیزیوتراپ", "توانبخشی", "تمرین درمانی", "منوال تراپی", "لیزر درمانی", "الکتروتراپی", "ماساژ درمانی", "بازتوانی سکته"],
    symptoms: ["خشکی زانو بعد عمل", "محدودیت حرکتی شانه", "ضعف عضلانی بعد از گچ", "فلج یک سمت بدن"],
  },
  {
    id: "rehabilitation_speech_occupational",
    category: "توان‌بخشی و فیزیوتراپی",
    title: "کاردرمانی و گفتاردرمانی",
    description: "جلسات کاردرمانی ذهنی-جسمی، گفتاردرمانی برای لکنت زبان، تاخیر کلامی و اختلال بلع.",
    keywords: ["کاردرمانی", "گفتاردرمانی", "لکنت زبان", "تاخیر کلامی", "اختلال بلع", "اوتیسم", "کاردرمانگر"],
    symptoms: ["صحبت نکردن کودک", "لکنت زبان ناگهانی", "مشکل در غذا خوردن بعد از سکته"],
  },

  // --- H. Mental Health & Psychology ---
  {
    id: "mental_health_counseling",
    category: "سلامت روان",
    title: "مشاوره روان‌شناسی و سلامت روان",
    description: "مشاوره فردی تخصصی جهت درمان اضطراب، افسردگی، استرس، وسواس فکری و تروما.",
    keywords: ["روانشناس", "مشاوره روان", "تراپی", "تراپیست", "روان درمانی", "استرس", "اضطراب", "افسردگی", "وسواس", "پانیک", "فوبیا", "بی خوابی"],
    symptoms: ["احساس پوچی", "گریه مدام", "حملات ترس و تپش", "افکار منفی مداوم", "بی انگیزگی شدید", "اضطراب امتحان"],
  },
  {
    id: "mental_health_family",
    category: "سلامت روان",
    title: "مشاوره خانواده و زوج‌درمانی",
    description: "حل تعارضات زناشویی، مشاوره پیش از ازدواج، بهبود روابط عاطفی و خانواده‌درمانی.",
    keywords: ["مشاوره خانواده", "زوج درمانی", "مشاوره ازدواج", "مشاوره زناشویی", "طلاق", "خیانت", "دعوای همسران"],
    symptoms: ["اختلاف با همسر", "سردی عاطفی", "مشکلات ارتباطی در خانواده"],
  },
  {
    id: "mental_health_psychiatry",
    category: "سلامت روان",
    title: "مشاوره با روانپزشک (دارودرمانی اعصاب و روان)",
    description: "ارزیابی تخصصی بالینی و تجویز یا تنظیم داروهای اعصاب، خلق و خواب.",
    keywords: ["روانپزشک", "اعصاب و روان", "داروی اعصاب", "قرص ضد افسردگی", "داروی خواب", "ریتالین", "سرترالین", "دوقطبی"],
    symptoms: ["نیاز به داروی خواب", "افسردگی شدید مقاوم به درمان", "حملات پانیک مکرر"],
  },

  // --- I. Prevention & Checkup ---
  {
    id: "prevention_checkup",
    category: "پیشگیری و چکاپ",
    title: "پکیج‌های غربالگری و چکاپ دوره‌ای سلامت",
    description: "بسته‌های سلامت کامل متناسب با سن و جنسیت برای پیشگیری از بیماری‌ها.",
    keywords: ["پکیج چکاپ", "غربالگری", "پیشگیری", "تست سلامت", "چکاپ دوره‌ای", "سلامت بانوان", "سلامت اقایان"],
    symptoms: ["سنجش سلامت سالانه", "بررسی ریسک بیماری های ارثی"],
  },
  {
    id: "prevention_nutrition",
    category: "پیشگیری و چکاپ",
    title: "مشاوره تغذیه و رژیم‌درمانی",
    description: "تنظیم برنامه غذایی اصولی برای کاهش یا افزایش وزن، دیابت، کبد چرب و ورزشکاران.",
    keywords: ["تغذیه", "متخصص تغذیه", "رژیم غذایی", "رژیم لاغری", "کاهش وزن", "چاقی", "رژیم دیابت", "رژیم کتوژنیک", "برنامه غذایی"],
    symptoms: ["اضافه وزن شدید", "استپ وزنی", "بی اشتهایی", "رژیم بعد از عمل اسلیو"],
  },
];

/**
 * Extract recipient, modality, and urgency context
 */
function extractContext(rawText: string): {
  recipient?: string;
  modality?: string;
  urgency?: string;
} {
  const norm = normalizePersianText(rawText);

  let recipient: string | undefined;
  if (/مادر|مامان|والده/.test(norm)) recipient = "مادر (عضو خانواده)";
  else if (/پدر|بابا|والد/.test(norm)) recipient = "پدر (عضو خانواده)";
  else if (/فرزند|کودک|بچه|پسرم|دخترم|نوزاد|شیرخوار|بچم/.test(norm)) recipient = "فرزند / کودک";
  else if (/همسر|خانوم|خانمم|شوهرم|زن/.test(norm)) recipient = "همسر";
  else if (/مادربزرگ|پدربزرگ|سالمند|پیرمرد|پیرزن/.test(norm)) recipient = "سالمند / پدربزرگ یا مادربزرگ";
  else if (/برادر|داداش|خواهر|ابجی/.test(norm)) recipient = "خواهر / برادر";
  else if (/خودم|من/.test(norm)) recipient = "خود کاربر";

  let modality: string | undefined;
  if (/منزل|خانه|خونه|اعزام|محل|سکونت/.test(norm)) modality = "اعزام به منزل";
  else if (/آنلاین|انلاین|تلفنی|تماس|صوتی|تصویری|متنی|چت|مجازی|غیرحضوری/.test(norm)) modality = "مشاوره آنلاین";
  else if (/حضوری|مطب|کلینیک|درمانگاه|بیمارستان|نوبت/.test(norm)) modality = "ویزیت حضوری";

  let urgency: string | undefined;
  if (/اورژانسی|فوری|الان|سریع|خونریزی|شدید|حالم بده/.test(norm)) urgency = "فوری / اولویت بالا";

  return { recipient, modality, urgency };
}

/**
 * Main Natural Care Search & Intent Parsing Engine
 */
export function parseNaturalCareIntent(query: string): CareIntentResult | null {
  const cleanQuery = normalizePersianText(query);
  if (cleanQuery.length < 2) return null;

  const { recipient, modality, urgency } = extractContext(query);
  const queryTokens = cleanQuery
    .split(/\s+/)
    .filter((t) => t.length > 1 && !PERSIAN_COMMON_VERBS.has(t));

  // Score all topics in clinical KB
  const scoredTopics = CLINICAL_KB.map((topic) => {
    let score = 0;

    // 1. Exact phrase in keywords or symptoms
    for (const kw of topic.keywords) {
      const normKw = normalizePersianText(kw);
      if (cleanQuery.includes(normKw)) {
        score += 40;
      } else if (normKw.length >= 4) {
        // Levenshtein typo check
        for (const token of queryTokens) {
          if (token.length >= 4 && levenshteinDistance(token, normKw) <= 1) {
            score += 30;
          }
        }
      }
    }

    for (const sym of topic.symptoms) {
      const normSym = normalizePersianText(sym);
      if (cleanQuery.includes(normSym)) {
        score += 45;
      }
    }

    // 2. Token overlap and stems
    for (const token of queryTokens) {
      const stems = getWordStems(token);
      for (const kw of topic.keywords) {
        const kwStems = getWordStems(normalizePersianText(kw));
        for (const s of stems) {
          if (kwStems.includes(s)) {
            score += 20;
            break;
          }
        }
      }
    }

    // 3. Category matching
    if (cleanQuery.includes(normalizePersianText(topic.category))) {
      score += 25;
    }

    return { topic, score };
  });

  // Sort descending by score
  scoredTopics.sort((a, b) => b.score - a.score);

  const topMatch = scoredTopics[0];

  // If score is reasonable (> 0)
  if (topMatch && topMatch.score > 10) {
    const primary = topMatch.topic;
    const confidence: "high" | "medium" | "low" =
      topMatch.score >= 35 ? "high" : topMatch.score >= 20 ? "medium" : "low";

    // Gather 2-3 distinct alternative recommendations
    const alternatives: CareIntentAlternative[] = [];
    const usedCategories = new Set<string>([primary.category]);

    for (let i = 1; i < scoredTopics.length && alternatives.length < 3; i++) {
      const alt = scoredTopics[i];
      if (alt.score > 5 && !usedCategories.has(alt.topic.category)) {
        usedCategories.add(alt.topic.category);
        alternatives.push({
          title: alt.topic.title,
          description: alt.topic.description,
          category: alt.topic.category,
          topicId: alt.topic.id,
        });
      }
    }

    // If alternatives are fewer than 2, fill from standard related services
    if (alternatives.length < 2) {
      if (primary.id.startsWith("doctor_") && primary.id !== "doctor_general_medicine") {
        alternatives.push({
          title: "مشاوره آنلاین با پزشک عمومی",
          description: "ارزیابی اولیه علائم و ارجاع دقیق به متخصص مربوطه",
          category: "پزشکی عمومی",
          topicId: "doctor_general_medicine",
        });
      }
      if (!usedCategories.has("مشاوره داروسازی")) {
        alternatives.push({
          title: "مشاوره دارویی با داروساز",
          description: "بررسی دستور، زمان مصرف و تداخلات داروها",
          category: "داروسازی",
          topicId: "pharmacist_consultation",
        });
      }
      if (!usedCategories.has("آزمایشگاه و تشخیص")) {
        alternatives.push({
          title: "بررسی و تفسیر جواب آزمایش",
          description: "آپلود تصویر برگه آزمایش و دریافت تحلیل پزشک",
          category: "آزمایشگاه",
          topicId: "lab_review",
        });
      }
    }

    return {
      query,
      primaryIntent: {
        title: primary.title,
        description: primary.description,
        category: primary.category,
        topicId: primary.id,
        confidence,
        score: topMatch.score,
        recipientHint: recipient,
        modality: modality ?? primary.defaultModality ?? "مشاوره آنلاین",
      },
      alternatives: alternatives.slice(0, 3),
      extractedDetails: { recipient, modality, urgency },
    };
  }

  // Intelligent Guided Care Fallback
  return {
    query,
    primaryIntent: {
      title: `درخواست خدمت سلامت برای «${query.trim()}»`,
      description: "آغاز ویزارد هوشمند پذیرش برای ارزیابی علائم و اتصال به مناسب‌ترین درمانگر.",
      category: "خدمات سلامت یارا",
      topicId: "doctor_general_medicine",
      confidence: "medium",
      recipientHint: recipient,
      modality: modality ?? "مشاوره آنلاین",
    },
    alternatives: [
      {
        title: "مشاوره با پزشک عمومی",
        description: "ارزیابی اولیه بالینی و تعیین مسیر درمان",
        category: "پزشکی عمومی",
        topicId: "doctor_general_medicine",
      },
      {
        title: "مشاوره تخصصی با داروساز",
        description: "راهنمایی مصرف داروها و تداخلات احتمالی",
        category: "داروسازی",
        topicId: "pharmacist_consultation",
      },
      {
        title: "بررسی و تفسیر نتیجه آزمایش",
        description: "تحلیل سریع برگه آزمایش توسط پزشک",
        category: "آزمایشگاه",
        topicId: "lab_review",
      },
    ],
    extractedDetails: { recipient, modality, urgency },
  };
}
