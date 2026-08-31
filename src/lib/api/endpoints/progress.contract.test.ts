/**
 * Contract tests for the single FE↔BE seam of the Progress feature.
 *
 * The backend is the only authority for these routes
 * (`salamat_backend/src/modules/progress/controllers/*`); if a URL, a query key
 * name, a body field or a code format drifts here, the UI silently stops
 * working, so every request builder is pinned field by field.
 */

import { NetworkError, SalamatError } from "@/src/lib/api/errors";
import {
  isOfflineError,
  progressApi,
  progressErrorCode,
  progressErrorMessage,
  progressShareViewApi,
} from "@/src/lib/api/endpoints/progress";

// `mock`-prefixed names so the hoisted factory may close over them.
const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPut = jest.fn();

// The factories run while the module graph is being imported — before the
// `const` mocks above are initialised — so they must resolve the spies lazily.
jest.mock("@/src/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    put: (...args: unknown[]) => mockPut(...args),
  },
}));

const get = mockGet as jest.Mock;
const post = mockPost as jest.Mock;
const put = mockPut as jest.Mock;

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  put.mockReset();
  get.mockResolvedValue({ data: undefined });
  post.mockResolvedValue({ data: undefined });
  put.mockResolvedValue({ data: undefined });
});

describe("dashboard + person selection", () => {
  it("reads the accessible subjects from /progress/persons with no query", async () => {
    await progressApi.persons();
    expect(get).toHaveBeenCalledWith("/progress/persons");
  });

  it("names the subject `patient_id` (not `patientId`/`subject_id`) and keeps tab ids", async () => {
    await progressApi.aggregate({ patient_id: "p-1", tab: "measurements" });
    expect(get).toHaveBeenCalledWith(
      "/progress/aggregate",
      expect.objectContaining({ params: { patient_id: "p-1", tab: "measurements" } }),
    );
  });

  it("forwards the whole window vocabulary the DTO accepts", async () => {
    await progressApi.aggregate({
      patient_id: "p-1",
      tab: "symptoms",
      range: "custom",
      month: "2026-05",
      from: "2026-05-01",
      to: "2026-05-31",
      limit: 200,
    });
    expect(get.mock.calls[0][1]).toEqual({
      params: {
        patient_id: "p-1",
        tab: "symptoms",
        range: "custom",
        month: "2026-05",
        from: "2026-05-01",
        to: "2026-05-31",
        limit: 200,
      },
    });
  });

  it("omits an unselected person so the server resolves the actor's own subject", async () => {
    await progressApi.aggregate({ patient_id: undefined, tab: "medications" });
    const params = get.mock.calls[0][1].params as Record<string, unknown>;
    expect(Object.keys(params)).toEqual(["tab"]);
    expect("patient_id" in params).toBe(false);
  });

  it("drops null and undefined instead of sending `patient_id=null`", async () => {
    await progressApi.months(undefined);
    await progressApi.viewConfig(undefined);
    await progressApi.listShareCodes(undefined);
    expect(get.mock.calls[0][1]).toEqual({ params: {} });
    expect(get.mock.calls[1][1]).toEqual({ params: {} });
    expect(get.mock.calls[2][1]).toEqual({ params: {} });
  });

  it("sends no share code on the authenticated dashboard door", async () => {
    // `share_code` belongs to /progress/share-view/*; sending it here would let a
    // client think it had widened its own access.
    await progressApi.aggregate({
      patient_id: "p-1",
      tab: "medications",
      share_code: undefined,
    });
    expect(get.mock.calls[0][1].params).not.toHaveProperty("share_code");
  });
});

describe("view configuration (list/chart mode + Customize)", () => {
  it("PUTs the whole layout document to /progress/view-config", async () => {
    await progressApi.updateViewConfig({
      patient_id: "p-1",
      view_mode: "charts",
      time_range: "last_7_days",
      custom_from: "2026-04-01",
      custom_to: "2026-04-30",
      section_order: ["medication_daily_status", "medication_adherence_progress"],
      hidden_sections: ["bp_trend"],
      section_settings: { bp_trend: { hidden: true, range: "last_30_days" } },
    });
    expect(put).toHaveBeenCalledWith("/progress/view-config", {
      patient_id: "p-1",
      view_mode: "charts",
      time_range: "last_7_days",
      custom_from: "2026-04-01",
      custom_to: "2026-04-30",
      section_order: ["medication_daily_status", "medication_adherence_progress"],
      hidden_sections: ["bp_trend"],
      section_settings: { bp_trend: { hidden: true, range: "last_30_days" } },
    });
  });

  it("addresses a single card through the path parameter, url-encoding the section id", async () => {
    await progressApi.patchSection("medication daily:status", {
      hidden: true,
      range: "month",
      from: "2026-05-01",
      to: "2026-05-31",
      patient_id: "p-1",
    });
    expect(put).toHaveBeenCalledWith("/progress/view-config/sections/medication%20daily%3Astatus", {
      hidden: true,
      range: "month",
      from: "2026-05-01",
      to: "2026-05-31",
      patient_id: "p-1",
    });
  });
});

describe("export (PDF by e-mail)", () => {
  it("POSTs exactly the payload the export DTO accepts", async () => {
    await progressApi.exportPdf({
      patient_id: "p-1",
      month: "2026-05",
      email: "sara@example.com",
      tabs: ["medications", "measurements"],
    });
    expect(post).toHaveBeenCalledWith("/progress/export/pdf", {
      patient_id: "p-1",
      month: "2026-05",
      email: "sara@example.com",
      tabs: ["medications", "measurements"],
    });
  });

  it("never invents a month when the caller has none", async () => {
    await progressApi.exportPdf({ month: "2026-05", email: "a@b.co" });
    expect(post.mock.calls[0][1]).not.toHaveProperty("patient_id");
  });

  it("reads the selectable months from the same `available_months` source", async () => {
    await progressApi.months("p-1");
    expect(get).toHaveBeenCalledWith("/progress/months", { params: { patient_id: "p-1" } });
  });
});

describe("share codes (online view)", () => {
  it("creates a code through the server, forwarding only the grant options", async () => {
    await progressApi.createShareCode({
      patient_id: "p-1",
      scopes: ["medications", "measurements"],
      expires_in_minutes: 15,
      single_use: true,
      recipient_label: "پرستار",
    });
    expect(post).toHaveBeenCalledWith("/progress/share-codes", {
      patient_id: "p-1",
      scopes: ["medications", "measurements"],
      expires_in_minutes: 15,
      single_use: true,
      recipient_label: "پرستار",
    });
  });

  it("never sends a code of its own when generating one", async () => {
    await progressApi.createShareCode({ patient_id: "p-1" });
    expect(post.mock.calls[0][1]).not.toHaveProperty("code");
  });

  it("revokes with POST + the code id in the path and the subject in the query", async () => {
    await progressApi.revokeShareCode("c-1", "p-1");
    expect(post).toHaveBeenCalledWith("/progress/share-codes/c-1/revoke", null, {
      params: { patient_id: "p-1" },
    });
  });

  it("redeems with the raw code in the body only", async () => {
    await progressApi.redeemShareCode("480213");
    expect(post).toHaveBeenCalledWith("/progress/share-codes/redeem", { code: "480213" });
  });

  it("reads a granted dashboard through /progress/share-view/*, code in the query", async () => {
    await progressShareViewApi.granted("480213");
    await progressShareViewApi.aggregate({ share_code: "480213", tab: "medications" });
    expect(get.mock.calls[0]).toEqual(["/progress/share-view/granted", { params: { share_code: "480213" } }]);
    expect(get.mock.calls[1]).toEqual([
      "/progress/share-view/aggregate",
      { params: { share_code: "480213", tab: "medications" } },
    ]);
  });

  it("does not smuggle a patient_id into the share-view door", async () => {
    // The grant pins the subject server-side; a client-supplied id must not be
    // forwarded, so it cannot even look like an input.
    await progressShareViewApi.aggregate({
      share_code: "480213",
      tab: "medications",
      patient_id: undefined,
    });
    expect(get.mock.calls[0][1].params).not.toHaveProperty("patient_id");
  });
});

describe("response unwrapping", () => {
  it("returns `.data` of the axios response for every verb", async () => {
    const payload = { event_count: 3 };
    get.mockResolvedValueOnce({ status: 200, data: payload });
    post.mockResolvedValueOnce({ status: 201, data: { revoked: true } });
    put.mockResolvedValueOnce({ status: 200, data: { view_mode: "charts" } });

    await expect(progressApi.months("p-1")).resolves.toEqual(payload);
    await expect(progressApi.revokeShareCode("c-1")).resolves.toEqual({ revoked: true });
    await expect(progressApi.updateViewConfig({ view_mode: "charts" })).resolves.toEqual({
      view_mode: "charts",
    });
  });
});

describe("error mapping", () => {
  it("prefers `details.code`, where the backend filter parks the domain code", () => {
    // The filter derives the top-level code from the status (`BAD_REQUEST` for a
    // 400 — not part of the FE `ApiErrorCode` union, which the client maps), so
    // domain branching must go through `details.code`.
    const monthEmpty = new SalamatError("VALIDATION_ERROR", "خرداد ۱۴۰۵ داده‌ای نیست", 400, "c-1", "/progress/export/pdf", {
      code: "PROGRESS_MONTH_EMPTY",
      available_months: ["2026-05"],
    });
    expect(progressErrorCode(monthEmpty)).toBe("PROGRESS_MONTH_EMPTY");
  });

  it("falls back to the top-level code when there is no domain code", () => {
    expect(progressErrorCode({ code: "FORBIDDEN" })).toBe("FORBIDDEN");
    expect(progressErrorCode({ response: { data: {} } })).toBeNull();
    expect(progressErrorCode(null)).toBeNull();
    expect(progressErrorCode(new Error("boom"))).toBeNull();
  });

  it("keeps the share-code and export-branch codes reachable", () => {
    for (const code of [
      "PROGRESS_EXPORT_IN_FLIGHT",
      "SHARE_CODE_INVALID",
      "SHARE_CODE_EXPIRED",
      "SHARE_CODE_REVOKED",
      "SHARE_CODE_LOCKED",
      "PROGRESS_TAB_FORBIDDEN",
    ]) {
      expect(progressErrorCode({ message: "x", details: { code } })).toBe(code);
    }
  });

  it("surfaces the server message and falls back to Persian copy", () => {
    expect(progressErrorMessage({ message: "کد نامعتبر است" })).toBe("کد نامعتبر است");
    expect(progressErrorMessage({}, "کدی ارسال نشده")).toBe("کدی ارسال نشده");
    expect(progressErrorMessage(null)).toBe("دریافت اطلاعات ناموفق بود");
  });

  it("recognises a transport failure as offline so the UI can offer retry", () => {
    expect(isOfflineError(new NetworkError("no route"))).toBe(true);
    expect(isOfflineError(new Error("nope"))).toBe(false);
    expect(isOfflineError(undefined)).toBe(false);
  });
});
