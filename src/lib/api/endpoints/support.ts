/**
 * Support tickets API — OPS-063.
 *
 * The customer-facing slice of the EXISTING support contract (no new backend
 * surface): list / detail / create / reply over `POST/GET /support/tickets*`.
 *
 * Contract facts this module encodes verbatim (backend `support-tickets*`):
 *   - `Idempotency-Key` is REQUIRED on create AND on every message post
 *     (OPS-047): same key + same payload replays the original response,
 *     same key + different payload → 409 SUPPORT_IDEMPOTENCY_KEY_CONFLICT.
 *     Keys are principal-scoped server-side; the client generates a fresh
 *     key per user attempt (`newIdempotencyKey()` — never persisted, never
 *     retried silently).
 *   - `context_page` (OPS-063, additive): the screen the ticket was reported
 *     FROM — the exact six-value vocabulary locked by the backend CHECK;
 *     optional, pure provenance, NEVER an authorization input.
 *   - `category_id` is REQUIRED by the create contract. The only category
 *     enumeration endpoint (`GET /support/categories`) is permission-gated
 *     for staff (`support.ticket.read`), so the app renders the REAL result
 *     of that call — including its 403 for customers — and never invents
 *     category ids (documented roadmap-vs-contract conflict, see the
 *     CreateTicketScreen truthful state).
 *   - INTERNAL messages never reach a customer: the backend filters them
 *     (`visibleVisibilities`); this module simply renders what the API
 *     returns and never fabricates thread content.
 *   - Customers have NO resolve/close affordance — lifecycle transitions are
 *     a staff permission; no client function for them exists here.
 */

import { apiClient } from "../client";

/** The locked six-screen provenance vocabulary (backend CHECK-pinned). */
export const SUPPORT_CONTEXT_PAGES = [
  "today",
  "treatment",
  "settings",
  "export",
  "reminder",
  "content",
] as const;
export type SupportContextPage = (typeof SUPPORT_CONTEXT_PAGES)[number];

/** Ticket lifecycle vocabulary (server-owned; read-only for customers). */
export type SupportTicketStatus =
  | "NEW"
  | "OPEN"
  | "IN_PROGRESS"
  | "WAITING_USER"
  | "RESOLVED"
  | "CLOSED";

export type SupportTicketPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

/** One row of `GET /support/tickets` (server list projection — exact). */
export type SupportTicketListItem = {
  conversation_id: string;
  subject: string;
  status: SupportTicketStatus;
  priority: SupportTicketPriority;
  category_id: string | null;
  assignee_id: string | null;
  escalated: boolean;
  created_at: string;
  updated_at: string;
};

export type SupportTicketListResponse = {
  total: number;
  page: number;
  limit: number;
  items: SupportTicketListItem[];
};

/** One message of `GET /support/tickets/:id/messages` (exact projection). */
export type SupportTicketMessage = {
  message_id: string;
  conversation_seq: number | null;
  sender_id: string | null;
  content: string;
  message_type: string;
  visibility: string;
  author_role: "CUSTOMER" | "AGENT" | "SYSTEM";
  sent_at: string | null;
  edited_at: string | null;
};

export type SupportTicketMessagesResponse = {
  items: SupportTicketMessage[];
  next_before_seq: number | null;
  has_more: boolean;
};

/** Detail projection (customer scope: `resolution_summary` is ABSENT). */
export type SupportTicketDetail = {
  conversation_id: string;
  subject: string;
  status: SupportTicketStatus;
  priority: SupportTicketPriority;
  category_id: string | null;
  context_page: SupportContextPage | null;
  assignee_id: string | null;
  escalated: boolean;
  resolved_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
  viewer: { scope: "customer" | "staff" };
  allowed_actions: string[];
  participants: {
    user_id: string | null;
    role: string;
    joined_at: string;
  }[];
  messages_preview: SupportTicketMessage[];
};

/** Enabled category row from `GET /support/categories` (exact projection). */
export type SupportCategory = {
  id: string;
  slug: string;
  name_fa: string;
  parent_id: string | null;
};

export type SupportCategoryListResponse = { items: SupportCategory[] };

export type CreateTicketRequest = {
  subject: string;
  category_id: string;
  priority?: SupportTicketPriority;
  initial_message?: string;
  context_page?: SupportContextPage;
};

export type CreateTicketResponse = {
  conversation_id: string;
  subject: string;
  status: "NEW";
  priority: SupportTicketPriority;
  category_id: string;
  escalated: boolean;
  created_at: string;
};

/**
 * OPS-047 client half: a fresh, non-guessable key per user attempt.
 * Web-crypto based (the app's established pattern — see pinCrypto), with a
 * Math.random fallback for environments without `crypto.getRandomValues`.
 */
export function newIdempotencyKey(): string {
  const bytes = new Uint8Array(16);
  const webCrypto = (
    globalThis as { crypto?: { getRandomValues?: (b: Uint8Array) => void } }
  ).crypto;
  if (webCrypto?.getRandomValues) {
    webCrypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const supportApi = {
  /** GET /support/tickets — the actor's OWN tickets (server-derived scope). */
  listTickets: (params?: { page?: number; limit?: number; status?: string }) =>
    apiClient
      .get<SupportTicketListResponse>("/support/tickets", { params })
      .then((r) => r.data),

  /** GET /support/tickets/:id — detail (customer scope projection). */
  getTicket: (ticketId: string) =>
    apiClient
      .get<SupportTicketDetail>(`/support/tickets/${ticketId}`)
      .then((r) => r.data),

  /** GET /support/tickets/:id/messages — customer-visible thread ONLY. */
  listMessages: (ticketId: string, params?: { limit?: number }) =>
    apiClient
      .get<SupportTicketMessagesResponse>(
        `/support/tickets/${ticketId}/messages`,
        { params },
      )
      .then((r) => r.data),

  /** POST /support/tickets — Idempotency-Key REQUIRED (OPS-047). */
  createTicket: (payload: CreateTicketRequest, idempotencyKey: string) =>
    apiClient
      .post<CreateTicketResponse>("/support/tickets", payload, {
        headers: { "Idempotency-Key": idempotencyKey },
      })
      .then((r) => r.data),

  /** POST /support/tickets/:id/messages — Idempotency-Key REQUIRED. */
  replyToTicket: (
    ticketId: string,
    content: string,
    idempotencyKey: string,
  ) =>
    apiClient
      .post<SupportTicketMessage>(
        `/support/tickets/${ticketId}/messages`,
        { content },
        { headers: { "Idempotency-Key": idempotencyKey } },
      )
      .then((r) => r.data),

  /**
   * GET /support/categories — the REAL staff-gated enumeration. A customer
   * receives 403 PERMISSION_DENIED; callers must surface that truthfully
   * (the app has no customer-scoped category source in the current contract).
   */
  listCategories: () =>
    apiClient
      .get<SupportCategoryListResponse>("/support/categories")
      .then((r) => r.data),
};
