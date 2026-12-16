/**
 * Canonical error class for the Salamat API.
 *
 * Backend returns the canonical ErrorResponse shape:
 *   { code, message, status, correlation_id, path, timestamp, details? }
 *
 * Frontend MUST switch on `code`, not on HTTP `status`.
 * See: api context/phase-4c/ERRORS.md
 */

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "ACCOUNT_SUSPENDED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "PATIENT_PROFILE_REQUIRED"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR"
  | "NOT_IMPLEMENTED"
  | "BAD_GATEWAY"
  | "SERVICE_UNAVAILABLE"
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "UNKNOWN_ERROR"
  // Care Circle domain codes (backend AllExceptionsFilter promotes the
  // domain `error_code` to `code`; spec §9 maps each to a distinct state).
  | "PERMISSION_REVOKED"
  | "CONSENT_WITHDRAWN"
  | "CONSENT_POLICY_CHANGED"
  | "CONSENT_SCOPE_CHANGED"
  | "CONNECTION_PERMISSION_NOT_ALLOWED"
  | "SUBJECT_ACCESS_DENIED"
  | "RELATIONSHIP_AMBIGUOUS"
  | "CONNECTION_REQUEST_EXPIRED"
  | "CONNECTION_REQUEST_ALREADY_ACCEPTED"
  | "CONNECTION_REQUEST_ALREADY_REJECTED"
  | "CONNECTION_REQUEST_REVOKED"
  | "CONNECTION_ALREADY_EXISTS"
  | "CANNOT_CONNECT_TO_SELF"
  | "PRO_SUBSCRIPTION_REQUIRED"
  | "PRO_NOT_ENTITLED";

export type ErrorResponseBody = {
  code: ApiErrorCode;
  message: string;
  status: number;
  correlation_id: string;
  path: string;
  timestamp: string;
  details?: Record<string, unknown>;
};

/** Lightweight network/transport error (not from backend). */
export class NetworkError extends Error {
  readonly isNetworkError = true;

  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = "NetworkError";
  }
}

/** Request timeout. */
export class TimeoutError extends NetworkError {
  constructor(public readonly timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
  }
}

/** Canonical API error. */
export class SalamatError extends Error {
  readonly isSalamatError = true;

  constructor(
    public readonly code: ApiErrorCode,
    message: string,
    public readonly status: number,
    public readonly correlationId?: string,
    public readonly path?: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "SalamatError";
  }

  /** True for 4xx errors that may be retryable by the user (after fixing input). */
  get isClientError(): boolean {
    return this.status >= 400 && this.status < 500;
  }

  /** True for 5xx errors — typically transient. */
  get isServerError(): boolean {
    return this.status >= 500 && this.status < 600;
  }

  isValidationError(): boolean {
    return this.code === "VALIDATION_ERROR";
  }

  isUnauthorized(): boolean {
    return this.code === "UNAUTHORIZED";
  }

  /** Explicit suspension must not be treated as a generic session timeout. */
  isAccountSuspended(): boolean {
    return this.code === "ACCOUNT_SUSPENDED";
  }

  isForbidden(): boolean {
    return this.code === "FORBIDDEN";
  }

  isNotFound(): boolean {
    return this.code === "NOT_FOUND";
  }

  /**
   * The authenticated account has no self Patient profile yet. This is a
   * recoverable onboarding precondition, not evidence that an arbitrary
   * resource was deleted.
   */
  isPatientProfileRequired(): boolean {
    return this.code === "PATIENT_PROFILE_REQUIRED";
  }

  isConflict(): boolean {
    return this.code === "CONFLICT";
  }

  isRateLimited(): boolean {
    return this.code === "RATE_LIMITED";
  }

  isNotImplemented(): boolean {
    return this.code === "NOT_IMPLEMENTED";
  }

  /**
   * Validation errors extracted from the response details.
   * Returns an array of { field, message } if present.
   */
  validationErrors(): { field: string; message: string }[] {
    if (!this.details) {
      return [];
    }
    const raw = this.details.validation_errors;
    if (!Array.isArray(raw)) {
      return [];
    }
    return (raw as (string | { field: string; message: string })[])
      .filter((v): v is string | { field: string; message: string } => !!v)
      .map((v) => {
        if (typeof v === "string") {
          return { field: "", message: v };
        }
        return { field: v.field ?? "", message: v.message ?? "" };
      });
  }
}
