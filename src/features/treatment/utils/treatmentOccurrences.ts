import type { ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";
import { localOccurrenceId } from "@/src/features/reminder/local/localMedicationReminder.types";
import type { TreatmentPlanItem } from "../state/treatmentPlanStore";
import type { CustomMeasurementDefinition } from "../state/customMeasurementStore";

export function buildLocalTreatmentPlanOccurrences(
  plans: TreatmentPlanItem[],
  day: Date,
  now: Date = new Date(),
): ReminderOccurrence[] {
  const results: ReminderOccurrence[] = [];

  for (const plan of plans) {
    if (plan.activeState === "paused" || plan.activeState === "cancelled") {
      continue;
    }

    const times =
      plan.times && plan.times.length > 0
        ? plan.times
        : ["08:00"];

    for (const timeStr of times) {
      const parts = timeStr.split(":");
      const hour = parseInt(parts[0] || "8", 10);
      const minute = parseInt(parts[1] || "0", 10);

      const dueAt = new Date(day);
      dueAt.setHours(hour, minute, 0, 0);

      const dueKey = dueAt.toISOString();
      const action = plan.occurrenceActions?.[dueKey];

      const status =
        action?.status === "completed"
          ? "COMPLETED"
          : action?.status === "skipped"
            ? "SKIPPED"
            : dueAt.getTime() <= now.getTime()
              ? "DUE"
              : "PENDING";

      const entityType =
        plan.sectionId === "measurement"
          ? "measurement_plan"
          : plan.sectionId === "activities"
            ? "activity_plan"
            : "symptom_plan";

      results.push({
        occurrence_id: localOccurrenceId(plan.id, dueAt),
        reminder_id: `local-plan-${plan.id}`,
        patient_id: plan.patientId || "",
        due_at: dueKey,
        status,
        actioned_at: action?.actionedAt,
        override_time: action?.overrideTime,
        override_dose: action?.overrideDose,
        note: action?.note,
        reminder: {
          entity_type: entityType,
          entity_id: plan.id,
          title: plan.title,
          custom_name: plan.title,
          display_name: plan.title,
          schedule_config: {
            quantity_per_dose: plan.unitCode ? `۱ ${plan.unitCode}` : undefined,
            metadata: {
              title: plan.title,
              measurement_name: plan.title,
              activity_name: plan.title,
              symptom_name: plan.title,
              displayName: plan.title,
              unitCode: plan.unitCode,
              category: plan.category,
              metric_type: "completion",
            },
          },
          metadata: {
            title: plan.title,
            measurement_name: plan.title,
            activity_name: plan.title,
            symptom_name: plan.title,
            displayName: plan.title,
            unitCode: plan.unitCode,
            category: plan.category,
            metric_type: "completion",
          },
          entity: {
            name: plan.title,
            custom_name: plan.title,
            unit: plan.unitCode,
            category: plan.category,
          },
        },
      });
    }
  }

  return results.sort((a, b) => a.due_at.localeCompare(b.due_at));
}

/**
 * Filter out unconfigured or deleted non-medication server occurrences (e.g. dummy seed measurement
 * "تعداد تنفس در دقیقه" when the user has no such measurement in Treatment).
 */
export function filterStaleTreatmentServerOccurrences(
  server: ReminderOccurrence[],
  plans: TreatmentPlanItem[],
  customMeasurements: CustomMeasurementDefinition[],
  deletedPlanIds: string[],
  deletedPlanTitles: string[],
): ReminderOccurrence[] {
  const planTitles = new Set(
    plans.map((p) => p.title.trim().toLowerCase()),
  );
  const planIds = new Set(plans.map((p) => p.id));
  const customTitles = new Set(
    customMeasurements.map((cm) => cm.displayName.trim().toLowerCase()),
  );
  const customIds = new Set(customMeasurements.map((cm) => cm.id));

  const deletedIdsSet = new Set(deletedPlanIds);
  const deletedTitlesSet = new Set(
    deletedPlanTitles.map((t) => t.trim().toLowerCase()),
  );

  return server.filter((occ) => {
    const entityType = occ.reminder?.entity_type;
    // Medications are managed by suppressStaleServerOccurrences in localMedicationOccurrenceView
    if (entityType === "medication_plan" || entityType === "medication") {
      return true;
    }

    const entityId = occ.reminder?.entity_id ?? occ.reminder_id;
    const titleCandidates = [
      occ.reminder?.schedule_config?.metadata?.measurement_name,
      occ.reminder?.schedule_config?.metadata?.activity_name,
      occ.reminder?.schedule_config?.metadata?.symptom_name,
      occ.reminder?.metadata?.measurement_name,
      occ.reminder?.metadata?.activity_name,
      occ.reminder?.metadata?.symptom_name,
      occ.reminder?.metadata?.displayName,
      occ.reminder?.metadata?.title,
      occ.reminder?.title,
      occ.reminder?.custom_name,
      occ.reminder?.entity?.name,
      occ.reminder?.entity?.custom_name,
    ];

    const title = titleCandidates
      .find((t) => typeof t === "string" && t.trim().length > 0)
      ?.trim()
      .toLowerCase();

    // If explicitly deleted by user, suppress it
    if (entityId && deletedIdsSet.has(entityId)) return false;
    if (title && deletedTitlesSet.has(title)) return false;

    // For measurement_plan: must match a registered plan in treatmentPlans or customMeasurements
    if (entityType === "measurement_plan" || entityType === "measurement") {
      const hasPlan =
        (entityId && (planIds.has(entityId) || customIds.has(entityId))) ||
        (title && (planTitles.has(title) || customTitles.has(title)));
      return Boolean(hasPlan);
    }

    // For activity_plan: must match a registered plan in treatmentPlans
    if (entityType === "activity_plan" || entityType === "activity") {
      const hasPlan =
        (entityId && planIds.has(entityId)) ||
        (title && planTitles.has(title));
      return Boolean(hasPlan);
    }

    // For symptom_plan: must match a registered plan in treatmentPlans
    if (entityType === "symptom_plan" || entityType === "symptom") {
      const hasPlan =
        (entityId && planIds.has(entityId)) ||
        (title && planTitles.has(title));
      return Boolean(hasPlan);
    }

    return true;
  });
}
