// Single implementation lives in ../forms/ui/fields (see the note there).
// This re-export keeps `components/fields/*` imports working while making the
// duplicate copies impossible to drift apart again.
export * from "../../forms/ui/fields/ReminderFieldWrapper";
