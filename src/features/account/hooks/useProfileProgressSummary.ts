import { useMemo } from "react";

import {
  useProgressLayout,
  useProgressPersons,
  useProgressSubject,
} from "@/src/features/progress/hooks/useProgress";
import { useProgressStore } from "@/src/features/progress/state/progressStore";
import { progressErrorMessage } from "@/src/lib/api/endpoints/progress";

import { buildProfileProgressSummary } from "../utils/profileProgressSummary";

/**
 * The hub's treatment summary, served entirely by the Progress read model.
 *
 * The subject is resolved with the same hooks the dashboard uses (persons list →
 * the selected person, falling back to the actor's own profile), and the payload
 * is `useProgressLayout`'s request: one tab-less `GET /progress/aggregate?limit=1`
 * that the backend answers for every permitted tab. That key is already in the
 * shared cache, so opening Progress right after the hub costs nothing, and
 * nothing here recomputes a health number.
 */
export type ProfileProgressState = "loading" | "error" | "unavailable" | "empty" | "ready";

export function useProfileProgressSummary() {
  const selectedPatientId = useProgressStore((state) => state.patientId);
  const persons = useProgressPersons();
  const { person, patientId } = useProgressSubject(
    persons.data,
    selectedPatientId,
  );
  const layout = useProgressLayout(patientId);

  const summary = useMemo(
    () => buildProfileProgressSummary(layout.data),
    [layout.data],
  );

  // "There is no subject to summarize" is not an outage: with no patient record
  // the API answers 404, and a role without permission gets 403 from the shared
  // guard. Both belong in a quiet state, next to the flow that fixes them.
  const errorStatus = (layout.error as { status?: number } | null)?.status;
  const unavailableReason: "no_profile" | "no_access" | null =
    errorStatus === 404 ? "no_profile" : errorStatus === 403 ? "no_access" : null;

  const state: ProfileProgressState = layout.isPending
    ? "loading"
    : layout.isError && !layout.data
      ? unavailableReason
        ? "unavailable"
        : "error"
      : summary?.hasData
        ? "ready"
        : "empty";

  return {
    state,
    /** Only meaningful with `state === "unavailable"`: which door actually fixes it. */
    unavailableReason,
    summary,
    /** The person the numbers belong to — shown when it is not the account owner. */
    subjectName: person && !person.is_self ? person.display_name : null,
    errorCopy:
      layout.isError && state === "error"
        ? progressErrorMessage(layout.error, "دریافت اطلاعات پیشرفت ناموفق بود.")
        : null,
    isRefreshing: layout.isFetching,
    refetch: layout.refetch,
  };
}
