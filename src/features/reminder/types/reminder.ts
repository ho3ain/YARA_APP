import { ReminderSchedule } from "./schedule";
import {
    ReminderRecipient,
    ReminderTargetDetails,
    ReminderTargetType,
} from "./target";

export type ReminderDraft = {
  id?: string;

  targetType: ReminderTargetType;

  recipient: ReminderRecipient;

  startDate: string;

  schedule: ReminderSchedule;

  details: ReminderTargetDetails;

  enabled: boolean;
};
