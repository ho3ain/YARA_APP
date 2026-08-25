/**
 * Connection feature barrel — re-exports public API.
 *
 * Avoid re-exporting types from multiple sources. Types come from `./types`,
 * and constants (which include the same enum-like types) come from `./constants`.
 *
 * If a consumer needs a type or constant, they should import from the
 * specific source to avoid duplicate-export errors.
 */

// Types
export type {
  Connection,
  ConnectionListResponse,
  ConnectionRequestLookupResponse,
  ConnectionRequestResponse,
  CreateConnectionRequestBody,
  UpdateConnectionPermissionsBody,
  ConnectionType,
  ConnectionStatus,
  ConnectionRequestStatus,
  ConnectionPermission,
  RequesterIdentity,
} from "./types";

// Hooks (and constants re-exported via hooks which already expose them)
export * from "./hooks";
