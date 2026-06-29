import { ReminderTargetType } from "./target";

export type ReminderReviewItem = {
  label: string;
  value: string;
};

export type ReminderReviewModel = {
  targetType: ReminderTargetType;

  title: string;

  recipientName: string;

  scheduleSummary: string;

  startDate: string;

  items: ReminderReviewItem[];
};
