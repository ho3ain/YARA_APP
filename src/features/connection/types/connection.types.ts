/**
 * Connection types — Phase 2 v3 Generic Connection System.
 *
 * Mirrors Backend V1.1.0 contract.
 *
 * Architecture:
 *   - Caregiver is the first connection type exposed in V1.
 *   - DOCTOR, PHARMACY, FAMILY, CLINIC will be added in V1.1+.
 *   - All code paths are GENERIC; no Caregiver-specific branches.
 */

import type {
  ConnectionType,
  ConnectionStatus,
  ConnectionRequestStatus,
  ConnectionPermission,
  RequesterIdentity,
} from "../constants/connectionTypes";

// Re-export the types from constants
export type {
  ConnectionType,
  ConnectionStatus,
  ConnectionRequestStatus,
  ConnectionPermission,
  RequesterIdentity,
};

// ============== ConnectionRequest ==============
export type CreateConnectionRequestBody = {
  connection_type: ConnectionType;
  target_type: "patient";
  requested_permissions: ConnectionPermission[];
  /** Spec §10.3 — relationship validity in days (1..365); omit = no expiry. */
  duration_days?: number;
};

export type ConnectionRequestResponse = {
  id: string;
  connection_type: ConnectionType;
  target_type: "patient";
  requested_permissions: ConnectionPermission[];
  /** 6-digit code (PLAIN, returned ONLY at creation) */
  code: string;
  /** Opaque base64url reference (PLAIN, returned ONLY at creation) */
  qr_ref: string;
  expires_at: string;
  status: ConnectionRequestStatus;
  created_at: string;
};

export type ConnectionRequestLookupResponse = {
  connection_request: {
    id: string;
    connection_type: ConnectionType;
    target_type: "patient";
    requested_permissions: ConnectionPermission[];
    expires_at: string;
    status: ConnectionRequestStatus;
  };
  requester_identity: RequesterIdentity;
};

// ============== Connection ==============
export type Connection = {
  id: string;
  requester_person_id: string;
  acceptor_account_id: string;
  acceptor_person_id: string;
  target_person_id: string;
  /** Canonical auth.users.user_id of the patient subject, projected by the server. */
  target_user_id?: string | null;
  connection_type: ConnectionType;
  permissions: ConnectionPermission[];
  status: ConnectionStatus;
  created_at: string;
  revoked_at: string | null;
  /** Spec §10.3 — set when the invitation carried duration_days. */
  expires_at?: string | null;
  /** Party-only identity projection: the other party's display name. */
  counterparty_display_name?: string | null;
  /** Caller's per-relationship notification mute (detail responses). */
  notification_muted?: boolean;
};

export type ConnectionListResponse = {
  items: Connection[];
  page: number;
  limit: number;
  total: number;
  total_pages: number;
};

export type UpdateConnectionPermissionsBody = {
  permissions: ConnectionPermission[];
};
