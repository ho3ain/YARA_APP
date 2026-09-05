import { useSettingsStore } from "@/src/app/state/settingsStore";

import type { MeasurementUnits } from "./measurementUnits";

/**
 * The account's measurement units, read from the synced settings.
 *
 * This is the only place that couples the pure unit maths to the store, so a
 * formatting helper can be imported by anything (including tests and the export
 * writer) without dragging the persistence layer along with it.
 */
export function useMeasurementUnits(): MeasurementUnits {
  const weight_unit = useSettingsStore((state) => state.server.weight_unit);
  const height_unit = useSettingsStore((state) => state.server.height_unit);
  return { weight_unit, height_unit };
}
