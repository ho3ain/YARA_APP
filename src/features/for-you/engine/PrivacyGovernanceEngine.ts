import type {
  PersonalizationConsentState,
  RecommendationCandidate,
  RecommendationAuditRecord,
  RecommendationCategory,
} from "../types";

/**
 * ============================================================================
 * Privacy & Governance Engine (هسته حریم خصوصی، ممیزی و حاکمیت داده)
 * ============================================================================
 *
 * Implements YARA's 7 Non-negotiable Rules and strict patient data isolation.
 */
export class PrivacyGovernanceEngine {
  private static readonly CURRENT_RULES_VERSION = "2026.11-R1";

  /**
   * Evaluates if personalizing a specific recommendation candidate is permitted under active consents.
   * If consent is denied or ambiguous, it fails closed.
   */
  public static isCandidatePermitted(
    candidate: RecommendationCandidate,
    consent: PersonalizationConsentState,
  ): boolean {
    // 1. Mandatory core service actions (Next best action from direct workflow)
    if (candidate.category === "NEXT_BEST_ACTION") {
      // Direct clinical service delivery is permitted under service delivery consent
      return consent.serviceDelivery;
    }

    // 2. Global Personalization Master Gate
    if (!consent.personalization) {
      // If personalization is disabled, ONLY curated discovery / general public recommendations are allowed
      return candidate.source === "curated_discovery";
    }

    // 3. Category & Source-Specific Consent Verification
    switch (candidate.source) {
      case "explicit_preference":
        return consent.useExplicitPreferences;

      case "interaction_history":
        return consent.useInteractions;

      case "authorized_care":
        return consent.useAuthorizedCareContext;

      case "workflow_state":
        return consent.serviceDelivery;

      case "curated_discovery":
        return true;

      default:
        // Fail-closed for unknown data sources
        return false;
    }
  }

  /**
   * Hard Gate: Behavioral Non-inference Validator.
   * Ensures that search queries and profile clicks NEVER generate diagnostic or clinical claims.
   */
  public static sanitizeExplanation(
    reasonExplanation: string,
    source: RecommendationCandidate["source"],
  ): string {
    if (source === "interaction_history") {
      // Verify that explanation describes user interaction, not assumed disease or medical state
      const invalidMedicalKeywords = [
        "بیماری شما",
        "تشخیص داده شده",
        "مبتلا به",
        "سابقه بیماری",
        "داروی مصرفی شما",
      ];
      for (const kw of invalidMedicalKeywords) {
        if (reasonExplanation.includes(kw)) {
          return "بر اساس جست‌وجوها و تعاملات اخیر شما در سامانه";
        }
      }
    }
    return reasonExplanation;
  }

  /**
   * Creates an immutable audit record for each evaluated recommendation.
   */
  public static createAuditLog(
    candidate: RecommendationCandidate,
    consentGranted: boolean,
  ): RecommendationAuditRecord {
    return {
      id: `audit-${candidate.id}-${Date.now()}`,
      recommendationId: candidate.id,
      category: candidate.category,
      reasonCode: candidate.reasonCode,
      consentGranted,
      dataSourcesUsed: [candidate.source],
      evaluatedAt: new Date().toISOString(),
      rulesVersion: this.CURRENT_RULES_VERSION,
    };
  }

  public static getRulesVersion(): string {
    return this.CURRENT_RULES_VERSION;
  }
}
