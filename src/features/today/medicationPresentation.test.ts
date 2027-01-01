/**
 * Today rows must show the medication the user registered — name and
 * chosen appearance — in the pending list, the completed list and the
 * unresolved list alike. The local record is the latest edit, so it wins
 * over server hydration; server hydration covers synced records.
 */
import type { ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";
import {
  createInitialWizardDraft,
  type MedicationWizardDraft,
} from "../reminder/types/medicationWizard.types";
import { buildLocalMedicationReminderRecord } from "../reminder/local/localMedicationReminderStore";
import {
  buildLocalMedicationPresentationMap,
  localMedicationPresentationOfRecord,
  localPresentationForOccurrence,
  resolveOccurrenceAppearance,
  resolveOccurrenceTitle,
} from "./medicationPresentation";

const LOCAL_ID = "11111111-1111-4111-8111-111111111111";
const PM_ID = "22222222-2222-4222-8222-222222222222";
const PLAN_ID = "33333333-3333-4333-8333-333333333333";

function draft(): MedicationWizardDraft {
  return {
    ...createInitialWizardDraft(),
    medication: {
      medicationId: "med-1",
      medicationName: "متفورمین",
      isCustom: false,
      doseQuantity: 1,
      unitLabel: "قرص",
    },
    recipient: { name: "من", isSelf: true },
    frequencyMode: "twiceDaily",
    startDate: "2026-09-01",
    times: ["09:00", "21:00"],
    condition: { state: "PREFER_NOT_TO_SAY" },
  };
}

function record() {
  const base = buildLocalMedicationReminderRecord({
    draft: draft(),
    ownerUserId: "user-1",
    subjectPatientId: "patient-1",
    timezone: "Asia/Tehran",
    ids: {
      localId: LOCAL_ID,
      patientMedicationClientId: PM_ID,
      planClientId: PLAN_ID,
    },
  });
  return {
    ...base,
    medicationName: "متفورمین صبحانه",
    server: {
      ...base.server,
      planId: PLAN_ID,
      patientMedicationId: PM_ID,
    },
    submission: {
      ...base.submission,
      patientMedication: {
        ...base.submission.patientMedication,
        custom_name: "متفورمین صبحانه",
        appearance_icon: "pill",
        appearance_color: "mint",
      },
    },
    management: {
      ...base.management,
      appearanceIcon: "pill",
      appearanceColor: "mint",
    },
  };
}

function occurrence(partial: Partial<ReminderOccurrence> = {}): ReminderOccurrence {
  return {
    occurrence_id: "occ-server-1",
    reminder_id: "rem-1",
    patient_id: "patient-1",
    due_at: "2026-09-01T05:30:00.000Z",
    status: "COMPLETED",
    reminder: {
      entity_type: "medication_plan",
      entity_id: PLAN_ID,
      metadata: { patient_medication_id: PM_ID },
      entity: { patient_medication_id: PM_ID },
    },
    ...partial,
  } as ReminderOccurrence;
}

describe("localMedicationPresentationOfRecord", () => {
  it("reads the user-registered name and appearance", () => {
    const presentation = localMedicationPresentationOfRecord(record());
    expect(presentation.title).toBe("متفورمین صبحانه");
    expect(presentation.icon).toBe("pill");
    expect(presentation.color).toBe("mint");
  });
});

describe("completed rows resolve through the local twin", () => {
  it("shows the registered name instead of a placeholder", () => {
    const byKey = buildLocalMedicationPresentationMap([record()]);
    const local = localPresentationForOccurrence(occurrence(), byKey);
    expect(local?.title).toBe("متفورمین صبحانه");
    expect(resolveOccurrenceTitle(occurrence(), local)).toBe(
      "متفورمین صبحانه",
    );
  });

  it("keeps the custom appearance icon and color", () => {
    const byKey = buildLocalMedicationPresentationMap([record()]);
    const local = localPresentationForOccurrence(occurrence(), byKey);
    expect(resolveOccurrenceAppearance(occurrence(), local)).toEqual({
      icon: "pill",
      color: "mint",
    });
  });

  it("matches a local occurrence id", () => {
    const byKey = buildLocalMedicationPresentationMap([record()]);
    const localOccurrence = occurrence({
      occurrence_id: `local-${LOCAL_ID}-1788240600000`,
    });
    expect(localPresentationForOccurrence(localOccurrence, byKey)?.title).toBe(
      "متفورمین صبحانه",
    );
  });
});

describe("server hydration fallback", () => {
  it("uses the hydrated server name when there is no local twin", () => {
    const hydrated = occurrence({
      reminder: {
        entity_type: "medication_plan",
        entity_id: PLAN_ID,
        metadata: {
          medication_name: "لوزارتان شبانه",
          appearance_icon: "pill",
          appearance_color: "sky",
        },
        entity: { custom_name: "لوزارتان شبانه" },
      } as ReminderOccurrence["reminder"],
    });
    expect(resolveOccurrenceTitle(hydrated)).toBe("لوزارتان شبانه");
    expect(resolveOccurrenceAppearance(hydrated)).toEqual({
      icon: "pill",
      color: "sky",
    });
  });

  it("T-08: shows NO placeholder name when nothing resolves", () => {
    expect(resolveOccurrenceTitle(occurrence())).toBe("");
  });
});
