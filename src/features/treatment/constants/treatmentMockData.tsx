import type { TreatmentSectionItemsMap } from "../types/treatment.types";

export const treatmentMockData: TreatmentSectionItemsMap = {
  medication: [
    {
      id: "medication-1",
      sectionId: "medication",
      type: "medication",
      title: "متفورمین ۵۰۰",
      subtitle: "بعد از صبحانه",
      value: "۱ عدد",
      timeLabel: "هر روز ساعت ۸ صبح",
      createdAt: "2026-06-24T08:00:00.000Z",
    },
  ],

  measurement: [
    {
      id: "measurement-1",
      sectionId: "measurement",
      type: "measurement",
      title: "قند خون ناشتا",
      subtitle: "اندازه‌گیری صبحگاهی",
      value: "۱۱۲",
      unit: "mg/dL",
      timeLabel: "امروز",
      createdAt: "2026-06-24T07:30:00.000Z",
    },
  ],

  activities: [],

  mood: [],
};
