/**
 * Intelligent Natural Language Care Intent Engine (Phase 2 & AI Assistant Base)
 *
 * Extracts primary clinical intent, recipient clues, modality preferences,
 * and handles ambiguity by providing structured alternative suggestions.
 */

export type CareIntentMatch = {
  title: string;
  description: string;
  category: string;
  topicId?: string;
  modality?: string;
  recipientHint?: string;
  confidence: "high" | "medium" | "low";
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

export function parseNaturalCareIntent(query: string): CareIntentResult | null {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return null;

  // 1. Recipient extraction from natural phrasing
  let recipientHint: string | undefined;
  if (/مادر|مامان|والده/.test(q)) recipientHint = "مادر (عضو خانواده)";
  else if (/پدر|بابا|والد/.test(q)) recipientHint = "پدر (عضو خانواده)";
  else if (/فرزند|کودک|بچه|پسرم|دخترم|نوزاد|شیرخوار/.test(q)) recipientHint = "فرزند / کودک";
  else if (/همسر|خانوم|شوهرم/.test(q)) recipientHint = "همسر";
  else if (/خودم|من/.test(q)) recipientHint = "خود کاربر";

  // 2. Modality extraction from natural phrasing
  let modality: string | undefined;
  if (/منزل|خانه|حضوری|مطب|کلینیک|اعزام/.test(q)) modality = "حضوری / اعزام به منزل";
  else if (/آنلاین|تلفنی|تماس|صوتی|تصویری|متنی|چت/.test(q)) modality = "مشاوره آنلاین";

  // Scenario A: Laboratory test and result analysis
  if (/آزمایش|تفسیر|جواب آزمایش|خون|ادرار|چکاپ|پاتولوژی/.test(q)) {
    const isReview = /جواب|تفسیر|بررسی|نتیجه|نشان دادن|دیدن|عکس/.test(q);
    const isHome = /منزل|خانه|اعزام|نمونه|خونگیری/.test(q);

    if (isReview) {
      return {
        query,
        primaryIntent: {
          title: "بررسی و تفسیر نتیجه آزمایش توسط پزشک",
          description: "دریافت و تحلیل برگه آزمایش موجود؛ بدون نیاز به ثبت مجدد آزمایش.",
          category: "آزمایشگاه و تشخیص",
          topicId: "lab_review",
          confidence: "high",
          recipientHint,
          modality: modality ?? "مشاوره آنلاین متنی/تصویری",
        },
        alternatives: [
          {
            title: "انجام آزمایش جدید و چکاپ کامل",
            description: "ثبت نسخه و درخواست انجام آزمایش‌های دوره‌ای",
            category: "آزمایشگاه",
            topicId: "new_lab_order",
          },
          {
            title: "نمونه‌گیری و آزمایش در منزل",
            description: "اعزام نمونه‌گیر به محل سکونت شما",
            category: "خدمات در منزل",
            topicId: "home_sampling",
          },
          {
            title: "مشاوره با پزشک درباره نتیجه آزمایش",
            description: "گفت‌وگوی تلفنی یا متنی پیرامون تغییرات دارویی ناشی از آزمایش",
            category: "مشاوره تخصصی",
            topicId: "doctor_consultation",
          },
        ],
        extractedDetails: { recipient: recipientHint, modality: modality ?? "مشاوره آنلاین" },
      };
    }

    if (isHome) {
      return {
        query,
        primaryIntent: {
          title: "نمونه‌گیری و آزمایش در منزل",
          description: "اعزام کارشناس آزمایشگاه به محل سکونت جهت خون‌گیری و نمونه‌گیری.",
          category: "خدمات آزمایشگاهی در منزل",
          topicId: "home_sampling",
          confidence: "high",
          recipientHint,
          modality: "اعزام به منزل",
        },
        alternatives: [
          {
            title: "بررسی نتیجه آزمایش قبلی",
            description: "آپلود تصویر برگه آزمایش و دریافت تحلیل پزشک",
            category: "تفسیر آزمایش",
            topicId: "lab_review",
          },
        ],
        extractedDetails: { recipient: recipientHint, modality: "اعزام به منزل" },
      };
    }

    return {
      query,
      primaryIntent: {
        title: "خدمات آزمایشگاه و تفسیر نتایج",
        description: "آغاز مسیر بررسی آزمایش یا درخواست انجام آزمایش جدید.",
        category: "آزمایشگاه",
        topicId: "lab_review",
        confidence: "high",
        recipientHint,
        modality,
      },
      alternatives: [
        {
          title: "بررسی نتیجه آزمایش موجود",
          description: "آپلود برگه آزمایش برای تحلیل پزشک",
          category: "تفسیر آزمایش",
          topicId: "lab_review",
        },
        {
          title: "نمونه‌گیری در منزل",
          description: "اعزام پرستار/نمونه‌گیر به منزل",
          category: "خدمات در منزل",
          topicId: "home_sampling",
        },
      ],
      extractedDetails: { recipient: recipientHint, modality },
    };
  }

  // Scenario B: Nursing & Clinical Home Care
  if (/پرستار|پانسمان|تزریق|سرم|زخم|سونداژ|بخیه|ساکشن|نگهداری/.test(q)) {
    return {
      query,
      primaryIntent: {
        title: "اعزام پرستار و خدمات بالینی در منزل",
        description: "انجام تزریقات، سرم‌تراپی، تعویض پانسمان و مراقبت پرستاری در محل شما.",
        category: "پرستاری و مراقبت در منزل",
        topicId: "home_nursing",
        confidence: "high",
        recipientHint,
        modality: "اعزام به منزل",
      },
      alternatives: [
        {
          title: "مشاوره با پزشک عمومی درباره درمان و زخم",
          description: "بررسی وضعیت بالینی و تجویز دارو یا دستور پانسمان",
          category: "پزشکی عمومی",
          topicId: "general_doctor",
        },
        {
          title: "ویزیت پزشک در منزل",
          description: "اعزام پزشک عمومی یا متخصص به محل سکونت",
          category: "ویزیت در منزل",
          topicId: "home_visit",
        },
      ],
      extractedDetails: { recipient: recipientHint, modality: "اعزام به منزل" },
    };
  }

  // Scenario C: Pharmacy & Medication Consultation
  if (/دارو|داروساز|قرص|کپسول|تداخل|عوارض دارویی|نسخه|شربت|پماد/.test(q)) {
    return {
      query,
      primaryIntent: {
        title: "مشاوره تخصصی با داروساز",
        description: "بررسی تداخلات دارویی، عوارض جانبی، دستور و زمان‌بندی صحیح مصرف داروها.",
        category: "داروسازی و دارودرمانی",
        topicId: "pharmacist_consultation",
        confidence: "high",
        recipientHint,
        modality: modality ?? "مشاوره آنلاین",
      },
      alternatives: [
        {
          title: "ارسال و بررسی نسخه توسط متخصص",
          description: "تجدید نسخه یا تنظیم مجدد دوز داروها",
          category: "پزشکی",
          topicId: "prescription_review",
        },
        {
          title: "جست‌وجوی اطلاعات دارویی در پایگاه داده",
          description: "مشاهده مشخصات، عوارض و تداخلات دارو در سامانه",
          category: "بانک اطلاعات دارو",
          topicId: "medication_guide",
        },
      ],
      extractedDetails: { recipient: recipientHint, modality },
    };
  }

  // Scenario D: Mental Health & Psychology
  if (/روانشناس|روانپزشک|مشاوره روان|افسردگی|اضطراب|استرس|وسواس|خواب|پانیک/.test(q)) {
    return {
      query,
      primaryIntent: {
        title: "مشاوره روان‌شناسی و سلامت روان",
        description: "گفت‌وگوی محرمانه و تخصصی با روانشناس و مشاور فردی.",
        category: "سلامت روان",
        topicId: "mental_health",
        confidence: "high",
        recipientHint,
        modality: modality ?? "مشاوره آنلاین صوتی/تصویری",
      },
      alternatives: [
        {
          title: "ارزیابی و تست روان‌شناختی اولیه",
          description: "پاسخ به پرسشنامه خودارزیابی اضطراب و خلق",
          category: "غربالگری",
          topicId: "mental_screening",
        },
        {
          title: "مشاوره با پزشک روانپزشک (دارودرمانی)",
          description: "ارزیابی تخصصی و تجویز داروی اعصاب و روان",
          category: "روانپزشکی",
          topicId: "psychiatrist_consultation",
        },
      ],
      extractedDetails: { recipient: recipientHint, modality },
    };
  }

  // Scenario E: Doctor Consultation (General & Specialties)
  if (/پزشک|دکتر|ویزیت|متخصص|قلب|داخلی|اطفال|پوست|ارتوپد|معده|گوش|چشم|زنان|کلیه|اورولوژی|ریه/.test(q)) {
    return {
      query,
      primaryIntent: {
        title: "مشاوره و ویزیت با پزشک متخصص",
        description: "گفت‌وگوی متنی، صوتی، تصویری یا رزرو نوبت حضوری با پزشک مجرب.",
        category: "خدمات پزشک",
        topicId: "doctor_consultation",
        confidence: "high",
        recipientHint,
        modality: modality ?? "مشاوره آنلاین",
      },
      alternatives: [
        {
          title: "تطبیق فوری و پزشکان آنلاین کشیک",
          description: "اتصال بلادرنگ به اولین پزشک آماده پاسخ‌گویی",
          category: "مشاوره فوری",
          topicId: "doctor_matching",
        },
        {
          title: "رزرو نوبت حضوری در مطب یا درمانگاه",
          description: "مشاهده تقویم و انتخاب ساعت ویزیت حضوری",
          category: "نوبت‌دهی",
          topicId: "doctor_booking",
        },
      ],
      extractedDetails: { recipient: recipientHint, modality },
    };
  }

  // Scenario F: Rehabilitation & Physiotherapy
  if (/فیزیوتراپ|توانبخشی|کاردرمانی|ماساژ درمانی|سکته|دیسک/.test(q)) {
    return {
      query,
      primaryIntent: {
        title: "خدمات فیزیوتراپی و توان‌بخشی",
        description: "جلسات توان‌بخشی حرکتی، فیزیوتراپی در منزل یا کلینیک.",
        category: "توان‌بخشی",
        topicId: "rehabilitation",
        confidence: "high",
        recipientHint,
        modality: modality ?? "خدمات حضوری/منزل",
      },
      alternatives: [
        {
          title: "مشاوره با متخصص ارتوپدی یا طب فیزیکی",
          description: "ارزیابی اولیه آسیب مفصلی و ستون فقرات",
          category: "پزشکی تخصصی",
          topicId: "doctor_consultation",
        },
      ],
      extractedDetails: { recipient: recipientHint, modality },
    };
  }

  // Generic Intelligent Fallback
  return {
    query,
    primaryIntent: {
      title: `درخواست خدمت سلامت برای «${query.trim()}»`,
      description: "آغاز ویزارد هوشمند پذیرش برای ارزیابی علائم و هدایت به مناسب‌ترین متخصص.",
      category: "خدمات جامع سلامت",
      topicId: "smart_intake",
      confidence: "medium",
      recipientHint,
      modality,
    },
    alternatives: [
      {
        title: "مشاوره آنلاین با پزشک عمومی",
        description: "ارزیابی اولیه علائم و ارجاع به متخصص مربوطه",
        category: "پزشکی عمومی",
        topicId: "general_doctor",
      },
      {
        title: "مشاوره دارویی با داروساز",
        description: "راهنمایی درباره مصرف داروها و مکمل‌ها",
        category: "داروسازی",
        topicId: "pharmacist_consultation",
      },
    ],
    extractedDetails: { recipient: recipientHint, modality },
  };
}
