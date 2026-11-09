/**
 * All REAL data the Service Hub renders. No mock, no invented count.
 *
 * The hub never turns a failed/empty read into a fabricated number: `null` means
 * "the server did not tell us", and every section renders loading / error / empty
 * honestly. Queries are gated on the PATIENT role because the commerce/support
 * endpoints are `@Roles(PATIENT)`; another role must not trigger a 403 loop.
 */
import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useAuthStore } from "@/src/app/state/authStore";
import {
  consultationCasesApi,
  consultationCommerceApi,
  consultationLifecycleApi,
} from "@/src/lib/api/endpoints";
import type { CaseRecord } from "@/src/lib/api/endpoints/consultationCases";
import type {
  CurrentSubscription,
  Entitlements,
} from "@/src/lib/api/endpoints";
import { useUnreadCount } from "@/src/features/notifications/hooks/useNotifications";
import { useSavedContent } from "@/src/features/content/hooks/useContentQueries";
import { useMyTickets } from "@/src/features/support/hooks/useSupportTickets";
import {
  selectLocalMedicationReminders,
  useLocalMedicationReminderStore,
} from "@/src/features/reminder/local/localMedicationReminderStore";
import { getLocalMedicationManagement } from "@/src/features/reminder/local/localMedicationManagement";
import type { LocalMedicationReminderRecord } from "@/src/features/reminder/local/localMedicationReminder.types";

export const serviceHubKeys = {
  all: ["service-hub"] as const,
  entitlements: ["service-hub", "entitlements"] as const,
  subscription: ["service-hub", "subscription"] as const,
  cases: ["service-hub", "cases"] as const,
} as const;

export type ServiceHubData = {
  isPatient: boolean;
  isLoading: boolean;
  isError: boolean;
  refetchAll: () => void;
  entitlements: Entitlements | null;
  subscription: CurrentSubscription | null;
  cases: CaseRecord[];
  pendingCases: number | null;
  completedCases: number | null;
  cancelledCases: number | null;
  firstOpenCaseId: string | null;
  unreadCount: number | null;
  ticketCount: number | null;
  savedCount: number | null;
  refill: {
    total: number;
    eligible: number;
    firstLocalId: string | null;
  };
};

const PENDING_STATUSES = [
  "draft",
  "awaiting_payment",
  "submitted",
  "awaiting_assignment",
  "accepted",
  "awaiting_patient",
  "in_consultation",
];
const COMPLETED_STATUSES = ["completed", "answered", "referred"];
const CANCELLED_STATUSES = ["cancelled", "refunded"];

function str(row: CaseRecord, key: string): string | null {
  const value = row[key];
  return typeof value === "string" ? value : null;
}

function countByStatus(cases: CaseRecord[], statuses: readonly string[]): number {
  return cases.filter((row) => statuses.includes(str(row, "status") ?? "")).length;
}

function firstOpenCase(cases: CaseRecord[]): string | null {
  const row = cases.find((item) =>
    ["accepted", "awaiting_patient", "in_consultation"].includes(
      str(item, "status") ?? "",
    ),
  );
  return (row && str(row, "case_id")) || null;
}

function localRefillSignal(
  records: LocalMedicationReminderRecord[],
  ownerUserId: string | null,
): ServiceHubData["refill"] {
  const mine = selectLocalMedicationReminders(records, ownerUserId);
  let eligible = 0;
  let firstLocalId: string | null = null;
  for (const record of mine) {
    const inventory = getLocalMedicationManagement(record).inventory;
    if (
      inventory &&
      inventory.refillReminderEnabled &&
      inventory.remainingCount <= inventory.refillThreshold
    ) {
      eligible += 1;
      if (!firstLocalId) firstLocalId = record.localId;
    }
  }
  return { total: mine.length, eligible, firstLocalId };
}

export function useServiceHubData(): ServiceHubData {
  const user = useAuthStore((state) => state.user);
  const isPatient = String(user?.role) === "patient";
  const ownerUserId = user?.user_id ?? null;

  const entitlements = useQuery<Entitlements>({
    queryKey: serviceHubKeys.entitlements,
    queryFn: () => consultationCommerceApi.entitlements(),
    enabled: isPatient,
    retry: false,
    staleTime: 60_000,
  });
  const subscription = useQuery<CurrentSubscription>({
    queryKey: serviceHubKeys.subscription,
    queryFn: () => consultationLifecycleApi.currentSubscription(),
    enabled: isPatient,
    retry: false,
    staleTime: 60_000,
  });
  const caseList = useQuery({
    queryKey: serviceHubKeys.cases,
    queryFn: () => consultationCasesApi.list({ page: 1, limit: 50 }),
    enabled: isPatient,
    retry: false,
    staleTime: 30_000,
  });
  const unread = useUnreadCount();
  const tickets = useMyTickets();
  const saved = useSavedContent();

  const localRecords = useLocalMedicationReminderStore((s) => s.records);
  const hydrate = useLocalMedicationReminderStore((s) => s.hydrate);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const cases = useMemo<CaseRecord[]>(
    () => caseList.data?.items ?? [],
    [caseList.data],
  );
  const refill = useMemo(
    () => localRefillSignal(localRecords, ownerUserId),
    [localRecords, ownerUserId],
  );

  const isLoading =
    isPatient &&
    (entitlements.isPending ||
      subscription.isPending ||
      caseList.isPending);
  const isError =
    entitlements.isError || subscription.isError || caseList.isError;

  return {
    isPatient,
    isLoading,
    isError,
    refetchAll: () => {
      void entitlements.refetch();
      void subscription.refetch();
      void caseList.refetch();
      void unread.refetch();
      void tickets.refetch();
      void saved.refetch();
    },
    entitlements: entitlements.data ?? null,
    subscription: subscription.data ?? null,
    cases,
    pendingCases: caseList.data ? countByStatus(cases, PENDING_STATUSES) : null,
    completedCases: caseList.data ? countByStatus(cases, COMPLETED_STATUSES) : null,
    cancelledCases: caseList.data ? countByStatus(cases, CANCELLED_STATUSES) : null,
    firstOpenCaseId: firstOpenCase(cases),
    unreadCount:
      typeof unread.data === "number" ? unread.data : null,
    ticketCount: tickets.data?.items
      ? tickets.data.items.length
      : null,
    savedCount: saved.rows ? saved.rows.length : null,
    refill,
  };
}
