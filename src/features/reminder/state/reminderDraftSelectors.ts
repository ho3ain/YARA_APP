import { ReminderDraft } from "../types/reminderDraft.types";

type State = {
  draft: ReminderDraft;
};

export const reminderSelectors = {
  draft: (s: State) => s.draft,

  pattern: (s: State) => s.draft.pattern,

  recipient: (s: State) => s.draft.recipient,

  schedule: (s: State) => s.draft.schedule,

  startDate: (s: State) => s.draft.startDate,

  medicationDetails: (s: State) => s.draft.medicationDetails,

  isDraftValid: (s: State) => {
    const d = s.draft;

    return Boolean(d.targetType && d.pattern && d.schedule);
  },
};
