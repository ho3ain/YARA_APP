/**
 * CareTask React Query hooks (spec §10-ready backend, §5 pages 6/15).
 *
 * Tasks are shared between the patient and their companions. The server is
 * the only authority: every list/mutation is scoped by the caller's
 * relationships, and a 403 here means the relationship or permission is gone
 * (the screens render that as an explicit ended/denied state, not an error
 * toast).
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { careTasksApi , connectionApi } from "@/src/lib/api/endpoints";
import type {
  CareTask,
  CreateCareTaskBody,
  ListCareTasksParams,
} from "@/src/lib/api/endpoints/careTasks";

const TASKS_KEY = "care-tasks";

export function useCareTasks(params: ListCareTasksParams, enabled = true) {
  return useQuery({
    queryKey: [TASKS_KEY, params],
    queryFn: () => careTasksApi.list(params),
    enabled,
  });
}

export function useCareTask(id: string | undefined) {
  return useQuery({
    queryKey: [TASKS_KEY, "detail", id],
    queryFn: () => careTasksApi.get(id!),
    enabled: !!id,
  });
}

function useTaskMutation<TInput>(
  fn: (input: TInput) => Promise<CareTask>,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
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
