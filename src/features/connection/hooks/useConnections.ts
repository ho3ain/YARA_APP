/**
 * Connection React Query hooks — Phase 2 v3.
 *
 * All hooks are GENERIC — they work with any connection type.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { connectionApi } from "@/src/lib/api/endpoints";
import type {
  Connection,
  ConnectionListResponse,
  ConnectionRequestResponse,
  CreateConnectionRequestBody,
  UpdateConnectionPermissionsBody,
} from "../types/connection.types";

// ============== ConnectionRequest ==============
export function useCreateConnectionRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateConnectionRequestBody) =>
      connectionApi.createRequest(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["connection-request"] });
      qc.invalidateQueries({ queryKey: ["connection"] });
    },
  });
}

export function useConnectionRequest(
  id: string | undefined,
  /**
   * Poll cadence while the request is pending — real server state, not fake
   * progress. Pass a function of the status to stop polling once settled.
   */
  refetchInterval?:
    | number
    | false
    | ((status: ConnectionRequestResponse["status"] | undefined) => number | false),
) {
  return useQuery({
    queryKey: ["connection-request", id],
    queryFn: () => connectionApi.getRequest(id!),
    enabled: !!id,
    refetchInterval:
      typeof refetchInterval === "function"
        ? (query) =>
            refetchInterval(
              (query.state.data as ConnectionRequestResponse | undefined)?.status,
            )
        : refetchInterval,
  });
}

export function useConnectionRequestLookup(
  params: { code?: string; qr_ref?: string },
  enabled = false,
) {
  return useQuery({
    queryKey: ["connection-request", "lookup", params],
    queryFn: () => connectionApi.lookup(params),
    enabled: enabled && (!!params.code || !!params.qr_ref),
    retry: false,
  });
}

export function useRegenerateConnectionRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => connectionApi.regenerateRequest(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["connection-request"] });
    },
  });
}

export function useRevokeConnectionRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => connectionApi.revokeRequest(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["connection-request"] });
      qc.invalidateQueries({ queryKey: ["connection"] });
    },
  });
}

export function useAcceptConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => connectionApi.acceptRequest(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["connection-request"] });
      qc.invalidateQueries({ queryKey: ["connection"] });
    },
  });
}

export function useRejectConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => connectionApi.rejectRequest(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["connection-request"] });
    },
  });
}

// ============== Connection ==============
export function useConnections(params?: { type?: string; status?: string }) {
  return useQuery<ConnectionListResponse>({
    queryKey: ["connection", "list", params],
    queryFn: () => connectionApi.list(params),
  });
}

export function useConnection(id: string | undefined) {
  return useQuery<Connection>({
    queryKey: ["connection", "detail", id],
    queryFn: () => connectionApi.get(id!),
    enabled: !!id,
  });
}

export function useUpdateConnectionPermissions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateConnectionPermissionsBody;
    }) => connectionApi.updatePermissions(id, payload),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["connection", "detail", vars.id] });
      qc.invalidateQueries({ queryKey: ["connection", "list"] });
    },
  });
}

export function useExtendConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, durationDays }: { id: string; durationDays: number }) =>
      connectionApi.extend(id, durationDays),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["connection", "detail", vars.id] });
      qc.invalidateQueries({ queryKey: ["connection", "list"] });
    },
  });
}

export function useRevokeConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => connectionApi.revoke(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["connection"] });
    },
  });
}

// ============== Countdown hook ==============
/**
 * useConnectionCountdown — counts down to expires_at.
 * Returns seconds remaining (0 if expired).
 */
export function useConnectionCountdown(expiresAt: string | undefined): number {
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!expiresAt) {
      setSecondsLeft(0);
      return;
    }
    const update = () => {
      const ms = new Date(expiresAt).getTime() - Date.now();
      setSecondsLeft(Math.max(0, Math.floor(ms / 1000)));
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  return secondsLeft;
}

export function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}
