import { Routes } from "@/src/navigation/routes";
/**
 * Contract lock for the Service Hub readiness registry.
 *
 * Guarantees that NO capability from the MASTER EXECUTION PROMPT was dropped
 * because its backend/route is missing, and that no unready capability is
 * accidentally actionable.
 */
import {
  READINESS_CHIP,
  READINESS_LABELS,
  SERVICE_HUB_CATEGORIES,
  SERVICE_HUB_FEATURES,
  featuresByGroup,
  isActionable,
} from "./serviceHubCatalog";

const REQUIRED_IDS = [
  // Header / Quick Actions
  "header_notifications",
  "header_pending",
  "header_pro_status",
  "quick_pharmacist_consultation",
  "quick_track_requests",
  "quick_refill_inventory",
  "quick_pro",
  "quick_support_tickets",
  "quick_care_circle",
  "quick_book_doctor",
  "quick_doctor_communication",
  "quick_health_store",
  "quick_saved",
  "quick_wallet",
  "quick_help_center",
  // Recommendations
  "recommendations_engine",
  "recommendation_refill_timing",
  "recommendation_appointment",
  "recommendation_consultation",
  "recommendation_continue_path",
  "recommendation_pro",
  // Specialist
  "pharmacist_directory",
  "pharmacist_search",
  "pharmacist_profile",
  "pharmacist_new_request",
  "pharmacist_communication",
  "pharmacist_chat_history",
  "pharmacist_requests",
  "pharmacist_recommendations",
  "pharmacist_refill",
  "pharmacist_favorite",
  "doctor_directory",
  "doctor_search",
  "doctor_specialties",
  "doctor_profile",
  "doctor_booking",
  "doctor_communication",
  "doctor_requests",
  "doctor_history",
  "doctor_upcoming_appointments",
  "doctor_past_appointments",
  "doctor_follow_up",
  "doctor_favorite",
  "doctor_revisit",
  "other_nutrition",
  "other_psychology",
  "other_caregiving",
  "other_specialists",
  "other_future_consultations",
  // Pro
  "pro_intro",
  "pro_benefits",
  "pro_free_vs_pro",
  "pro_limits",
  "pro_purchase_cta",
  "pro_active_status",
  "pro_quota_used",
  "pro_quota_remaining",
  "pro_manage",
  "pro_expiring",
  "pro_renew_cta",
  // All services
  "all_doctor_services",
  "all_pharmacist_services",
  "all_medication_services",
  "all_consultation_services",
  "all_health_store",
  "all_pro",
  "all_family_care",
  "all_lab",
  "all_wellness",
  "all_other",
  "all_service_search",
  // My Activity
  "activity_submitted",
  "activity_pending",
  "activity_completed",
  "activity_cancelled",
  "activity_doctor_chats",
  "activity_pharmacist_chats",
  "activity_consultation_history",
  "activity_upcoming_appointments",
  "activity_past_appointments",
  "activity_favorites",
  "activity_purchased",
  "activity_order_status",
  "activity_payment_followup",
  "activity_specialist_followups",
  // Health Store
  "store_categories",
  "store_products",
  "store_details",
  "store_related",
  "store_featured",
  "store_repurchase",
  "store_previous_orders",
  "store_order_tracking",
  "store_cart",
  // Care Circle
  "care_family_access",
  "care_family_requests",
  "care_member_tracking",
  "care_suggestions",
  "care_permissions",
  "care_shared_tasks",
  "care_handovers",
  "care_calendar",
  "care_privacy_note",
  // Phase 3
  "future_smart_refill_reminder",
  "future_appointment_reminder",
  "future_personalized_discovery",
  "future_smart_search",
  "future_ai_concierge",
  "future_bundle_medication",
  "future_bundle_doctor",
  "future_bundle_family",
  "future_loyalty_points",
  "future_referral",
  "future_exclusive_offers",
  "future_personal_discounts",
  "future_loyalty_benefits",
  "future_save_specialists",
  "future_repeat_consultation",
  "future_post_consultation_followup",
  "future_prescription_review",
  "future_drug_interaction",
  "future_lab_services",
  "future_referral_services",
  "future_care_pathways",
];

describe("Service Hub feature registry", () => {
  it("is unique, non-empty and covers every required capability", () => {
    const ids = SERVICE_HUB_FEATURES.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(SERVICE_HUB_FEATURES.length).toBeGreaterThanOrEqual(
      REQUIRED_IDS.length,
    );
    for (const id of REQUIRED_IDS) {
      expect(ids).toContain(id);
    }
    expect(SERVICE_HUB_CATEGORIES.length).toBe(10);
  });

  it("never leaves a capability without a title/description/icon/status", () => {
    for (const f of SERVICE_HUB_FEATURES) {
      expect(f.title.length).toBeGreaterThan(0);
      expect(f.icon.length).toBeGreaterThan(0);
      expect(READINESS_LABELS[f.status]).toBeTruthy();
      expect(READINESS_CHIP[f.status]).toBeTruthy();
    }
  });

  it("keeps unready features honest and non-clickable", () => {
    for (const f of SERVICE_HUB_FEATURES) {
      const ready = isActionable(f.status);
      expect(typeof ready).toBe("boolean");
      if (!ready) {
        expect(f.reason?.length).toBeGreaterThan(0);
        expect(f.prerequisite?.length).toBeGreaterThan(0);
      }
    }
    expect(isActionable("READY")).toBe(true);
    expect(isActionable("PARTIALLY_READY")).toBe(true);
    expect(isActionable("NOT_READY")).toBe(false);
    expect(isActionable("BLOCKED")).toBe(false);
    expect(isActionable("COMING_SOON")).toBe(false);
  });

  it("enables doctor discovery only, retaining the consultation block", () => {
    const doctor = featuresByGroup("specialist").filter(
      (f) => f.specialist === "doctor",
    );
    expect(doctor.length).toBe(14);
    for (const f of doctor) {
      if (f.id === "doctor_hub") {
        expect(f.status).toBe("READY");
        expect(f.destination).toMatchObject({
          root: Routes.Root.HealthHubs,
          screen: Routes.HealthHubs.Doctor,
        });
      } else if (
        ["doctor_directory", "doctor_search", "doctor_profile"].includes(f.id)
      ) {
        expect(f.status).toBe("READY");
        expect(f.destination).toMatchObject({
          root: "Root.Professionals",
          screen: "Professionals.Directory",
          params: { role: "doctor" },
        });
      } else {
        expect(f.status).toBe("BLOCKED");
        expect(f.reason).toContain("doctor_enabled=false");
      }
    }
    expect(
      SERVICE_HUB_FEATURES.find((f) => f.id === "quick_book_doctor")?.status,
    ).toBe("BLOCKED");
  });

  it("does not invent a Pro purchase, a recommendation engine or a store", () => {
    expect(
      SERVICE_HUB_FEATURES.find((f) => f.id === "pro_purchase_cta")?.status,
    ).toBe("NOT_READY");
    expect(
      SERVICE_HUB_FEATURES.find((f) => f.id === "pro_renew_cta")?.status,
    ).toBe("NOT_READY");
    expect(
      SERVICE_HUB_FEATURES.find((f) => f.id === "recommendations_engine")
        ?.status,
    ).toBe("NOT_READY");
    expect(
      SERVICE_HUB_FEATURES.find((f) => f.id === "all_health_store")?.status,
    ).toBe("COMING_SOON");
  });
});
