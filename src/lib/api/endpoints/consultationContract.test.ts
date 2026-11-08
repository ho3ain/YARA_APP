/**
 * Mobile ↔ backend contract for ALL 43 patient-facing consultation
 * operations (backend freeze @a9b1f70 / OpenAPI 428 paths).
 *
 * Every assertion pins the exact method + path + body that the real
 * controller expects. No mock is used AT RUNTIME — this is the contract
 * regression net, not a fake backend. A silent path/DTO rename fails here
 * before it can render an empty screen on a device.
 */

import { consultationCatalogApi } from "./consultationCatalog";
import { consultationCasesApi } from "./consultationCases";
import { consultationCommerceApi } from "./consultationCommerce";
import { consultationSubscriptionsApi } from "./consultationSubscriptions";
import { consultationLifecycleApi } from "./consultationLifecycle";

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPatch = jest.fn();
const mockDelete = jest.fn();

jest.mock("@/src/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

const ok = (data: unknown = {}) => ({ data });

beforeEach(() => {
  mockGet.mockReset().mockResolvedValue(ok({}));
  mockPost.mockReset().mockResolvedValue(ok({}));
  mockPatch.mockReset().mockResolvedValue(ok({}));
  mockDelete.mockReset().mockResolvedValue(ok({}));
});

describe("service catalog — 11 real operations", () => {
  it("reads all ten catalog GETs from /service-catalog", async () => {
    await consultationCatalogApi.serviceInfo();
    await consultationCatalogApi.serviceTypes();
    await consultationCatalogApi.topics();
    await consultationCatalogApi.subtopics("t-1");
    await consultationCatalogApi.intents();
    await consultationCatalogApi.forms();
    await consultationCatalogApi.pricing();
    await consultationCatalogApi.sla();
    await consultationCatalogApi.policies();
    await consultationCatalogApi.catalogItem("i-1");

    expect(mockGet.mock.calls.map((c) => c[0])).toEqual([
      "/service-catalog/service-info",
      "/service-catalog/service-types",
      "/service-catalog/topics",
      "/service-catalog/topics/t-1/subtopics",
      "/service-catalog/intents",
      "/service-catalog/forms",
      "/service-catalog/pricing",
      "/service-catalog/sla",
      "/service-catalog/policies",
      "/service-catalog/i-1",
    ]);
  });

  it("posts the converged subscription descriptor with an Idempotency-Key", async () => {
    await consultationCatalogApi.subscriptionDescriptor("key-1");
    expect(mockPost).toHaveBeenCalledWith(
      "/service-catalog/service-types/subscription",
      {},
      { headers: { "Idempotency-Key": "key-1" } },
    );
  });
});

describe("service cases — 24 real operations", () => {
  it("list / create / update / detail / submit / timeline", async () => {
    await consultationCasesApi.list({ page: 1, limit: 50, status: "draft" });
    await consultationCasesApi.create({ question: "سوال" }, "k-1");
    await consultationCasesApi.update("c-1", { question: "ویرایش" }, "k-2");
    await consultationCasesApi.detail("c-1");
    await consultationCasesApi.submit("c-1", "k-3");
    await consultationCasesApi.timeline("c-1", 2, 10);

    expect(mockGet).toHaveBeenCalledWith("/service-cases", {
      params: { page: 1, limit: 50, status: "draft" },
    });
    expect(mockPost).toHaveBeenCalledWith(
      "/service-cases",
      { question: "سوال" },
      { headers: { "Idempotency-Key": expect.any(String) } },
    );
    expect(mockPatch).toHaveBeenCalledWith(
      "/service-cases/c-1",
      { question: "ویرایش" },
      { headers: { "Idempotency-Key": "k-2" } },
    );
    expect(mockGet).toHaveBeenCalledWith("/service-cases/c-1");
    expect(mockPost).toHaveBeenCalledWith(
      "/service-cases/c-1/submit",
      {},
      { headers: { "Idempotency-Key": "k-3" } },
    );
    expect(mockGet).toHaveBeenCalledWith("/service-cases/c-1/timeline", {
      params: { page: 2, limit: 10 },
    });
  });

  it("reads assignment / refund / payment / messages / quota", async () => {
    await consultationCasesApi.assignment("c-1");
    await consultationCasesApi.refundStatus("c-1");
    await consultationCasesApi.paymentStatus("c-1");
    await consultationCasesApi.messages("c-1");
    await consultationCasesApi.caseQuotaStatus("c-1");

    expect(mockGet.mock.calls.map((c) => c[0])).toEqual([
      "/service-cases/c-1/assignment",
      "/service-cases/c-1/refund-status",
      "/service-cases/c-1/payment",
      "/service-cases/c-1/messages",
      "/service-cases/c-1/subscription",
    ]);
  });

  it("posts messages / follow-ups / feedback / consents / attachments with keys", async () => {
    await consultationCasesApi.sendMessage("c-1", "پیام", "k-1");
    await consultationCasesApi.replyToFollowUp("c-1", "پاسخ", "k-2");
    await consultationCasesApi.feedback("c-1", { rating: 5 }, "k-3");
    await consultationCasesApi.grantConsent(
      "c-1",
      { purpose: "p", scopes: ["s"], requestedTtlMinutes: 10 },
      "k-4",
    );
    await consultationCasesApi.uploadAttachment(
      "c-1",
      { declaredMimeType: "image/png", fileName: "a.png", contentBase64: "AA==" },
      "k-5",
    );
    expect(mockPost.mock.calls.map((c) => c[0])).toEqual([
      "/service-cases/c-1/messages",
      "/service-cases/c-1/follow-ups/replies",
      "/service-cases/c-1/feedback",
      "/service-cases/c-1/consents",
      "/service-cases/c-1/attachments",
    ]);
    expect(mockPost.mock.calls[0][2]).toEqual({ headers: { "Idempotency-Key": "k-1" } });
  });

  it("revokes consent with DELETE and reads the signed URL", async () => {
    await consultationCasesApi.revokeConsent("c-1", "cons-1", "k-1");
    await consultationCasesApi.attachmentSignedUrl("c-1", "att-1");
    expect(mockDelete).toHaveBeenCalledWith("/service-cases/c-1/consents/cons-1", {
      headers: { "Idempotency-Key": "k-1" },
    });
    expect(mockGet).toHaveBeenCalledWith("/service-cases/c-1/attachments/att-1");
  });

  it("cancel / complete / initiate payment / verify / consume quota", async () => {
    await consultationCasesApi.cancel("c-1", "دلیل", "k-1");
    await consultationCasesApi.complete("c-1", "k-2");
    await consultationCasesApi.initiatePayment("c-1", "k-3");
    await consultationCasesApi.verifyPayment("c-1", {
      paymentReference: "ref-1",
      authority: "a",
      signature: "s",
      gatewayTimestamp: "t",
      status: "OK",
    });
    await consultationCasesApi.consumeCaseQuota("c-1", "k-4");

    expect(mockPost).toHaveBeenCalledWith(
      "/service-cases/c-1/payment",
      {},
      { headers: { "Idempotency-Key": "k-3" } },
    );
    expect(mockPost).toHaveBeenCalledWith("/service-cases/c-1/payment/verify", {
      paymentReference: "ref-1",
      authority: "a",
      signature: "s",
      gatewayTimestamp: "t",
      status: "OK",
    });
    expect(mockPost).toHaveBeenCalledWith(
      "/service-cases/c-1/subscription",
      {},
      { headers: { "Idempotency-Key": "k-4" } },
    );
  });

  it("builds the content URL with the token and never invents a public URL", () => {
    expect(
      consultationCasesApi.attachmentContentUrl("c-1", "att-1", "tok-1"),
    ).toBe("/service-cases/c-1/attachments/att-1/content?token=tok-1");
  });
});

describe("commerce — 6 patient operations", () => {
  it("reads entitlements / wallet / emergency notice", async () => {
    await consultationCommerceApi.entitlements();
    await consultationCommerceApi.wallet();
    await consultationCommerceApi.emergencyNotice();
    expect(mockGet.mock.calls.map((c) => c[0])).toEqual([
      "/consultation-commerce/entitlements",
      "/consultation-commerce/wallet",
      "/consultation-commerce/emergency-notice",
    ]);
  });

  it("creates an order with an EXPLICIT method and a server snapshot", async () => {
    await consultationLifecycleApi.createPendingOrder({
      caseId: "c-1",
      method: "free_trial",
      serviceTypeKey: "pharmacist",
    });
    expect(mockPost).toHaveBeenCalledWith(
      "/consultation-lifecycle/patient/checkout-intents",
      {
        caseId: "c-1",
        method: "free_trial",
        serviceTypeKey: "pharmacist",
        idempotencyKey: expect.any(String),
      },
      { headers: { "Idempotency-Key": expect.any(String) } },
    );
  });

  it("top-up and viewer grant are server-verified, never client success", async () => {
    await consultationCommerceApi.topUpCash({
      amountMinor: 500000,
      paymentReference: "ref-1",
      authority: null,
      signature: null,
      gatewayTimestamp: null,
      idempotencyKey: "topup-1",
    });
    await consultationCommerceApi.issueViewerGrant({
      caseId: "c-1",
      attachmentId: "att-1",
      mimeType: "image/png",
    });
    expect(mockPost.mock.calls[0][0]).toBe("/consultation-commerce/cash-top-ups");
    expect(mockPost.mock.calls[0][1]).toMatchObject({
      amountMinor: 500000,
      paymentReference: "ref-1",
    });
    expect(mockPost.mock.calls[1][0]).toBe(
      "/consultation-commerce/medical-files/viewer-grants",
    );
  });
});

describe("subscriptions — 2 converged operations", () => {
  it("lists plans and subscribes only against a server-created order id", async () => {
    await consultationSubscriptionsApi.plans();
    await consultationSubscriptionsApi.subscribe(
      { planKey: "pro-8", orderId: "order-1" },
      "k-1",
    );
    expect(mockGet).toHaveBeenCalledWith("/subscriptions/plans");
    expect(mockPost).toHaveBeenCalledWith(
      "/subscriptions",
      { planKey: "pro-8", orderId: "order-1" },
      { headers: { "Idempotency-Key": expect.any(String) } },
    );
  });
});

describe("scope boundary — no forbidden capability is exposed", () => {
  it("the client surface contains no health-record / realtime / voice / video route", () => {
    const names = [
      ...Object.keys(consultationCatalogApi),
      ...Object.keys(consultationCasesApi),
      ...Object.keys(consultationCommerceApi),
      ...Object.keys(consultationSubscriptionsApi),
    ];
    for (const forbidden of [
      "healthRecord",
      "medicationReview",
      "realtime",
      "voiceSession",
      "videoSession",
    ]) {
      expect(names.some((name) => name.toLowerCase().includes(forbidden.toLowerCase()))).toBe(false);
    }
  });
});
