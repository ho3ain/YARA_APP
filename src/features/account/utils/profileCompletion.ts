/** Account completion is deliberately narrower than the backend's weighted
 * profile score: only the names required by the existing profile forms count.
 * Avatar, health attributes and preferences are optional. Null means unknown. */
export type ProfileCompletionState =
  | { status: "unknown" }
  | { status: "complete" }
  | { status: "incomplete"; missing: string[] };

export function buildProfileCompletion(
  profile: { first_name?: string | null; last_name?: string | null } | null | undefined,
): ProfileCompletionState {
  if (!profile) return { status: "unknown" };
  const missing = [
    ...(!profile.first_name?.trim() ? ["نام"] : []),
    ...(!profile.last_name?.trim() ? ["نام خانوادگی"] : []),
  ];
  return missing.length ? { status: "incomplete", missing } : { status: "complete" };
}
