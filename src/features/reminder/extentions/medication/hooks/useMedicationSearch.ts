import {
    medicationMasterData,
    MedicationMasterItem,
} from "@/src/features/treatment/constants/medicationMasterData";
import { useMemo, useState } from "react";

export function useMedicationSearch() {
  const [query, setQuery] = useState("");

  const results = useMemo<MedicationMasterItem[]>(() => {
    if (!query.trim()) return medicationMasterData;

    const q = query.toLowerCase();

    return medicationMasterData.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.genericName?.toLowerCase().includes(q),
    );
  }, [query]);

  return {
    query,
    setQuery,
    results,
  };
}
