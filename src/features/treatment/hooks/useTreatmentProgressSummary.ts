import { useCallback, useMemo } from "react";

import { useAccountStore } from "@/src/app/state/accountStore";
import {
  useProgressLayout,
  useProgressPersons,
  useProgressSubject,
} from "@/src/features/progress/hooks/useProgress";
import { useProgressStore } from "@/src/features/progress/state/progressStore";
import { progressErrorMessage } from "@/src/lib/api/endpoints/progress";

import { buildTreatmentProgressSummary } from "../utils/treatmentProgressSummary";

/**
 * The treatment hub's progress summary, served entirely by the Progress read model.
 *
 * The subject is resolved with the same hooks the dashboard uses (persons list →
 * the selected person, falling back to the actor's own profile), and the payload
 * is `useProgressLayout`'s request: one tab-less `GET /progress/aggregate?limit=1`
 * that the backend answers for every permitted tab. That key is already in the
 * shared cache, so opening Progress right after the hub costs nothing, and
 * nothing here recomputes a health number.
 */
export type TreatmentProgressState = "loading" | "error" | "unavailable" | "empty" | "ready";

export function useTreatmentProgressSummary() {
  const selectedPatientId = useProgressStore((state) => state.patientId);
  const role = useAccountStore((state) => state.accountInfo?.role);
  const selfPatientStatus = useAccountStore(
    (state) => state.selfPatientStatus,
  );
  const selfPatient = useAccountStore((state) => state.selfPatient);
  const activePerson = useAccountStore((state) => state.activePerson);
  // The treatment hub is an automatic surface, not the Progress discovery
  // flow. Once a patient-role account is known to have no self profile and
  // no selected subject, asking /progress/persons again only reproduces the
  // same classified 404 next to the «تکمیل پروفایل» door already on screen.
  // Explicit Progress screens keep their discovery call for managed subjects.
  const knownAbsentSelf =
    role === "patient" &&
    selfPatientStatus === "absent" &&
    !selfPatient &&
    !activePerson &&
    !selectedPatientId;
  const persons = useProgressPersons(!knownAbsentSelf);
  const { person, patientId } = useProgressSubject(
    persons.data,
    selectedPatientId,
  );
  // `/progress/persons` is the one discovery call allowed to answer "there
  // is no health subject". Starting the aggregate before it resolves (or
  // after it has failed) makes the backend resolve implicit-self a second
  // time and duplicates the same 404 without adding information.
  const layout = useProgressLayout(patientId, Boolean(person));

  const summary = useMemo(
    () => buildTreatmentProgressSummary(layout.data),
    [layout.data],
  );

  // "There is no subject to summarize" is not an outage: with no patient record
  // the API answers 404, and a role without permission gets 403 from the shared
  // guard. Both belong in a quiet state, next to the flow that fixes them.
  const personsErrorStatus = (persons.error as { status?: number } | null)
    ?.status;
  const layoutErrorStatus = (layout.error as { status?: number } | null)
    ?.status;
  const errorStatus = persons.isError ? personsErrorStatus : layoutErrorStatus;
  const unavailableReason: "no_profile" | "no_access" | null =
    knownAbsentSelf || errorStatus === 404
      ? "no_profile"
      : errorStatus === 403
        ? "no_access"
        : !persons.isPending && !person && !persons.isError
          ? "no_profile"
          : null;

  const state: TreatmentProgressState = knownAbsentSelf
    ? "unavailable"
    : persons.isPending || layout.isLoading
      ? "loading"
      : unavailableReason
        ? "unavailable"
        : (persons.isError || layout.isError) && !layout.data
          ? "error"
          : summary?.hasData
            ? "ready"
            : "empty";

  const refetch = useCallback(async () => {
    if (knownAbsentSelf) return undefined;
    if (!person) return persons.refetch();
    return layout.refetch();
  }, [knownAbsentSelf, layout, person, persons]);

  return {
    state,
    /** Only meaningful with `state === "unavailable"`: which door actually fixes it. */
    unavailableReason,
    summary,
    /** The person the numbers belong to — shown when it is not the account owner. */
    subjectName: person && !person.is_self ? person.display_name : null,
    errorCopy:
      state === "error"
        ? progressErrorMessage(
            persons.error ?? layout.error,
            "دریافت اطلاعات پیشرفت ناموفق بود.",
          )
        : null,
    isRefreshing: !knownAbsentSelf && (persons.isFetching || layout.isFetching),
    refetch,
  };
}
