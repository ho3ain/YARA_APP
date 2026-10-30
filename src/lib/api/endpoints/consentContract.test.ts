import { parseConsentResponse } from "./consentContract";
import { settingsApi } from "./settings";
import { apiClient } from "../client";

jest.mock("../client", () => ({ apiClient: { get: jest.fn(), put: jest.fn() } }));

const entry = { purpose: "survey", granted: false, user_controlled: true,
  policy_version: "v1.1", changed_at: null, source: null, needs_reask: false };
const response = { policy_version: "v1.1", consents: [entry] };

describe("real consent API contract", () => {
  beforeEach(() => jest.clearAllMocks());
  it("unwraps GET and presents policy copy for the real backend shape", async () => {
    (apiClient.get as jest.Mock).mockResolvedValue({ data: response });
    await expect(settingsApi.consents()).resolves.toMatchObject([{ purpose: "survey", title: "نظرسنجی", granted: false }]);
  });
  it("unwraps PUT without changing the server state", async () => {
    (apiClient.put as jest.Mock).mockResolvedValue({ data: { ...response, consents: [{ ...entry, granted: true }] } });
    const changes = [{ purpose: "survey" as const, granted: true, policy_version: "v1.1" }];
    await expect(settingsApi.updateConsents(changes)).resolves.toMatchObject([{ granted: true }]);
    expect(apiClient.put).toHaveBeenCalledWith("/account/consents", { changes, source: "settings" });
  });
  it("rejects malformed and unknown-version responses instead of crashing on array methods or fabricating state", () => {
    for (const value of [null, {}, [], { policy_version: "v2", consents: [entry] }, { policy_version: "v1.1", consents: [{}] }]) {
      expect(() => parseConsentResponse(value)).toThrow();
    }
  });
});
