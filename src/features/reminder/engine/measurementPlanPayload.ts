import type { CreateMeasurementPlanDto } from "@/src/lib/api/endpoints/measurement";
import type { ReminderDraft } from "../types/reminderDraft.types";

/** Translate only the schedules the measurement API actually supports. */
export function buildMeasurementPlanPayload(draft: ReminderDraft, startDate: string): CreateMeasurementPlanDto {
  const measurement = draft.measurementDetails;
  if (draft.targetType !== "measurement" || !measurement) throw new Error("measurement details required");
  const frequency = draft.pattern === "none" ? "as_needed" : draft.pattern === "weekly" ? "specific_weekdays" : draft.pattern === "everyXDays" ? "every_x_days" : draft.pattern === "daily" || draft.pattern === "onceDaily" || draft.pattern === "twiceDaily" ? "daily" : null;
  if (!frequency) throw new Error("unsupported measurement pattern");

  const isCustom = Boolean(
    measurement.isCustom ||
      !measurement.definitionId ||
      measurement.definitionId === "custom" ||
      measurement.definitionId.startsWith("custom-"),
  );
  const validDefinitionId =
    !isCustom && measurement.definitionId ? measurement.definitionId : undefined;

  return {
    measurement_definition_id: validDefinitionId,
    custom_name: isCustom ? measurement.displayName : undefined,
    selected_unit_code: measurement.unitCode,
    frequency_type: frequency,
    times_of_day: frequency === "as_needed" ? undefined : draft.schedule?.times?.map(t => `${String(t.hour).padStart(2, "0")}:${String(t.minute).padStart(2, "0")}:00`),
    ...(frequency === "specific_weekdays" ? { week_days: draft.schedule?.daysOfWeek } : {}),
    ...(frequency === "every_x_days" ? { every_x_days: draft.schedule?.everyXDays } : {}),
    target_config: measurement.targetConfig,
    reminder_enabled: frequency !== "as_needed",
    start_date: startDate,
  };
}
