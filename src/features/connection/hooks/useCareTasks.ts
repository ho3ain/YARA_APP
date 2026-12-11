/**
 * CareTask React Query hooks (spec §10-ready backend, §5 pages 6/15).
 *
 * Tasks are shared between the patient and their companions. The server is
 * the only authority: every list/mutation is scoped by the caller's
 * relationships, and a 403 here means the relationship or permission is gone
 * (the screens render that as an explicit ended/denied state, not an error
 * toast).
 *
 * Integrated with offline persistent caching via useCareTasksOfflineStore
 * for instant render without multi-stage loading spinners.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { careHandoversApi, careTasksApi, connectionApi } from "@/src/lib/api/endpoints";
import type {
  CareTask,
  CreateCareTaskBody,
  ListCareTasksParams,
} from "@/src/lib/api/endpoints/careTasks";
import { useCareTasksOfflineStore } from "../state/useCareTasksOfflineStore";

// ============== Care Handover (launch completion) ==============
import type { CareHandover } from "@/src/lib/api/endpoints/careHandovers";

const TASKS_KEY = "care-tasks";
const EMPTY_TASKS: CareTask[] = [];

export function useCareTasks(params: ListCareTasksParams, enabled = true) {
  const cachedTasks = useCareTasksOfflineStore((s) =>
    params.patient_id
      ? (s.cachedTasksByPatient[params.patient_id] ?? EMPTY_TASKS)
      : EMPTY_TASKS,
  );

  return useQuery({
    queryKey: [TASKS_KEY, params],
    queryFn: async () => {
      const result = await careTasksApi.list(params);
      if (params.patient_id && result?.items) {
        useCareTasksOfflineStore
          .getState()
          .setCachedTasks(params.patient_id, result.items);
      }
      return result;
    },
    enabled,
    placeholderData:
      cachedTasks && cachedTasks.length > 0
        ? {
            items: cachedTasks,
            total: cachedTasks.length,
            page: 1,
            limit: params.limit ?? 100,
            total_pages: 1,
          }
        : undefined,
    staleTime: 30_000,
  });
}

export function useCareTask(id: string | undefined) {
  return useQuery({
    queryKey: [TASKS_KEY, "detail", id],
    queryFn: () => careTasksApi.get(id!),
    enabled: !!id,
    staleTime: 30_000,
  });
}

function useTaskMutation<TInput>(
  fn: (input: TInput) => Promise<CareTask>,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (task) => {
      if (task?.id) {
        if (task.patient_id) {
          useCareTasksOfflineStore
            .getState()
            .addCachedTask(task.patient_id, task);
        } else {
          useCareTasksOfflineStore.getState().updateCachedTask(task.id, task);
        }
      }
      qc.invalidateQueries({ queryKey: [TASKS_KEY] });
    },
  });
}

export function useCreateCareTask() {
  return useTaskMutation((body: CreateCareTaskBody) => careTasksApi.create(body));
}

export function useAssignCareTask() {
  return useTaskMutation((input: { id: string; assignedToUserId: string }) =>
    careTasksApi.assign(input.id, input.assignedToUserId),
  );
}

export function useCompleteCareTask() {
  return useTaskMutation((id: string) => careTasksApi.complete(id));
}

export function useCancelCareTask() {
  return useTaskMutation((id: string) => careTasksApi.cancel(id));
}

export function useConfirmCareTask() {
  return useTaskMutation((id: string) => careTasksApi.confirm(id));
}

/** Relationship activity history (spec §5 page 5, backend §10.1). */
export function useConnectionActivity(
  connectionId: string | undefined,
  page = 1,
) {
  return useQuery({
    queryKey: ["connection", connectionId, "activity", page],
    queryFn: () => connectionApi.getActivity(connectionId!, page, 20),
    enabled: !!connectionId,
  });
}

const HANDOVERS_KEY = "care-handovers";

export function useCareTeam(patientId: string | undefined) {
  return useQuery({
    queryKey: [HANDOVERS_KEY, "team", patientId],
    queryFn: () => careHandoversApi.team(patientId!),
    enabled: !!patientId,
  });
}

export function useCareHandovers(patientId: string | undefined) {
  return useQuery({
    queryKey: [HANDOVERS_KEY, patientId],
    queryFn: () => careHandoversApi.list(patientId!),
    enabled: !!patientId,
  });
}

export function useCreateCareHandover() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      patient_id: string;
      to_user_id: string;
      summary: string;
      open_items?: string;
    }) => careHandoversApi.create(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: [HANDOVERS_KEY] }),
  });
}

export function useRespondCareHandover() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; accept: boolean }): Promise<CareHandover> =>
      input.accept
        ? careHandoversApi.acknowledge(input.id)
        : careHandoversApi.decline(input.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: [HANDOVERS_KEY] }),
  });
}

export function useSetNotificationMute() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { connectionId: string; muted: boolean }) =>
      connectionApi.setNotificationMute(input.connectionId, input.muted),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: ["connection", "detail", input.connectionId] });
      const previous = qc.getQueryData<any>(["connection", "detail", input.connectionId]);
      if (previous) {
        qc.setQueryData(["connection", "detail", input.connectionId], {
          ...previous,
          notification_muted: input.muted,
        });
      }
      return { previous };
    },
    onError: (_err, input, context) => {
      if (context?.previous) {
        qc.setQueryData(["connection", "detail", input.connectionId], context.previous);
      }
    },
    onSettled: (_data, _err, input) => {
      qc.invalidateQueries({ queryKey: ["connection", "detail", input.connectionId] });
    },
  });
}
