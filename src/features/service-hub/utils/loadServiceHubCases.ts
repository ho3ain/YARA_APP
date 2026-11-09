import { consultationCasesApi } from "@/src/lib/api/endpoints/consultationCases";

export const HUB_PENDING_STATUSES = [
  "draft",
  "awaiting_payment",
  "submitted",
  "awaiting_assignment",
  "accepted",
  "awaiting_patient",
  "in_consultation",
] as const;

/**
 * Recent history alone can miss a live conversation older than 50 cases.
 * For larger histories ask for the newest case of each resumable status.
 * This is bounded (at most eight reads), uses the existing owner-scoped API,
 * and fails honestly if any required status read fails. No new backend API.
 */
export async function loadServiceHubCases() {
  const recent = await consultationCasesApi.list({ page: 1, limit: 50 });
  if (recent.total <= recent.items.length) {
    return {
      items: recent.items,
      pendingCount: recent.items.filter((row) =>
        HUB_PENDING_STATUSES.some((status) => status === row.status),
      ).length,
      completeHistory: true,
    };
  }
  const pending = await Promise.all(
    HUB_PENDING_STATUSES.map((status) =>
      consultationCasesApi.list({ page: 1, limit: 1, status }),
    ),
  );
  const unique = new Map(recent.items.map((row) => [row.case_id, row]));
  for (const page of pending)
    for (const row of page.items) unique.set(row.case_id, row);
  return {
    items: [...unique.values()],
    pendingCount: pending.reduce((sum, page) => sum + page.total, 0),
    completeHistory: false,
  };
}
