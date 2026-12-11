/**
 * Care Affinity & Personalized Clinical Recommendation Engine
 *
 * Implements an Amazon/Transcarent-inspired collaborative & graph-based
 * recommendation engine for clinical care continuation.
 *
 * Scalable & Non-Nested Architecture:
 * - Uses flat graph node lookups and vectorized affinity weights rather than deep if-else trees.
 * - Extracts recent care history, clinical domains, and past consultation questions.
 * - Computes decay-weighted affinity scores to recommend relevant next steps (e.g. lab review,
 *   vital signs monitoring, medication safety checks, or specialist follow-up).
 * - Gracefully falls back to high-utility clinical pathways when the user is new (Cold Start).
 */

export interface PersonalizedCareRecommendation {
  id: string;
  topicId: string;
  title: string;
  subtitle: string;
  badge: string;
  rationale: string;
  accentColor: string;
  bgSoft: string;
  icon: string;
  basedOnHistory: boolean;
  score: number;
}

export interface DomainAffinityConfig {
  domainId: string;
  titleFa: string;
  keywords: string[];
  relatedTopicIds: string[];
  nextSteps: {
    topicId: string;
    title: string;
    subtitle: string;
    badge: string;
    rationale: string;
    accentColor: string;
    bgSoft: string;
    icon: string;
    weight: number;
  }[];
}

export const CLINICAL_AFFINITY_GRAPH: Record<string, DomainAffinityConfig> = {
  cardiology: {
    domainId: "cardiology",
    titleFa: "قلب و عروق",
    keywords: ["قلب", "تپش", "فشارخون", "فشار خون", "آریتمی", "اکو", "نوار قلب", "آنژیو", "cardio"],
    relatedTopicIds: ["top-2", "top-6", "top-3", "top-1"],
    nextSteps: [
      {
        topicId: "top-6",
        title: "پایش علائم حیاتی و فشار خون",
        subtitle: "ثبت و تحلیل نوسانات فشارخون و ضربان قلب جهت ارسال به پزشک",
        badge: "پایش تخصصی قلب",
        rationale: "بر اساس سابقه ویزیت و علائم قلبی قبلی شما",
        accentColor: "#EA580C",
        bgSoft: "#FFF7ED",
        icon: "HeartPulse",
        weight: 1.0,
      },
      {
        topicId: "top-3",
        title: "تفسیر آزمایش‌های دوره‌ای چربی و قند",
        subtitle: "تحلیل فاکتورهای چربی خون، قند و آنزیم‌ها جهت کاهش ریسک قلبی",
        badge: "چکاپ فاکتورهای خونی",
        rationale: "پیگیری نتایج آزمایشگاهی مرتبط با سلامت قلب و عروق",
        accentColor: "#2563EB",
        bgSoft: "#EFF6FF",
        icon: "FileSpreadsheet",
        weight: 0.85,
      },
      {
        topicId: "top-1",
        title: "بررسی تداخل داروهای قلبی و فشارخون",
        subtitle: "مشاوره داروسازی برای تنظیم دوز مصرفی لوزارتان، متورال و مکمل‌ها",
        badge: "ایمنی داروی قلبی",
        rationale: "تنظیم تداخلات و عوارض جانبی داروهای قلبی",
        accentColor: "#059669",
        bgSoft: "#ECFDF5",
        icon: "Pill",
        weight: 0.75,
      },
    ],
  },
  pharmacology: {
    domainId: "pharmacology",
    titleFa: "داروسازی و داروها",
    keywords: ["دارو", "قرص", "کپسول", "تداخل", "دوز", "عوارض", "مکمل", "آنتی بیوتیک", "انسولین", "medication"],
    relatedTopicIds: ["top-1", "top-3", "top-2"],
    nextSteps: [
      {
        topicId: "top-1",
        title: "مشاوره تخصصی ایمنی دارو و عوارض",
        subtitle: "بررسی جامع تداخلات دارویی، دوز بهینه و تداخل با غذا با دکتر داروساز",
        badge: "داروسازی بالینی",
        rationale: "بر اساس سوابق و مشاوره‌های دارویی قبلی شما",
        accentColor: "#059669",
        bgSoft: "#ECFDF5",
        icon: "Pill",
        weight: 1.0,
      },
      {
        topicId: "top-3",
        title: "بررسی آزمایش‌های کبدی و کلیوی دوره‌ای",
        subtitle: "پایش آنزیم‌های کبد و کراتینین جهت اطمینان از ایمنی درمان دارویی",
        badge: "پایش آزمایشگاهی ارگان‌ها",
        rationale: "اطمینان از ایمنی طولانی‌مدت داروهای مصرفی",
        accentColor: "#2563EB",
        bgSoft: "#EFF6FF",
        icon: "FileSpreadsheet",
        weight: 0.8,
      },
    ],
  },
  lab_diagnostics: {
    domainId: "lab_diagnostics",
    titleFa: "آزمایشگاه و تشخیص",
    keywords: ["آزمایش", "خون", "ادرار", "تفسیر", "سونوگرافی", "ام آر آی", "رادیولوژی", "cbc", "tsh"],
    relatedTopicIds: ["top-3", "top-2", "top-4", "top-1"],
    nextSteps: [
      {
        topicId: "top-2",
        title: "ویزیت پزشک جهت تحلیل آزمایش و تجویز",
        subtitle: "ارزیابی جامع جواب آزمایش توسط پزشک و تنظیم پروتکل درمانی",
        badge: "ویزیت و تجویز درمان",
        rationale: "بر اساس آخرین برگه آزمایش ثبت‌شده در پرونده شما",
        accentColor: "#0D9488",
        bgSoft: "#F0FDFA",
        icon: "Stethoscope",
        weight: 1.0,
      },
      {
        topicId: "top-4",
        title: "هماهنگی نمونه‌گیری آزمایش مجدد در منزل",
        subtitle: "اعزام کارشناس آزمایشگاه جهت آزمایش‌های کنترلی یا تکمیلی",
        badge: "نمونه‌گیری بدون مراجعه",
        rationale: "تکرار دوره‌ای یا تکمیل آزمایش‌های قبلی",
        accentColor: "#7C3AED",
        bgSoft: "#FAF5FF",
        icon: "FlaskConical",
        weight: 0.8,
      },
    ],
  },
  nursing: {
    domainId: "nursing",
    titleFa: "پرستاری و مراقبت در منزل",
    keywords: ["تزریق", "سرم", "پانسمان", "پرستار", "سوند", "زخم", "نرسینگ", "انژیوکت"],
    relatedTopicIds: ["top-5", "top-2", "top-6"],
    nextSteps: [
      {
        topicId: "top-5",
        title: "پرستاری و تزریقات در محل با نسخه معتبر",
        subtitle: "وصل سرم، تزریق آنتی‌بیوتیک یا مسکن و تعویض پانسمان توسط کارشناس",
        badge: "اعزام فوری پرستار",
        rationale: "بر اساس سابقه استفاده از خدمات بالینی در منزل",
        accentColor: "#E11D48",
        bgSoft: "#FFF1F2",
        icon: "Activity",
        weight: 1.0,
      },
      {
        topicId: "top-6",
        title: "پایش شاخص‌های حیاتی و قندخون",
        subtitle: "ثبت روزانه علائم بالینی جهت جلوگیری از عوارض در منزل",
        badge: "مراقبت پیوسته",
        rationale: "تکمیل روند مراقبت در منزل",
        accentColor: "#EA580C",
        bgSoft: "#FFF7ED",
        icon: "HeartPulse",
        weight: 0.8,
      },
    ],
  },
  dermatology: {
    domainId: "dermatology",
    titleFa: "پوست، مو و زیبایی",
    keywords: ["پوست", "مو", "جوش", "آکنه", "ریزش", "اگزما", "خارش", "کهیر", "لک", "درماتولوژی"],
    relatedTopicIds: ["top-10", "top-2", "top-1"],
    nextSteps: [
      {
        topicId: "top-10",
        title: "مشاوره پوست و بررسی تصویر ضایعات",
        subtitle: "ارزیابی عکس ضایعات پوستی، ریزش مو یا جوش توسط متخصص پوست",
        badge: "درماتولوژی تخصصی",
        rationale: "پیگیری روند درمان و بهبود مشکلات پوستی قبلی",
        accentColor: "#EC4899",
        bgSoft: "#FDF2F8",
        icon: "Sparkles",
        weight: 1.0,
      },
      {
        topicId: "top-1",
        title: "مشاوره دارویی کرم‌ها و داروهای پوستی",
        subtitle: "بررسی نحوه مصرف قرص‌های ضدآکنه، مکمل‌های مو و تداخلات",
        badge: "داروهای تخصصی پوست",
        rationale: "تنظیم مصرف و بررسی عوارض داروهای پوستی",
        accentColor: "#059669",
        bgSoft: "#ECFDF5",
        icon: "Pill",
        weight: 0.8,
      },
    ],
  },
  mental_health: {
    domainId: "mental_health",
    titleFa: "سلامت روان و روان‌شناسی",
    keywords: ["استرس", "اضطراب", "افسردگی", "پانیک", "بی خوابی", "روانشناس", "مشاوره فردی", "وسواس"],
    relatedTopicIds: ["top-9", "top-2", "top-8"],
    nextSteps: [
      {
        topicId: "top-9",
        title: "جلسه مشاوره آنلاین روان‌شناسی",
        subtitle: "گفت‌وگوی امن و محرمانه با روان‌شناس برای اضطراب و مدیریت استرس",
        badge: "مشاوره امن فردی",
        rationale: "بر اساس سابقه جلسات و ارزیابی‌های سلامت روان",
        accentColor: "#D97706",
        bgSoft: "#FEF3C7",
        icon: "Brain",
        weight: 1.0,
      },
      {
        topicId: "top-8",
        title: "برنامه تمرین‌درمانی و بهبود کیفیت خواب",
        subtitle: "راهکارهای علمی آرام‌سازی عضلانی و بهبود الگوی خواب و تغذیه",
        badge: "سبک زندگی و آرامش",
        rationale: "تکمیل سلامت روان با اصلاح سبک زندگی",
        accentColor: "#0284C7",
        bgSoft: "#F0F9FF",
        icon: "Accessibility",
        weight: 0.8,
      },
    ],
  },
  pediatrics: {
    domainId: "pediatrics",
    titleFa: "اطفال و نوزادان",
    keywords: ["کودک", "نوزاد", "اطفال", "شیرخوار", "تب کودک", "واکسن", "وزن گیری", "رفلاکس"],
    relatedTopicIds: ["top-11", "top-2", "top-1"],
    nextSteps: [
      {
        topicId: "top-11",
        title: "پایش رشد و بیماری‌های شایع کودکان",
        subtitle: "مشاوره با متخصص اطفال برای تب، واکسیناسیون، تغذیه و رشد",
        badge: "پدیاتریسین تخصصی",
        rationale: "بر اساس پرونده و سابقه مراقبت از کودک",
        accentColor: "#10B981",
        bgSoft: "#ECFDF5",
        icon: "Baby",
        weight: 1.0,
      },
      {
        topicId: "top-1",
        title: "مشاوره دوز دقیق دارو و قطره‌های نوزاد",
        subtitle: "محاسبه دقیق دوز بر اساس وزن کودک جهت جلوگیری از مسمومیت دارویی",
        badge: "ایمنی داروی اطفال",
        rationale: "تنظیم دوز دارو و قطره‌های مکمل کودک",
        accentColor: "#059669",
        bgSoft: "#ECFDF5",
        icon: "Pill",
        weight: 0.85,
      },
    ],
  },
};

/**
 * Universal Cold-Start Best Practice Clinical Starters
 */
export const COLD_START_RECOMMENDATIONS: PersonalizedCareRecommendation[] = [
  {
    id: "cold-1",
    topicId: "top-2",
    title: "ویزیت آنلاین و فوری پزشک",
    subtitle: "پزشکان عمومی و متخصص آماده ویزیت، بررسی شرح‌حال و صدور نسخه آنلاین",
    badge: "شروع در کمتر از ۲ دقیقه",
    rationale: "پیشنهاد محبوب کاربران برای دسترسی سریع به کادر درمان",
    accentColor: "#0D9488",
    bgSoft: "#F0FDFA",
    icon: "Stethoscope",
    basedOnHistory: false,
    score: 1.0,
  },
  {
    id: "cold-2",
    topicId: "top-3",
    title: "تفسیر هوشمند آزمایش و نظر دوم",
    subtitle: "تحلیل دقیق برگه آزمایش، سونوگرافی و تصویربرداری توسط متخصص",
    badge: "پاسخ تخصصی دقیق",
    rationale: "تحلیل کامل آزمایش‌ها بدون نیاز به مراجعه حضوری",
    accentColor: "#2563EB",
    bgSoft: "#EFF6FF",
    icon: "FileSpreadsheet",
    basedOnHistory: false,
    score: 0.9,
  },
  {
    id: "cold-3",
    topicId: "top-1",
    title: "مشاوره تخصصی ایمنی دارو",
    subtitle: "بررسی تداخلات دارویی، دوز مصرفی و عوارض جانبی با دکتر داروساز",
    badge: "پوشش کامل داروسازی",
    rationale: "بررسی رایج‌ترین دغدغه‌های دارویی و ایمنی مصرف همزمان",
    accentColor: "#059669",
    bgSoft: "#ECFDF5",
    icon: "Pill",
    basedOnHistory: false,
    score: 0.8,
  },
  {
    id: "cold-4",
    topicId: "top-5",
    title: "پرستاری و تزریقات در محل",
    subtitle: "اعزام کارشناس پرستاری برای تزریقات، سرم و پانسمان با نسخه معتبر",
    badge: "اعزام فوری در محل",
    rationale: "خدمات بالینی در آرامش منزل با کادر مجرب دارای پروانه",
    accentColor: "#E11D48",
    bgSoft: "#FFF1F2",
    icon: "Activity",
    basedOnHistory: false,
    score: 0.7,
  },
];

/**
 * Computes personalized, history-aware care recommendations using graph traversal
 * and vectorized affinity scoring without nested conditions.
 */
export function computeUserCareRecommendations(
  pastCases: Record<string, unknown>[] | null | undefined,
  catalogTopics: { topic_id: string; name_fa: string; [key: string]: unknown }[] = [],
): PersonalizedCareRecommendation[] {
  if (!pastCases || !Array.isArray(pastCases) || pastCases.length === 0) {
    return COLD_START_RECOMMENDATIONS;
  }

  // 1. Analyze user past cases and compute domain frequency + recency
  const domainScores: Record<string, number> = {};
  const topicFrequency: Record<string, number> = {};

  pastCases.slice(0, 15).forEach((c, index) => {
    const recencyWeight = Math.max(0.2, 1 - index * 0.08); // Exponential-like decay
    const topicId = String(c.topicId || c.topic_id || "");
    const questionText = String(c.question || "").toLowerCase();
    const serviceTypeKey = String(c.serviceTypeKey || c.service_type_key || "").toLowerCase();

    if (topicId) {
      topicFrequency[topicId] = (topicFrequency[topicId] || 0) + recencyWeight;
    }

    // Match against Clinical Affinity Graph keywords & related topics
    Object.values(CLINICAL_AFFINITY_GRAPH).forEach((node) => {
      let matchScore = 0;
      if (node.relatedTopicIds.includes(topicId)) {
        matchScore += 2.0;
      }
      for (const kw of node.keywords) {
        if (questionText.includes(kw) || serviceTypeKey.includes(kw)) {
          matchScore += 1.0;
          break;
        }
      }
      if (matchScore > 0) {
        domainScores[node.domainId] = (domainScores[node.domainId] || 0) + matchScore * recencyWeight;
      }
    });
  });

  // 2. Identify top scoring domains
  const sortedDomains = Object.entries(domainScores).sort((a, b) => b[1] - a[1]);

  if (sortedDomains.length === 0) {
    return COLD_START_RECOMMENDATIONS;
  }

  // 3. Assemble personalized recommendations from top affinity domains
  const recommendations: PersonalizedCareRecommendation[] = [];
  const seenTopicIds = new Set<string>();

  sortedDomains.forEach(([domainId, score]) => {
    const domainNode = CLINICAL_AFFINITY_GRAPH[domainId];
    if (!domainNode) return;

    domainNode.nextSteps.forEach((step, stepIndex) => {
      if (seenTopicIds.has(step.topicId)) return;
      seenTopicIds.add(step.topicId);

      const finalScore = score * step.weight * (1 - stepIndex * 0.1);

      recommendations.push({
        id: `rec-${domainId}-${step.topicId}`,
        topicId: step.topicId,
        title: step.title,
        subtitle: step.subtitle,
        badge: step.badge,
        rationale: step.rationale,
        accentColor: step.accentColor,
        bgSoft: step.bgSoft,
        icon: step.icon,
        basedOnHistory: true,
        score: finalScore,
      });
    });
  });

  // 4. Fill remaining slots up to 4 items with top cold start recommendations if needed
  if (recommendations.length < 3) {
    COLD_START_RECOMMENDATIONS.forEach((cold) => {
      if (!seenTopicIds.has(cold.topicId)) {
        seenTopicIds.add(cold.topicId);
        recommendations.push(cold);
      }
    });
  }

  return recommendations.sort((a, b) => b.score - a.score).slice(0, 4);
}
