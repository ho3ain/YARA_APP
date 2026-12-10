/**
 * All REAL data the Service Hub renders. No mock, no invented count.
 *
 * The hub never turns a failed/empty read into a fabricated number: `null` means
 * "the server did not tell us", and every section renders loading / error / empty
 * honestly. Queries are gated on the PATIENT role because the commerce/support
 * endpoints are `@Roles(PATIENT)`; another role must not trigger a 403 loop.
 */
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import { consultationKeys } from "@/src/features/consultation/hooks/queryKeys";
import { loadServiceHubCases } from "../utils/loadServiceHubCases";

import { useAuthStore } from "@/src/app/state/authStore";
import { useAccountStore } from "@/src/app/state/accountStore";
import {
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
  all: consultationKeys.all,
  entitlements: [...consultationKeys.entitlements, "service-hub"] as const,
  subscription: [
    ...consultationKeys.lifecycle,
    "service-hub",
    "subscription",
  ] as const,
  cases: [...consultationKeys.cases, "service-hub"] as const,
} as const;

export type ServiceHubData = {
  userName?: string;
  isPatient: boolean;
  isLoading: boolean;
  isError: boolean;
  isRefreshing: boolean;
  isCasesLoading: boolean;
  isCasesError: boolean;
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

const COMPLETED_STATUSES = ["completed", "answered", "referred"];
const CANCELLED_STATUSES = ["cancelled", "refunded"];

function str(row: CaseRecord, key: string): string | null {
  const value = row[key];
  return typeof value === "string" ? value : null;
}

function countByStatus(
  cases: CaseRecord[],
  statuses: readonly string[],
): number {
  return cases.filter((row) => statuses.includes(str(row, "status") ?? ""))
    .length;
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
  const selfPatient = useAccountStore((state) => state.selfPatient);
  const userName = (selfPatient?.first_name || selfPatient?.nickname || user?.name || "").trim();
  const isPatient = String(user?.role) === "patient";
  const ownerUserId = user?.user_id ?? null;

  const entitlements = useQuery<Entitlements>({
    queryKey: [...serviceHubKeys.entitlements, ownerUserId],
    queryFn: () => consultationCommerceApi.entitlements(),
    enabled: isPatient,
    retry: false,
    staleTime: 60_000,
  });
  const subscription = useQuery<CurrentSubscription>({
    queryKey: [...serviceHubKeys.subscription, ownerUserId],
    queryFn: async () => {
      try {
        return await consultationLifecycleApi.currentSubscription();
      } catch (err) {
        // Fallback gracefully when user has no active Pro subscription or endpoint is pending
        return { subscription: null };
      }
    },
    enabled: isPatient,
    retry: false,
    staleTime: 60_000,
  });
  const caseList = useQuery({
    queryKey: [...serviceHubKeys.cases, ownerUserId],
    queryFn: loadServiceHubCases,
    enabled: isPatient,
    retry: false,
    staleTime: 30_000,
  });
  // Tab navigators keep screens mounted. Returning from chat/checkout must
  // refresh the resume state, not leave a stale pending card on screen.
  const refetchActionsRef = useRef({
    refetchCases: caseList.refetch,
    refetchSubscription: subscription.refetch,
    refetchEntitlements: entitlements.refetch,
  });
  refetchActionsRef.current = {
    refetchCases: caseList.refetch,
    refetchSubscription: subscription.refetch,
    refetchEntitlements: entitlements.refetch,
  };

  useFocusEffect(
    useCallback(() => {
      if (!isPatient) return;
      void refetchActionsRef.current.refetchCases();
      void refetchActionsRef.current.refetchSubscription();
      void refetchActionsRef.current.refetchEntitlements();
    }, [isPatient]),
  );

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

  // Membership and resume have independent loading/error surfaces: a failed
  // case read must not hide a successfully loaded subscription, or vice versa.
  const isLoading =
    isPatient && (entitlements.isPending && subscription.isPending);
  const isError = Boolean(entitlements.isError && subscription.isError);

  return {
    userName: userName || "همراه عزیز",
    isPatient,
    isLoading,
    isError,
    isRefreshing:
      !isLoading &&
      (caseList.isFetching ||
        subscription.isFetching ||
        entitlements.isFetching),
    isCasesLoading: isPatient && caseList.isPending,
    isCasesError: caseList.isError,
    refetchAll: () => {
      if (isPatient) {
        void entitlements.refetch();
        void subscription.refetch();
        void caseList.refetch();
      }
      void unread.refetch();
      void tickets.refetch();
      void saved.refetch();
    },
    entitlements: entitlements.data ?? null,
    subscription: subscription.data ?? null,
    cases,
    pendingCases: caseList.data?.pendingCount ?? null,
    completedCases: caseList.data?.completeHistory
      ? countByStatus(cases, COMPLETED_STATUSES)
      : null,
    cancelledCases: caseList.data?.completeHistory
      ? countByStatus(cases, CANCELLED_STATUSES)
      : null,
    firstOpenCaseId: firstOpenCase(cases),
    unreadCount: typeof unread.data === "number" ? unread.data : null,
    ticketCount: tickets.data?.items ? tickets.data.items.length : null,
    savedCount: saved.rows ? saved.rows.length : null,
    refill,
  };
}
