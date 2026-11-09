import {
  HUB_QUICK_ACTIONS,
  HUB_SUGGESTIONS,
  hubFeature,
  selectResumeCase,
} from "./serviceHubPresentation";
import { isActionable } from "../catalog/serviceHubCatalog";
import { Routes } from "@/src/navigation/routes";

describe("resume selection", () => {
  it("returns null for no work or terminal/unknown cases", () => {
    expect(selectResumeCase([])).toBeNull();
    expect(
      selectResumeCase(
        ["completed", "cancelled", "refunded", "unknown", "answered"].map(
          (status) => ({ case_id: status, status }),
        ),
      ),
    ).toBeNull();
  });
  it("prioritizes a waiting reply and active chat over drafts or payments", () => {
    const cases = [
      "draft",
      "awaiting_payment",
      "in_consultation",
      "awaiting_patient",
    ].map((status) => ({ case_id: status, status }));
    expect(selectResumeCase(cases)?.caseId).toBe("awaiting_patient");
    expect(cases[0].status).toBe("draft"); // no mutation of cached data
  });
  it("ignores invalid ids and statuses", () => {
    expect(
      selectResumeCase([
        { status: "draft" },
        { case_id: "", status: "draft" },
        { case_id: "x", status: {} },
      ]),
    ).toBeNull();
  });
  it("sorts equal-priority cases by real recency, tolerating invalid dates", () => {
    expect(
      selectResumeCase([
        { case_id: "bad-date", status: "draft", updated_at: "invalid" },
        { case_id: "old", status: "draft", created_at: "2026-01-01" },
        { case_id: "latest", status: "draft", updated_at: "2026-11-09" },
      ])?.caseId,
    ).toBe("latest");
  });
  it.each([
    "draft",
    "awaiting_payment",
    "accepted",
    "in_consultation",
    "awaiting_patient",
    "submitted",
    "awaiting_assignment",
  ])("resumes %s using its exact id and mounted route", (status) => {
    expect(
      selectResumeCase([{ case_id: "saved-id", status }])?.feature.destination,
    ).toEqual({
      kind: "root",
      root: Routes.Root.Consultation,
      screen: Routes.Consultation.CaseDetail,
      params: { caseId: "saved-id" },
    });
  });
});

describe("discovery content", () => {
  it("keeps six stable unique quick actions, all with real destinations", () => {
    expect(HUB_QUICK_ACTIONS).toHaveLength(6);
    expect(new Set(HUB_QUICK_ACTIONS.map((row) => row.id)).size).toBe(6);
    for (const { id } of [...HUB_QUICK_ACTIONS, ...HUB_SUGGESTIONS]) {
      expect(isActionable(hubFeature(id).status)).toBe(true);
      expect(hubFeature(id).destination).not.toBeNull();
    }
  });
  it("fails loudly for missing catalog entries", () => {
    expect(() => hubFeature("missing")).toThrow(
      "SERVICE_HUB_FEATURE_MISSING:missing",
    );
  });
});
