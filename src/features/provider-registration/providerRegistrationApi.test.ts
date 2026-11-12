import { apiClient } from "@/src/lib/api/client";
import { canEditApplication, providerRegistrationApi, withEvidence, type ProviderDraft } from "./providerRegistrationApi";
jest.mock("@/src/lib/api/client", () => ({ apiClient: { get: jest.fn(), post: jest.fn(), patch: jest.fn() } }));
const client = jest.mocked(apiClient);
afterEach(() => jest.clearAllMocks());
it("uses canonical authenticated endpoints with compare-and-swap, no actor/verification payload", async () => {
  client.post.mockResolvedValue({ data: { version: 2 } }); client.get.mockResolvedValue({ data: { version: 2 } }); client.patch.mockResolvedValue({ data: { version: 3 } });
  const draft: ProviderDraft = { first_name: "TEST", last_name: "TEST", license_number: "TEST", claims: [] };
  await providerRegistrationApi.initialize(); await providerRegistrationApi.read(); await providerRegistrationApi.save(2, draft); await providerRegistrationApi.submit(3);
  expect(client.post.mock.calls).toEqual([["/provider-registration/me"], ["/provider-registration/me/submit", { expected_version: 3 }]]);
  expect(client.patch).toHaveBeenCalledWith("/provider-registration/me", { expected_version: 2, draft });
});
it("propagates conflicts without replaying writes", async () => {
  client.patch.mockRejectedValue(new Error("CONFLICT"));
  await expect(providerRegistrationApi.save(4, { first_name: "TEST", last_name: "", license_number: "", claims: [] })).rejects.toThrow("CONFLICT");
  expect(client.patch).toHaveBeenCalledTimes(1);
});
it("links uploaded evidence immutably and never duplicates a document id", () => {
  const draft: ProviderDraft = { first_name: "", last_name: "", license_number: "", claims: [] };
  const linked = withEvidence(draft, "credential", "document");
  expect(draft.claims).toHaveLength(0);
  expect(withEvidence(linked, "credential", "document").claims[0].document_ids).toEqual(["document"]);
});
it("permits only draft and correction editing; unknown states fail closed", () => {
  expect(canEditApplication("DRAFT")).toBe(true); expect(canEditApplication("NEEDS_CORRECTION")).toBe(true);
  ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "unknown"].forEach((state) => expect(canEditApplication(state)).toBe(false));
});
