import type { SpecialtyIconKey } from "@/src/components/ui/SpecialtyIcon";
import type { IconName } from "@/src/components/ui/AppIcon";

/**
 * ============================================================================
 * YARA «برای شما» (For You) & Care Intelligence Specification
 * ============================================================================
 *
 * 1. Level 1: Low-Sensitivity Baseline Context
 * 2. Level 2: Explicit User Preferences & Health Goals
 * 3. Level 3: Authorized Care & Clinical Context (Authorized Care Context)
 * 4. Level 4: Behavioral & Interaction Data (Privacy-Preserved, Zero-Inference)
 */

export type AgeBracket = "child" | "adolescent" | "adult_young" | "adult_middle" | "senior";
export type PreferredModality = "all" | "text" | "phone" | "video" | "in_person";
export type DoctorGenderPreference = "any" | "female" | "male";
export type PersonalizationLevel = "limited" | "balanced" | "extensive";

export interface UserLevel1Context {
  preferredLanguage: string; // e.g. "fa"
  country: string; // e.g. "IR"
  city?: string; // e.g. "تهران"
  ageBracket?: AgeBracket;
  preferredModality: PreferredModality;
  accessibilityNeeds?: {
    largeText?: boolean;
    highContrast?: boolean;
    audioAssistance?: boolean;
  };
  timeZone: string; // e.g. "Asia/Tehran"
}

export interface UserLevel2Preferences {
  favoriteSpecialties: string[]; // e.g. ["قلب و عروق", "پوست و مو"]
  preferredModality: PreferredModality;
  doctorLanguage: string[]; // e.g. ["fa", "en"]
  doctorGenderPreference: DoctorGenderPreference;
  preferredTimeSlots: ("morning" | "afternoon" | "evening" | "weekend")[];
  priceRange?: {
    min?: number;
    max?: number;
  };
  healthGoals: HealthGoalKey[];
  contentInterests: string[];
  preferredContentType: ("article" | "video" | "guide" | "checklist")[];
  personalizationLevel: PersonalizationLevel;
}

export type HealthGoalKey =
  | "sleep_quality"
  | "healthy_nutrition"
  | "physical_activity"
  | "cardiovascular_health"
  | "stress_mental_wellness"
  | "blood_sugar_control"
  | "weight_management"
  | "preventative_screenings";

export interface HealthGoalDefinition {
  key: HealthGoalKey;
  title: string;
  description: string;
  icon: IconName;
  specialtyKey: SpecialtyIconKey;
}

export interface AuthorizedCareContext {
  activeWorkflows: {
    caseId: string;
    specialty: string;
    step: "intake" | "payment_pending" | "waiting_doctor" | "action_required" | "followup_ready";
    doctorDisplayName?: string;
    lastUpdatedAt: string;
    expiresAt?: string;
  }[];
  activePrescriptions: {
    id: string;
    name: string;
    scheduleDescription: string;
    needsRefill?: boolean;
  }[];
  followupReminders: {
    id: string;
    title: string;
    dueDays: number;
    doctorName?: string;
    specialty: string;
  }[];
}

export interface InteractionSignal {
  type: "search" | "view_doctor" | "view_content" | "save_content" | "dismiss_rec" | "complete_action";
  targetId: string;
  targetLabel: string;
  timestamp: string;
}

/**
 * ============================================================================
 * Consent & Governance Models
 * ============================================================================
 */
export interface PersonalizationConsentState {
  serviceDelivery: boolean; // Mandatory for care delivery
  personalization: boolean; // Opt-in / toggleable
  useExplicitPreferences: boolean; // Specialties, modalities, doctor gender
  useInteractions: boolean; // Searches, viewed doctors, saved content
  useAuthorizedCareContext: boolean; // Active workflows & follow-ups
  research: boolean; // Explicit opt-in for scientific study
  marketing: boolean; // Commercial notifications (strictly separated)
  thirdPartyAccess: boolean; // Delegate / family access
  consentVersion: string;
  lastUpdatedAt: string;
}

/**
 * ============================================================================
 * The 8 Standard Final Categories
 * ============================================================================
 */
export type RecommendationCategory =
  | "NEXT_BEST_ACTION" // ۱. قدم بعدی شما
  | "SUGGESTED_DOCTORS" // ۲. پزشکان مناسب شما
  | "CARE_CONTINUITY" // ۳. ادامه مراقبت شما
  | "RELEVANT_SERVICES" // ۴. خدمات مرتبط با شما
  | "HEALTH_GOALS" // ۵. اهداف سلامت شما
  | "EDUCATIONAL_CONTENT" // ۶. مطالب و آموزش‌های مرتبط
  | "DISCOVERY" // ۷. پیشنهادهای تازه برای کشف
  | "HISTORY_FEEDBACK"; // ۸. تاریخچه و بازخورد پیشنهادها

export interface RecommendationReason {
  code: string;
  humanExplanation: string;
  evidenceSource: "explicit_preference" | "workflow_state" | "interaction_history" | "authorized_care" | "curated_discovery";
  evidenceMetric?: string;
  verifiedAt: string;
  rulesVersion: string;
}

export interface RecommendationAction {
  type: "navigate" | "open_doctor" | "open_action" | "open_area" | "open_url" | "custom";
  ctaLabel: string;
  route?: string;
  params?: Record<string, unknown>;
}

export interface RecommendationItem {
  id: string;
  category: RecommendationCategory;
  title: string;
  subtitle?: string;
  description: string;
  badge?: string;
  icon: IconName;
  specialtyKey?: SpecialtyIconKey;
  reason: RecommendationReason;
  action: RecommendationAction;
  priorityScore: number; // 0 to 100
  createdAt: string;
  expiresAt?: string;
  isDismissed?: boolean;
  isCompleted?: boolean;
}

export interface RecommendationCandidate {
  id: string;
  category: RecommendationCategory;
  title: string;
  subtitle?: string;
  description: string;
  badge?: string;
  icon: IconName;
  specialtyKey?: SpecialtyIconKey;
  source: RecommendationReason["evidenceSource"];
  reasonCode: string;
  reasonExplanation: string;
  action: RecommendationAction;
  targetSpecialty?: string;
  targetCity?: string;
  targetModality?: PreferredModality;
  doctorVerified?: boolean;
  hasCapacity?: boolean;
  scientificApproved?: boolean;
  expirationHours?: number;
}

export interface RecommendationFeedbackRecord {
  recommendationId: string;
  action: "dismissed" | "completed" | "helpful" | "not_helpful";
  reasonText?: string;
  timestamp: string;
}

export interface RecommendationAuditRecord {
  id: string;
  recommendationId: string;
  category: RecommendationCategory;
  reasonCode: string;
  consentGranted: boolean;
  dataSourcesUsed: string[];
  evaluatedAt: string;
  rulesVersion: string;
}
