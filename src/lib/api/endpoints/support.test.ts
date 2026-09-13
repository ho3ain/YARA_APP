/**
 * OPS-063 — the support endpoint client, contract-pinned.
 *
 * Everything asserted here is a REAL backend contract fact: the
 * Idempotency-Key header on create AND reply (OPS-047), the exact paths,
 * the six-value context_page vocabulary, and the fresh-key-per-attempt
 * rule. `apiClient` is mocked (the transport is covered elsewhere); the
 * CONTRACT is not.
 */

import { supportApi, newIdempotencyKey, SUPPORT_CONTEXT_PAGES } from "./support";

const mockRequest = jest.fn();

jest.mock("../client", () => ({
  apiClient: {
    get: (...args: unknown[]) => mockRequest("GET", ...args),
    post: (...args: unknown[]) => mockRequest("POST", ...args),
  },
}));

describe("supportApi (OPS-063)", () => {
  beforeEach(() => {
    mockRequest.mockReset();
    mockRequest.mockResolvedValue({ data: { items: [] } });
  });

  it("1. the context_page vocabulary is EXACTLY the locked six screens", () => {
    expect(SUPPORT_CONTEXT_PAGES).toEqual([
      "today",
      "treatment",
      "settings",
      "export",
      "reminder",
      "content",
    ]);
  });

  it("2. createTicket POSTs /support/tickets with the REQUIRED Idempotency-Key header and the full payload", async () => {
    mockRequest.mockResolvedValue({ data: { conversation_id: "t-1" } });
    const payload = {
      subject: "مشکل در ثبت دارو",
      category_id: "c-1",
      initial_message: "توضیح مشکل",
      context_page: "treatment" as const,
    };
    const result = await supportApi.createTicket(payload, "key-123");
    expect(mockRequest).toHaveBeenCalledWith(
      "POST",
      "/support/tickets",
      payload,
      { headers: { "Idempotency-Key": "key-123" } },
    );
    expect(result).toEqual({ conversation_id: "t-1" });
  });

  it("3. replyToTicket POSTs the message with its own Idempotency-Key header", async () => {
    mockRequest.mockResolvedValue({ data: { message_id: "m-1" } });
    await supportApi.replyToTicket("t-1", "پاسخ من", "key-456");
    expect(mockRequest).toHaveBeenCalledWith(
      "POST",
      "/support/tickets/t-1/messages",
      { content: "پاسخ من" },
      { headers: { "Idempotency-Key": "key-456" } },
    );
  });

  it("4. listTickets GETs /support/tickets (own-scope server-derived) with pagination params", async () => {
    await supportApi.listTickets({ page: 1, limit: 50 });
    expect(mockRequest).toHaveBeenCalledWith("GET", "/support/tickets", {
      params: { page: 1, limit: 50 },
    });
  });

  it("5. getTicket and listMessages hit the exact detail/message paths", async () => {
    await supportApi.getTicket("t-9");
    await supportApi.listMessages("t-9", { limit: 100 });
    expect(mockRequest).toHaveBeenNthCalledWith(1, "GET", "/support/tickets/t-9");
    expect(mockRequest).toHaveBeenNthCalledWith(2, "GET", "/support/tickets/t-9/messages", {
      params: { limit: 100 },
    });
  });

  it("6. listCategories GETs the REAL staff-gated enumeration (no substitute source exists)", async () => {
    await supportApi.listCategories();
    expect(mockRequest).toHaveBeenCalledWith("GET", "/support/categories");
  });

  it("7. newIdempotencyKey mints a fresh 32-hex key per call (never reused)", () => {
    const a = newIdempotencyKey();
    const b = newIdempotencyKey();
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(b).toMatch(/^[0-9a-f]{32}$/);
    expect(a).not.toBe(b);
  });
});
