import React from "react";

import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";

/** Settings uses exactly the same header and back control as the medication flow. */
export function SettingsHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return <MedicationSelectionHeader title={title} onBack={onBack} />;
}
