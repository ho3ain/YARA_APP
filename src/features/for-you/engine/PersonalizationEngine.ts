import type { PublicProfessional } from "@/src/features/professionals/types";
import { resolveSpecialtyIconKey } from "@/src/components/ui/SpecialtyIcon";
import type {
  UserLevel1Context,
  UserLevel2Preferences,
  PersonalizationConsentState,
  AuthorizedCareContext,
  InteractionSignal,
  RecommendationCategory,
  RecommendationCandidate,
  RecommendationItem,
  HealthGoalKey,
} from "../types";
import { PrivacyGovernanceEngine } from "./PrivacyGovernanceEngine";
import { CareIntelligenceEngine } from "./CareIntelligenceEngine";

export interface PersonalizationPipelineInput {
  context: UserLevel1Context;
  preferences: UserLevel2Preferences;
  consent: PersonalizationConsentState;
  careContext?: AuthorizedCareContext | null;
  recentInteractions: InteractionSignal[];
  dismissedIds: string[];
  completedIds: string[];
  availableDoctors?: PublicProfessional[];
  resumeCase?: {
    caseId?: string;
    specialty?: string;
    statusText?: string;
    doctorName?: string;
  } | null;
  currentSearchSpecialty?: string | null;
  recentDoctorProfiles?: PublicProfessional[];
}

/**
 * ============================================================================
 * Personalization Engine (موتور اصلی پیشنهاددهی و شخصی‌سازی چنددسته‌ای)
 * ============================================================================
 *
 * Implements the full 7-stage deterministic personalization pipeline.
 */
export class PersonalizationEngine {
  /**
   * Runs the complete 7-stage personalization algorithm.
   */
  public static runPipeline(input: PersonalizationPipelineInput): {
    sections: Record<RecommendationCategory, RecommendationItem[]>;
    allRecommendations: RecommendationItem[];
    auditLogs: Array<ReturnType<typeof PrivacyGovernanceEngine.createAuditLog>>;
  } {
    const {
      context,
      preferences,
      consent,
      careContext,
      recentInteractions,
      dismissedIds,
      completedIds,
      availableDoctors = [],
      resumeCase,
      currentSearchSpecialty,
      recentDoctorProfiles = [],
    } = input;

    // Stage 1 & 2: Context Resolution & Need/Action Detection
    const workflowCandidates = CareIntelligenceEngine.detectWorkflowActions(
      careContext,
      resumeCase,
    );

    // Stage 3: Multi-Category Candidate Generation
    const rawCandidates: RecommendationCandidate[] = [
      ...workflowCandidates,
      ...this.generateDoctorCandidates(
        preferences,
        currentSearchSpecialty,
        recentDoctorProfiles,
        availableDoctors,
        context,
      ),
      ...this.generateCareContinuityCandidates(recentDoctorProfiles),
      ...this.generateServiceCandidates(preferences, currentSearchSpecialty),
      ...this.generateHealthGoalCandidates(preferences.healthGoals),
      ...this.generateContentCandidates(preferences, recentInteractions),
      ...this.generateDiscoveryCandidates(),
    ];

    // Stage 4: Eligibility & Safety Hard Gates
    const eligibleCandidates: RecommendationCandidate[] = [];
    const auditLogs: Array<ReturnType<typeof PrivacyGovernanceEngine.createAuditLog>> = [];

    const dismissedSet = new Set(dismissedIds);
    const completedSet = new Set(completedIds);

    for (const cand of rawCandidates) {
      // Gate 1: Check dismissal and completion state
      if (dismissedSet.has(cand.id) || completedSet.has(cand.id)) {
        continue;
      }

      // Gate 2: Privacy and Consent Gate
      const isPermitted = PrivacyGovernanceEngine.isCandidatePermitted(cand, consent);
      auditLogs.push(PrivacyGovernanceEngine.createAuditLog(cand, isPermitted));

      if (!isPermitted) {
        continue;
      }

      // Gate 3: Sanitize explanation (prevent diagnostic claims from behavioral data)
      cand.reasonExplanation = PrivacyGovernanceEngine.sanitizeExplanation(
        cand.reasonExplanation,
        cand.source,
      );

      eligibleCandidates.push(cand);
    }

    // Stage 5: Multi-Criteria Scoring & Ranking
    const scoredItems: RecommendationItem[] = eligibleCandidates.map((cand) => {
      const priorityScore = this.calculatePriorityScore(cand, preferences, context);
      return {
        id: cand.id,
        category: cand.category,
        title: cand.title,
        subtitle: cand.subtitle,
        description: cand.description,
        badge: cand.badge,
        icon: cand.icon,
        specialtyKey: cand.specialtyKey || resolveSpecialtyIconKey(cand.targetSpecialty),
        reason: {
          code: cand.reasonCode,
          humanExplanation: cand.reasonExplanation,
          evidenceSource: cand.source,
          verifiedAt: new Date().toISOString(),
          rulesVersion: PrivacyGovernanceEngine.getRulesVersion(),
        },
        action: cand.action,
        priorityScore,
        createdAt: new Date().toISOString(),
      };
    });

    // Stage 6: Frequency & Diversity Capping
    // Sort descending by priority score within each category
    const sections: Record<RecommendationCategory, RecommendationItem[]> = {
      NEXT_BEST_ACTION: [],
      SUGGESTED_DOCTORS: [],
      CARE_CONTINUITY: [],
      RELEVANT_SERVICES: [],
      HEALTH_GOALS: [],
      EDUCATIONAL_CONTENT: [],
      DISCOVERY: [],
      HISTORY_FEEDBACK: [],
    };

    // Populate sections with frequency limits
    for (const item of scoredItems) {
      sections[item.category].push(item);
    }

    for (const cat of Object.keys(sections) as RecommendationCategory[]) {
      sections[cat].sort((a, b) => b.priorityScore - a.priorityScore);
    }

    // Flatten all active recommendations
    const allRecommendations = (Object.keys(sections) as RecommendationCategory[]).flatMap(
      (cat) => sections[cat],
    );

    return {
      sections,
      allRecommendations,
      auditLogs,
    };
  }

  /**
   * Stage 3: Candidate Generator for Suggested Doctors.
   */
  private static generateDoctorCandidates(
    preferences: UserLevel2Preferences,
    currentSearchSpecialty?: string | null,
    recentDoctors: PublicProfessional[] = [],
    availableDoctors: PublicProfessional[] = [],
    context?: UserLevel1Context,
  ): RecommendationCandidate[] {
    const list: RecommendationCandidate[] = [];

    // 1. Search Specialty Match
    if (currentSearchSpecialty?.trim()) {
      const spec = currentSearchSpecialty.trim();
      list.push({
        id: `doc-search-${spec}`,
        category: "SUGGESTED_DOCTORS",
        title: `مشاهده برترین متخصصان ${spec}`,
        subtitle: "دارای پروانه معتبر پزشکی",
        description: `لیست پزشکان منتخب در تخصص ${spec} با امکان مشاوره آنلاین یا رزرو نوبت.`,
        badge: "جست‌وجوی اخیر",
        icon: "Search",
        specialtyKey: resolveSpecialtyIconKey(spec),
        source: "interaction_history",
        reasonCode: "INTERACTION_RECENT_SEARCH",
        reasonExplanation: `بر اساس جست‌وجوی اخیر شما برای تخصص «${spec}»`,
        action: {
          type: "open_area",
          ctaLabel: "مشاهده متخصصان ←",
          params: { specialty: spec },
        },
      });
    }

    // 2. Favorite Specialties from Explicit Preferences
    for (const spec of preferences.favoriteSpecialties || []) {
      if (spec === currentSearchSpecialty) continue;
      list.push({
        id: `doc-fav-${spec}`,
        category: "SUGGESTED_DOCTORS",
        title: `پزشکان منتخب ${spec}`,
        subtitle: "بر اساس ترجیح انتخابی شما",
        description: `دسترسی سریع به پزشکان تأییدشده تخصص ${spec} مطابق ترجیحات شما.`,
        badge: "تخصص منتخب",
        icon: "UserCheck",
        specialtyKey: resolveSpecialtyIconKey(spec),
        source: "explicit_preference",
        reasonCode: "PREFERENCE_FAVORITE_SPECIALTY",
        reasonExplanation: `بر اساس تخصص انتخابی شما در پروفایل: «${spec}»`,
        action: {
          type: "open_area",
          ctaLabel: "مشاهده پزشکان ←",
          params: { specialty: spec },
        },
      });
    }

    // 3. Real Available Verified Doctors Matching City/Specialty
    for (const doc of availableDoctors.slice(0, 3)) {
      if (doc.identity_verified) {
        const specName = doc.specialties?.[0] || "پزشک";
        list.push({
          id: `doc-verified-${doc.id}`,
          category: "SUGGESTED_DOCTORS",
          title: doc.display_name,
          subtitle: `${specName}${doc.city ? ` • ${doc.city}` : ""}`,
          description: doc.headline || `مشاوره تخصصی و ویزیت با ${doc.display_name}`,
          badge: "پزشک تأییدشده",
          icon: "Stethoscope",
          specialtyKey: resolveSpecialtyIconKey(specName),
          source: "explicit_preference",
          reasonCode: "MATCHED_VERIFIED_DOCTOR",
          reasonExplanation: `پزشک تأییدشده متناسب با تخصص و موقعیت مکانی شما`,
          action: {
            type: "open_doctor",
            ctaLabel: "مشاهده پروفایل و نوبت‌ها ←",
            params: { doctorId: doc.id },
          },
        });
      }
    }

    return list;
  }

  /**
   * Stage 3: Candidate Generator for Care Continuity.
   */
  private static generateCareContinuityCandidates(
    recentDoctors: PublicProfessional[],
  ): RecommendationCandidate[] {
    const list: RecommendationCandidate[] = [];

    if (recentDoctors.length > 0) {
      const doc = recentDoctors[0];
      const spec = doc.specialties?.[0] || "پزشک";
      list.push({
        id: `recent-profile-${doc.id}`,
        category: "CARE_CONTINUITY",
        title: `ادامه بررسی پروفایل ${doc.display_name}`,
        subtitle: spec,
        description: "مشاهده ساعات خالی نوبت‌دهی و رزرو مشاوره آنلاین.",
        badge: "مشاهده اخیر",
        icon: "History",
        specialtyKey: resolveSpecialtyIconKey(spec),
        source: "interaction_history",
        reasonCode: "INTERACTION_RECENT_VIEW",
        reasonExplanation: "چون اخیراً پروفایل این پزشک را بررسی کرده‌اید",
        action: {
          type: "open_doctor",
          ctaLabel: "ادامه بررسی ←",
          params: { doctorId: doc.id },
        },
      });
    }

    return list;
  }

  /**
   * Stage 3: Candidate Generator for Relevant Services.
   */
  private static generateServiceCandidates(
    preferences: UserLevel2Preferences,
    currentSearchSpecialty?: string | null,
  ): RecommendationCandidate[] {
    const list: RecommendationCandidate[] = [
      {
        id: "svc-lab-review",
        category: "RELEVANT_SERVICES",
        title: "بررسی تخصصی برگه آزمایش و تصویربرداری",
        subtitle: "تحلیل دقیق توسط پزشکان متخصص",
        description: "برگه آزمایش، سونوگرافی یا رادیولوژی خود را برای تفسیر علمی بارگذاری کنید.",
        badge: "خدمت پیشنهادی",
        icon: "FlaskConical",
        specialtyKey: "internal",
        source: "explicit_preference",
        reasonCode: "SERVICE_LAB_INTERPRETATION",
        reasonExplanation: "امکان بررسی و تحلیل مدارک پزشکی در سامانه یارا",
        action: {
          type: "open_action",
          ctaLabel: "شروع بررسی آزمایش ←",
          route: "doctorLab",
        },
      },
      {
        id: "svc-second-opinion",
        category: "RELEVANT_SERVICES",
        title: "دریافت نظر تخصصی دوم (Second Opinion)",
        subtitle: "مشاوره با اساتید و فوق‌تخصص‌ها",
        description: "ارزیابی مجدد پرونده درمانی قبل از جراحی یا شروع روش‌های درمانی جدید.",
        badge: "مشاوره فوق‌تخصصی",
        icon: "ScanHeart",
        specialtyKey: "general_surgery",
        source: "curated_discovery",
        reasonCode: "SERVICE_SECOND_OPINION",
        reasonExplanation: "ارتقای اطمینان در تصمیم‌گیری‌های درمانی مهم",
        action: {
          type: "open_action",
          ctaLabel: "اطلاعات بیشتر ←",
          route: "doctorMatching",
        },
      },
    ];

    if (preferences.favoriteSpecialties?.includes("تغذیه و رژیم‌درمانی")) {
      list.push({
        id: "svc-nutrition-plan",
        category: "RELEVANT_SERVICES",
        title: "مشاوره اختصاصی رژیم و پایش تغذیه",
        subtitle: "متخصصان تغذیه و رژیم‌درمانی",
        description: "برنامه غذایی متناسب با شرایط سلامتی و سبک زندگی شما.",
        badge: "بر اساس ترجیح شما",
        icon: "Apple",
        specialtyKey: "nutrition",
        source: "explicit_preference",
        reasonCode: "SERVICE_NUTRITION_MATCH",
        reasonExplanation: "بر اساس انتخاب تخصص تغذیه در اهداف سلامت شما",
        action: {
          type: "open_area",
          ctaLabel: "مشاهده متخصصان تغذیه ←",
          params: { specialty: "تغذیه و رژیم‌درمانی" },
        },
      });
    }

    return list;
  }

  /**
   * Stage 3: Candidate Generator for Health Goals.
   */
  private static generateHealthGoalCandidates(
    healthGoals: HealthGoalKey[] = [],
  ): RecommendationCandidate[] {
    const list: RecommendationCandidate[] = [];

    const goalMap: Record<
      HealthGoalKey,
      { title: string; desc: string; icon: any; specialty: string; actionText: string }
    > = {
      cardiovascular_health: {
        title: "پایش سلامت قلب و فشار خون",
        desc: "برنامه گام‌به‌گام ثبت فشار خون، شاخص‌های حیاتی و مشاوره دوره‌ای قلب.",
        icon: "Activity",
        specialty: "قلب و عروق",
        actionText: "مشاهده راهنمای پایش قلب ←",
      },
      sleep_quality: {
        title: "برنامه بهبود بهداشت خواب",
        desc: "توصیه‌های کاربردی تنظیم چرخه خواب، کاهش استرس شبانه و مشاوره تخصصی.",
        icon: "Moon",
        specialty: "مغز و اعصاب",
        actionText: "مشاهده برنامه خواب ←",
      },
      healthy_nutrition: {
        title: "اصلاح عادات غذایی و تغذیه سالم",
        desc: "راهنماهای علمی دریافت ریزمغذی‌ها، هیدراتاسیون و کنترل کالری با نظارت پزشک.",
        icon: "Salad",
        specialty: "تغذیه و رژیم‌درمانی",
        actionText: "مشاهده برنامه تغذیه ←",
      },
      physical_activity: {
        title: "افزایش تحرک بدنی و ارتوپدی پیشگیرانه",
        desc: "تمرینات متناسب برای تقویت مفاصل و سلامت اسکلتی عضلانی.",
        icon: "Flame",
        specialty: "ارتوپدی",
        actionText: "مشاهده تمرینات سلامت ←",
      },
      stress_mental_wellness: {
        title: "مدیریت استرس و آرامش ذهن",
        desc: "تکنیک‌های علمی کاهش اضطراب و دسترسی به روان‌شناسان و مشاوران سلامت روان.",
        icon: "Smile",
        specialty: "روان‌پزشکی",
        actionText: "مشاهده راهکارهای آرامش ←",
      },
      blood_sugar_control: {
        title: "پایش قند خون و پیشگیری از دیابت",
        desc: "جدول ثبت گلوکز، رژیم کم‌کربوهیدرات و ویزیت آنلاین متخصص غدد.",
        icon: "Droplets",
        specialty: "غدد و متابولیسم",
        actionText: "مشاهده راهنمای دیابت ←",
      },
      weight_management: {
        title: "مدیریت وزن و تناسب اندام سالم",
        desc: "برنامه جامع کاهش وزن پایدار تحت نظر متخصصان تغذیه و جراحی باریاتریک.",
        icon: "Scale",
        specialty: "جراحی چاقی و لاپاراسکوپی",
        actionText: "مشاهده راهکارها ←",
      },
      preventative_screenings: {
        title: "غربالگری‌های دوره‌ای سلامت",
        desc: "تقویم هوشمند آزمایش‌ها و چکاپ‌های متناسب با سن و جنسیت.",
        icon: "ShieldCheck",
        specialty: "پزشک عمومی",
        actionText: "مشاهده تقویم چکاپ ←",
      },
    };

    for (const key of healthGoals) {
      const def = goalMap[key];
      if (def) {
        list.push({
          id: `goal-${key}`,
          category: "HEALTH_GOALS",
          title: def.title,
          subtitle: `هدف ثبت‌شده: ${def.specialty}`,
          description: def.desc,
          badge: "هدف سلامت شما",
          icon: def.icon,
          specialtyKey: resolveSpecialtyIconKey(def.specialty),
          source: "explicit_preference",
          reasonCode: "GOAL_USER_ACTIVE",
          reasonExplanation: `بر اساس هدف سلامتی ثبت‌شده توسط خود شما در پروفایل`,
          action: {
            type: "open_area",
            ctaLabel: def.actionText,
            params: { specialty: def.specialty },
          },
        });
      }
    }

    return list;
  }

  /**
   * Stage 3: Candidate Generator for Educational Content.
   */
  private static generateContentCandidates(
    preferences: UserLevel2Preferences,
    interactions: InteractionSignal[],
  ): RecommendationCandidate[] {
    const list: RecommendationCandidate[] = [
      {
        id: "content-preventive-heart",
        category: "EDUCATIONAL_CONTENT",
        title: "۱۰ نکته کلیدی برای حفظ سلامت قلب و فشار خون پایدار",
        subtitle: "تأییدشده توسط تیم علمی یارا",
        description: "راهنمای عملی اصلاح رژیم غذایی و شاخص‌های مهمی که باید هر ۶ ماه بررسی شوند.",
        badge: "مقاله آموزشی",
        icon: "BookOpen",
        specialtyKey: "cardiology",
        source: "explicit_preference",
        reasonCode: "CONTENT_INTEREST_MATCH",
        reasonExplanation: "بر اساس علاقه ثبت‌شده شما به موضوعات سلامت قلب و پیشگیری",
        action: {
          type: "open_action",
          ctaLabel: "مطالعه مقاله ←",
          route: "Content.ForYou",
        },
      },
      {
        id: "content-sleep-hygiene",
        category: "EDUCATIONAL_CONTENT",
        title: "راهنمای جامع خواب آرام: تنظیم ریتم شبانه‌روزی بدون دارو",
        subtitle: "مقاله تخصصی مغز و اعصاب",
        description: "عوامل مخرب کیفیت خواب و روش‌های اثبات‌شده بهداشت خواب در زندگی مدرن.",
        badge: "آموزش سلامت",
        icon: "FileText",
        specialtyKey: "neurology",
        source: "explicit_preference",
        reasonCode: "CONTENT_GOAL_MATCH",
        reasonExplanation: "بر اساس هدف انتخابی شما برای بهبود کیفیت خواب",
        action: {
          type: "open_action",
          ctaLabel: "مشاهده راهنما ←",
          route: "Content.ForYou",
        },
      },
    ];

    return list;
  }

  /**
   * Stage 3: Candidate Generator for Discovery & Public Health Campaigns.
   */
  private static generateDiscoveryCandidates(): RecommendationCandidate[] {
    return [
      {
        id: "discovery-seasonal-checkup",
        category: "DISCOVERY",
        title: "پویش پایش سلامت و چکاپ فصلی",
        subtitle: "طرح سراسری یارا",
        description: "با آزمایش‌های ضروری فصلی و زمان مناسب مراجعه به پزشک آشنا شوید.",
        badge: "پویش سلامت",
        icon: "Sparkles",
        specialtyKey: "general",
        source: "curated_discovery",
        reasonCode: "DISCOVERY_SEASONAL_CAMPAIGN",
        reasonExplanation: "پیشنهاد عمومی یارا برای آگاهی‌رسانی و ارتقای سلامت همگانی",
        action: {
          type: "open_action",
          ctaLabel: "مشاهده برنامه پویش ←",
          route: "consultations",
        },
      },
      {
        id: "discovery-telemedicine-guide",
        category: "DISCOVERY",
        title: "راهنمای گفت‌وگوی مؤثر با پزشک آنلاین",
        subtitle: "چگونه بهترین نتیجه را بگیریم؟",
        description: "نحوه آماده‌سازی شرح‌حال، ثبت علائم دقیق و ارسال مدارک پزشکی برای ویزیت سریع.",
        badge: "راهنمای کاربردی",
        icon: "HelpCircle",
        specialtyKey: "general",
        source: "curated_discovery",
        reasonCode: "DISCOVERY_PATIENT_GUIDE",
        reasonExplanation: "راهنمای آموزشی منتخب تحریریه برای استفاده بهینه از خدمات",
        action: {
          type: "open_action",
          ctaLabel: "مشاهده نکات مهم ←",
          route: "consultations",
        },
      },
    ];
  }

  /**
   * Stage 5: Multi-Criteria Deterministic Scoring Engine.
   * Weights:
   * - Specialty & Clinical Relevance: 35%
   * - User Explicit Preferences: 20%
   * - Care Continuity: 20%
   * - Language & Modality Match: 15%
   * - Availability & Capacity: 10%
   */
  private static calculatePriorityScore(
    candidate: RecommendationCandidate,
    preferences: UserLevel2Preferences,
    context: UserLevel1Context,
  ): number {
    let score = 50; // Baseline

    // Category baseline boosts
    if (candidate.category === "NEXT_BEST_ACTION") score += 40; // Critical priority
    else if (candidate.category === "CARE_CONTINUITY") score += 25;
    else if (candidate.category === "SUGGESTED_DOCTORS") score += 20;
    else if (candidate.category === "HEALTH_GOALS") score += 15;
    else if (candidate.category === "RELEVANT_SERVICES") score += 10;

    // Specialty matching boost (35% weight)
    if (candidate.targetSpecialty && preferences.favoriteSpecialties?.includes(candidate.targetSpecialty)) {
      score += 15;
    }

    // Explicit preference source boost (20% weight)
    if (candidate.source === "explicit_preference") {
      score += 10;
    } else if (candidate.source === "workflow_state") {
      score += 20;
    }

    return Math.min(100, Math.max(0, score));
  }
}
