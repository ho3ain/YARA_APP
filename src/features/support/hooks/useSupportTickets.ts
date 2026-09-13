/**
 * Support tickets hooks — OPS-063.
 *
 * React Query over the real `supportApi` (no useEffect fetching, session-
 * scoped cache keys like every other read in the app). Mutations invalidate
 * the ticket's own keys; the Idempotency-Key is minted per ATTEMPT inside
 * `mutationFn` so a retry after a network failure is a NEW attempt (the
 * OPS-047 replay rule stays a user-visible re-submit, never a silent one).
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuthStore } from "@/src/app/state/authStore";
import {
  newIdempotencyKey,
  supportApi,
  type CreateTicketRequest,
  type SupportContextPage,
} from "@/src/lib/api/endpoints/support";

export const supportTicketKeys = {
  all: (userId: string | null) => ["support", "tickets", userId] as const,
  list: (userId: string | null) => ["support", "tickets", userId, "list"] as const,
  detail: (userId: string | null, ticketId: string) =>
    ["support", "tickets", userId, "detail", ticketId] as const,
  messages: (userId: string | null, ticketId: string) =>
    ["support", "tickets", userId, "messages", ticketId] as const,
  categories: (userId: string | null) =>
    ["support", "categories", userId] as const,
};

function useSessionUserId(): string | null {
  return useAuthStore((state) => state.user?.user_id ?? null);
}

/** «تیکت‌های من» — the actor's own tickets (server-derived scope). */
export function useMyTickets() {
  const userId = useSessionUserId();
  return useQuery({
    queryKey: supportTicketKeys.list(userId),
    queryFn: () => supportApi.listTickets({ page: 1, limit: 50 }),
    enabled: Boolean(userId),
  });
}

/** Detail projection for one ticket. */
export function useTicketDetail(ticketId: string) {
  const userId = useSessionUserId();
  return useQuery({
    queryKey: supportTicketKeys.detail(userId, ticketId),
    queryFn: () => supportApi.getTicket(ticketId),
    enabled: Boolean(userId) && Boolean(ticketId),
  });
}

/** Customer-visible messages (INTERNAL never arrives — server-filtered). */
export function useTicketMessages(ticketId: string) {
  const userId = useSessionUserId();
  return useQuery({
    queryKey: supportTicketKeys.messages(userId, ticketId),
    queryFn: () => supportApi.listMessages(ticketId, { limit: 100 }),
    enabled: Boolean(userId) && Boolean(ticketId),
  });
}

/**
 * Real categories enumeration. For the CURRENT contract this returns 403
 * for customers — the CreateTicketScreen renders that truthfully (no
 * invented categories, no fabricated default).
 */
export function useSupportCategories() {
  const userId = useSessionUserId();
  return useQuery({
    queryKey: supportTicketKeys.categories(userId),
    queryFn: () => supportApi.listCategories(),
    enabled: Boolean(userId),
    // A 403 is a stable contract fact, not a transient failure — do not
    // spin retries at the user's session.
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
}

export type CreateTicketInput = {
  subject: string;
  category_id: string;
  initial_message?: string;
  context_page?: SupportContextPage;
};

export function useCreateTicketMutation() {
  const userId = useSessionUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTicketInput) => {
      const payload: CreateTicketRequest = {
        subject: input.subject,
        category_id: input.category_id,
        initial_message: input.initial_message,
        context_page: input.context_page,
      };
      return supportApi.createTicket(payload, newIdempotencyKey());
    },
    onSuccess: () => {
      if (userId) {
        qc.invalidateQueries({ queryKey: supportTicketKeys.list(userId) });
      }
    },
  });
}

export function useTicketReplyMutation(ticketId: string) {
  const userId = useSessionUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (content: string) =>
      supportApi.replyToTicket(ticketId, content, newIdempotencyKey()),
    onSuccess: () => {
      if (userId) {
        qc.invalidateQueries({
          queryKey: supportTicketKeys.messages(userId, ticketId),
        });
        qc.invalidateQueries({
          queryKey: supportTicketKeys.detail(userId, ticketId),
        });
        qc.invalidateQueries({ queryKey: supportTicketKeys.list(userId) });
      }
    },
  });
}
