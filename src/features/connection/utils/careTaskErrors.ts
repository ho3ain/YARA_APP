/**
 * Care-task error → UI state (spec §9). A 403 on a care task almost always
 * means the relationship changed (permission removed, consent withdrawn,
 * relationship ended) — the screens render an explained ended/denied state
 * instead of a retry toast.
 */

import { SalamatError } from "@/src/lib/api/errors";

export type CareTaskErrorKind = "denied" | "ended" | "other";

export function careTaskErrorKind(err: unknown): CareTaskErrorKind {
  if (err instanceof SalamatError) {
    if (
      err.code === "PERMISSION_REVOKED" ||
      err.code === "CONSENT_WITHDRAWN" ||
      err.code === "CONSENT_POLICY_CHANGED" ||
      err.code === "CONSENT_SCOPE_CHANGED" ||
      err.code === "SUBJECT_ACCESS_DENIED"
    ) {
      return "ended";
    }
    if (err.code === "FORBIDDEN") return "denied";
  }
  return "other";
}
