/**
 * Connection API endpoints — Generic Connection System.
 *
 * Phase 2 v3 — Caregiver is the first use case.
 *
 * Endpoints:
 *   - POST   /connection-requests
 *   - GET    /connection-requests/{id}
 *   - GET    /connection-requests/lookup?code=X|qr_ref=Y
 *   - POST   /connection-requests/{id}/regenerate
 *   - DELETE /connection-requests/{id}
 *   - POST   /connection-requests/{id}/accept
 *   - POST   /connection-requests/{id}/reject
 *   - GET    /connections
 *   - GET    /connections/{id}
 *   - PATCH  /connections/{id}/permissions
 *   - DELETE /connections/{id}
 *
 * See: about front/status/phase-02-pre-implementation-plan.md
 */

import type {
  Connection,
  ConnectionListResponse,
  ConnectionRequestLookupResponse,
  ConnectionRequestResponse,
  CreateConnectionRequestBody,
  UpdateConnectionPermissionsBody,
} from "@/src/features/connection/types/connection.types";
import { apiClient } from "../client";

const CONNECTION_REQUEST_PREFIX = "/connection-requests";
const CONNECTION_PREFIX = "/connections";

export interface ConnectionActivityItem {
  event: string;
  actor_account_id: string;
  timestamp: string;
  metadata: Record<string, unknown> | null;
}

export interface ConnectionActivityResponse {
  items: ConnectionActivityItem[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export const connectionApi = {
  // ============== ConnectionRequest ==============
  /** POST /connection-requests */
  createRequest: (payload: CreateConnectionRequestBody) =>
    apiClient
      .post<ConnectionRequestResponse>(
        CONNECTION_REQUEST_PREFIX,
        payload,
      )
      .then((r) => r.data),

  /** GET /connection-requests */
  listRequests: async (params?: { status?: string }): Promise<ConnectionRequestResponse[]> => {
    try {
      const r = await apiClient.get<any>(CONNECTION_REQUEST_PREFIX, { params });
      if (Array.isArray(r.data)) return r.data;
      if (r.data && Array.isArray(r.data.items)) return r.data.items;
      return [];
    } catch (err: any) {
      if (err?.response?.status === 404) {
        return [];
      }
      throw err;
    }
  },

  /** GET /connection-requests/{id} */
  getRequest: (id: string) =>
    apiClient
      .get<ConnectionRequestResponse>(`${CONNECTION_REQUEST_PREFIX}/${id}`)
      .then((r) => r.data),

  /** PATCH /connection-requests/{id}/permissions */
  updateRequestPermissions: (id: string, requested_permissions: string[]) =>
    apiClient
      .patch<ConnectionRequestResponse>(
        `${CONNECTION_REQUEST_PREFIX}/${id}/permissions`,
        { requested_permissions },
      )
      .then((r) => r.data),

  /** GET /connection-requests/lookup */
  lookup: (params: { code?: string; qr_ref?: string }) =>
    apiClient
      .get<ConnectionRequestLookupResponse>(
        `${CONNECTION_REQUEST_PREFIX}/lookup`,
        { params },
      )
      .then((r) => r.data),

  /** POST /connection-requests/{id}/regenerate */
  regenerateRequest: (id: string) =>
    apiClient
      .post<ConnectionRequestResponse>(
        `${CONNECTION_REQUEST_PREFIX}/${id}/regenerate`,
      )
      .then((r) => r.data),

  /** DELETE /connection-requests/{id} */
  revokeRequest: (id: string) =>
    apiClient
      .delete<{ message: string }>(`${CONNECTION_REQUEST_PREFIX}/${id}`)
      .then((r) => r.data),

  /** POST /connection-requests/{id}/accept */
  acceptRequest: (id: string) =>
    apiClient
      .post<Connection>(`${CONNECTION_REQUEST_PREFIX}/${id}/accept`)
      .then((r) => r.data),

  /** POST /connection-requests/{id}/reject */
  rejectRequest: (id: string) =>
    apiClient
      .post<{ message: string }>(
        `${CONNECTION_REQUEST_PREFIX}/${id}/reject`,
      )
      .then((r) => r.data),

  // ============== Connection ==============
  /** GET /connections */
  list: (params?: { type?: string; status?: string; page?: number; limit?: number }) =>
    apiClient
      .get<ConnectionListResponse>(CONNECTION_PREFIX, { params })
      .then((r) => r.data),

  /** GET /connections/{id} */
  get: (id: string) =>
    apiClient.get<Connection>(`${CONNECTION_PREFIX}/${id}`).then((r) => r.data),

  /** PATCH /connections/{id}/permissions */
  updatePermissions: (
    id: string,
    payload: UpdateConnectionPermissionsBody,
  ) =>
    apiClient
      .patch<Connection>(`${CONNECTION_PREFIX}/${id}/permissions`, payload)
      .then((r) => r.data),

  /** DELETE /connections/{id} */
  revoke: (id: string) =>
    apiClient
      .delete<{ message: string }>(`${CONNECTION_PREFIX}/${id}`)
      .then((r) => r.data),

  /** POST /connections/{id}/extend — owner-only extension of a time-boxed window */
  extend: (id: string, durationDays: number) =>
    apiClient
      .post<Connection>(`${CONNECTION_PREFIX}/${id}/extend`, { duration_days: durationDays })
      .then((r) => r.data),

  /** PUT /connections/{id}/notification-mute — silence this relationship's lifecycle notifications (caller only) */
  setNotificationMute: (id: string, muted: boolean) =>
    apiClient
      .put<{ muted: boolean }>(`${CONNECTION_PREFIX}/${id}/notification-mute`, { muted })
      .then((r) => r.data),

  /** GET /connections/{id}/activity — relationship history (spec §10.1; parties only) */
  getActivity: (id: string, page = 1, limit = 20) =>
    apiClient
      .get<ConnectionActivityResponse>(`${CONNECTION_PREFIX}/${id}/activity`, {
        params: { page, limit },
      })
      .then((r) => r.data),

  /** PATCH /connections/{id}/customization — update nickname/alias and appearance theme color */
  updateCustomization: (
    id: string,
    payload: { custom_alias?: string | null; theme_color?: string | null },
  ) =>
    apiClient
      .patch<Connection>(`${CONNECTION_PREFIX}/${id}/customization`, payload)
      .then((r) => r.data),

  /** POST /connections/:id/escalate — dispatch AI Voice Call & SMS alert to companion */
  escalate: (
    id: string,
    payload: { reason: string; medication_title?: string; scheduled_time?: string },
  ) =>
    apiClient
      .post<{ message: string; call_log_id: string; status: string }>(
        `${CONNECTION_PREFIX}/${id}/escalate`,
        payload,
      )
      .then((r) => r.data),
};
