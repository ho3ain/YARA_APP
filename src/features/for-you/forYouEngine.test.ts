import { PrivacyGovernanceEngine } from "./engine/PrivacyGovernanceEngine";
import { CareIntelligenceEngine } from "./engine/CareIntelligenceEngine";
import { PersonalizationEngine } from "./engine/PersonalizationEngine";
import { useForYouStore } from "./store/forYouStore";
import type {
  PersonalizationConsentState,
  RecommendationCandidate,
  UserLevel1Context,
  UserLevel2Preferences,
} from "./types";
import type { PublicProfessional } from "@/src/features/professionals/types";

describe("YARA For You & Care Intelligence Engine Acceptance Criteria", () => {
  const defaultContext: UserLevel1Context = {
    preferredLanguage: "fa",
    country: "IR",
    city: "تهران",
    ageBracket: "adult_young",
    preferredModality: "all",
    timeZone: "Asia/Tehran",
  };

  const defaultPreferences: UserLevel2Preferences = {
    favoriteSpecialties: ["قلب و عروق", "پوست و مو"],
    preferredModality: "all",
    doctorLanguage: ["fa"],
    doctorGenderPreference: "any",
    preferredTimeSlots: ["morning"],
    healthGoals: ["cardiovascular_health", "sleep_quality"],
    contentInterests: ["پیشگیری"],
    preferredContentType: ["guide"],
    personalizationLevel: "balanced",
  };

  const fullConsent: PersonalizationConsentState = {
    serviceDelivery: true,
    personalization: true,
    useExplicitPreferences: true,
    useInteractions: true,
    useAuthorizedCareContext: true,
    research: false,
    marketing: false,
    thirdPartyAccess: false,
    consentVersion: "2026.11.1",
    lastUpdatedAt: new Date().toISOString(),
  };

  const optOutConsent: PersonalizationConsentState = {
    ...fullConsent,
    personalization: false,
    useExplicitPreferences: false,
    useInteractions: false,
    useAuthorizedCareContext: false,
  };

  const verifiedDoctor: PublicProfessional = {
    id: "doc-1",
    role: "doctor",
    display_name: "دکتر سارا احمدی",
    license_number: "12345",
    identity_verified: true,
    headline: "متخصص قلب و عروق",
    about: "",
    city: "تهران",
    practice_address: "",
    specialties: ["قلب و عروق"],
    skills: [],
    languages: ["fa"],
    education: [],
    experience: [],
    awards: [],
    avatar_url: null,
    banner_url: null,
    claims_source: "self_declared",
    consultation: {
      direct_booking_enabled: true,
      provider_selection_enabled: true,
    },
  };

  const unverifiedDoctor: PublicProfessional = {
    ...verifiedDoctor,
    id: "doc-unverified",
    display_name: "پزشک بدون تأیید",
    identity_verified: false,
  };

  beforeEach(() => {
    useForYouStore.getState().resetAll();
  });

  // Criterion 1: Opt-out of personalization does NOT block core service delivery
  it("Criterion 1: allows Next Best Action workflow and discovery when personalization is disabled", () => {
    const result = PersonalizationEngine.runPipeline({
      context: defaultContext,
      preferences: defaultPreferences,
      consent: optOutConsent,
      recentInteractions: [],
      dismissedIds: [],
      completedIds: [],
      resumeCase: {
        caseId: "case-100",
        specialty: "قلب و عروق",
        statusText: "در انتظار تکمیل",
      },
    });

    // Next Best Action (service delivery) is preserved
    expect(result.sections.NEXT_BEST_ACTION.length).toBeGreaterThan(0);
    expect(result.sections.NEXT_BEST_ACTION[0].id).toContain("case-100");

    // Curated discovery is preserved
    expect(result.sections.DISCOVERY.length).toBeGreaterThan(0);

    // Profile-inferred suggestions (e.g. favorite specialties) are blocked
    expect(result.sections.SUGGESTED_DOCTORS.length).toBe(0);
    expect(result.sections.HEALTH_GOALS.length).toBe(0);
  });

  // Criterion 2: No sensitive health data processed without valid consent
  it("Criterion 2: blocks authorized care recommendations when care context consent is false", () => {
    const noCareConsent: PersonalizationConsentState = {
      ...fullConsent,
      useAuthorizedCareContext: false,
    };

    const cand: RecommendationCandidate = {
      id: "care-rec-1",
      category: "CARE_CONTINUITY",
      title: "پیگیری نوبت",
      description: "بر اساس پرونده مراقبتی شما",
      icon: "CalendarCheck",
      source: "authorized_care",
      reasonCode: "CARE_FOLLOWUP",
      reasonExplanation: "توصیه ثبت‌شده در پرونده",
      action: { type: "open_action", ctaLabel: "مشاهده" },
    };

    const allowed = PrivacyGovernanceEngine.isCandidatePermitted(cand, noCareConsent);
    expect(allowed).toBe(false);
  });

  // Criterion 3: Behavioral non-inference rule (search query != medical diagnosis)
  it("Criterion 3: sanitizes behavioral explanations and never classifies search as a disease", () => {
    const rawExplanation = "بر اساس بیماری شما که تشخیص داده شده است";
    const sanitized = PrivacyGovernanceEngine.sanitizeExplanation(
      rawExplanation,
      "interaction_history",
    );

    expect(sanitized).not.toContain("بیماری شما");
    expect(sanitized).not.toContain("تشخیص داده شده");
    expect(sanitized).toBe("بر اساس جست‌وجوها و تعاملات اخیر شما در سامانه");
  });

  // Criterion 4: Unverified doctor is strictly filtered out by hard gates
  it("Criterion 4: never recommends an unverified doctor even if specialty matches", () => {
    const result = PersonalizationEngine.runPipeline({
      context: defaultContext,
      preferences: defaultPreferences,
      consent: fullConsent,
      recentInteractions: [],
      dismissedIds: [],
      completedIds: [],
      availableDoctors: [unverifiedDoctor, verifiedDoctor],
    });

    const docIds = result.allRecommendations.map((r) => r.id);
    expect(docIds).not.toContain(`doc-verified-${unverifiedDoctor.id}`);
    expect(docIds).toContain(`doc-verified-${verifiedDoctor.id}`);
  });

  // Criterion 5: Dismissed and completed recommendations are not repeated
  it("Criterion 5: suppresses dismissed and completed recommendation items", () => {
    const testId = "doc-fav-قلب و عروق";

    const resultBefore = PersonalizationEngine.runPipeline({
      context: defaultContext,
      preferences: defaultPreferences,
      consent: fullConsent,
      recentInteractions: [],
      dismissedIds: [],
      completedIds: [],
    });
    expect(resultBefore.allRecommendations.some((r) => r.id === testId)).toBe(true);

    const resultAfterDismiss = PersonalizationEngine.runPipeline({
      context: defaultContext,
      preferences: defaultPreferences,
      consent: fullConsent,
      recentInteractions: [],
      dismissedIds: [testId],
      completedIds: [],
    });
    expect(resultAfterDismiss.allRecommendations.some((r) => r.id === testId)).toBe(false);
  });

  // Criterion 6: Account/profile isolation clears store
  it("Criterion 6: clears all store state on reset/logout", () => {
    const store = useForYouStore.getState();
    store.updatePreferences({ favoriteSpecialties: ["تغذیه"] });
    store.dismissRecommendation("item-1", "علاقه‌ای ندارم");

    expect(useForYouStore.getState().preferences.favoriteSpecialties).toContain("تغذیه");
    expect(useForYouStore.getState().dismissedRecommendationIds).toContain("item-1");

    store.resetAll();

    expect(useForYouStore.getState().dismissedRecommendationIds).toHaveLength(0);
    expect(useForYouStore.getState().feedbackRecords).toHaveLength(0);
  });

  // Criterion 7: Revoking consent immediately stops optional processing
  it("Criterion 7: immediately drops interaction-based recommendations when useInteractions is toggled off", () => {
    const noInteractionsConsent: PersonalizationConsentState = {
      ...fullConsent,
      useInteractions: false,
    };

    const cand: RecommendationCandidate = {
      id: "search-rec-1",
      category: "SUGGESTED_DOCTORS",
      title: "متخصصان چشم",
      description: "بر اساس جست‌وجوی شما",
      icon: "Search",
      source: "interaction_history",
      reasonCode: "INTERACTION_RECENT_SEARCH",
      reasonExplanation: "بر اساس جست‌وجوی شما",
      action: { type: "open_area", ctaLabel: "مشاهده" },
    };

    const allowed = PrivacyGovernanceEngine.isCandidatePermitted(cand, noInteractionsConsent);
    expect(allowed).toBe(false);
  });

  // Criterion 8: Deterministic multi-criteria ranking boosts workflow and preferences
  it("Criterion 8: ranks Next Best Action with highest priority score", () => {
    const result = PersonalizationEngine.runPipeline({
      context: defaultContext,
      preferences: defaultPreferences,
      consent: fullConsent,
      recentInteractions: [],
      dismissedIds: [],
      completedIds: [],
      resumeCase: {
        caseId: "case-urgent-1",
        specialty: "قلب و عروق",
      },
    });

    const urgentAction = result.sections.NEXT_BEST_ACTION[0];
    const generalDiscovery = result.sections.DISCOVERY[0];

    expect(urgentAction.priorityScore).toBeGreaterThan(generalDiscovery.priorityScore);
  });

  // Criterion 9: Explainability with valid reason code on every item
  it("Criterion 9: provides transparent reason code and rules version for all recommendations", () => {
    const result = PersonalizationEngine.runPipeline({
      context: defaultContext,
      preferences: defaultPreferences,
      consent: fullConsent,
      recentInteractions: [],
      dismissedIds: [],
      completedIds: [],
      availableDoctors: [verifiedDoctor],
    });

    for (const item of result.allRecommendations) {
      expect(item.reason.code).toBeTruthy();
      expect(item.reason.humanExplanation).toBeTruthy();
      expect(item.reason.evidenceSource).toBeTruthy();
      expect(item.reason.rulesVersion).toBe("2026.11-R1");
    }
  });

  // Criterion 10: Care Intelligence accurately detects uncompleted consultation steps
  it("Criterion 10: detects pending payments and follow-ups in authorized care context", () => {
    const actions = CareIntelligenceEngine.detectWorkflowActions(
      {
        activeWorkflows: [
          {
            caseId: "wf-1",
            specialty: "غدد",
            step: "payment_pending",
            lastUpdatedAt: new Date().toISOString(),
          },
          {
            caseId: "wf-2",
            specialty: "پوست",
            step: "waiting_doctor",
            lastUpdatedAt: new Date().toISOString(),
          },
        ],
        activePrescriptions: [],
        followupReminders: [
          {
            id: "rem-1",
            title: "ارسال جواب آزمایش قند خون",
            dueDays: 3,
            specialty: "غدد و متابولیسم",
          },
        ],
      },
      null,
    );

    expect(actions).toHaveLength(3);
    expect(actions.some((a) => a.reasonCode === "WORKFLOW_PENDING_PAYMENT")).toBe(true);
    expect(actions.some((a) => a.reasonCode === "WORKFLOW_IN_REVIEW")).toBe(true);
    expect(actions.some((a) => a.reasonCode === "CARE_SCHEDULED_FOLLOWUP")).toBe(true);
  });
});
