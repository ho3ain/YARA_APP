import { useState } from "react";

export type SectionType =
  | "medications"
  | "measurements"
  | "activities"
  | "symptoms";

export const useTreatmentSections = () => {
  const [expandedSection, setExpandedSection] = useState<SectionType | null>(
    null,
  );

  const toggleSection = (section: SectionType) => {
    setExpandedSection((prev) => (prev === section ? null : section));
  };

  return { expandedSection, toggleSection };
};
