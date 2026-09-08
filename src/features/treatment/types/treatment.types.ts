export type TreatmentSectionId =
  | "medication"
  | "measurement"
  | "activities"
  | "mood";

export type TreatmentItemType =
  | "medication"
  | "measurement"
  | "activity"
  | "moodSymptom";

export type TreatmentSectionStatus = "empty" | "hasItems";

export type TreatmentItem = {
  id: string;
  sectionId: TreatmentSectionId;
  type: TreatmentItemType;
  title: string;
  subtitle?: string;
  value?: string;
  unit?: string;
  timeLabel?: string;
  createdAt: string;
};

export type TreatmentSectionViewModel = {
  id: TreatmentSectionId;
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
  startButtonLabel: string;
  addButtonLabel: string;
};

export type TreatmentSectionItemsMap = Record<
  TreatmentSectionId,
  TreatmentItem[]
>;

export type TreatmentExpandedSectionsState = Record<
  TreatmentSectionId,
  boolean
>;
