import { consultationCasesApi } from "@/src/lib/api/endpoints/consultationCases";
import {
  HUB_PENDING_STATUSES,
  loadServiceHubCases,
} from "./loadServiceHubCases";
import { selectResumeCase } from "./serviceHubPresentation";

jest.mock("@/src/lib/api/endpoints/consultationCases", () => ({
  consultationCasesApi: { list: jest.fn() },
}));
const list = jest.mocked(consultationCasesApi.list);
beforeEach(() => list.mockReset());

it("uses a single request for a complete small history", async () => {
  list.mockResolvedValue({
    items: [
      { case_id: "a", status: "draft" },
      { case_id: "b", status: "completed" },
    ],
    total: 2,
    page: 1,
    limit: 50,
  });
  expect(await loadServiceHubCases()).toMatchObject({
    pendingCount: 1,
    completeHistory: true,
  });
  expect(list).toHaveBeenCalledTimes(1);
});

it("finds a live case beyond page one without downloading the entire history", async () => {
  list.mockImplementation(async (params) =>
    params?.status
      ? {
          items:
            params.status === "awaiting_patient"
              ? [{ case_id: "old-live-case", status: "awaiting_patient" }]
              : [],
          total: params.status === "awaiting_patient" ? 2 : 0,
          page: 1,
          limit: 1,
        }
      : {
          items: [{ case_id: "new-closed-case", status: "completed" }],
          total: 100,
          page: 1,
          limit: 50,
        },
  );
  const result = await loadServiceHubCases();
  expect(result.pendingCount).toBe(2);
  expect(result.completeHistory).toBe(false);
  expect(selectResumeCase(result.items)?.caseId).toBe("old-live-case");
  expect(list).toHaveBeenCalledTimes(1 + HUB_PENDING_STATUSES.length);
});

it("deduplicates cases that occur in both recent history and status reads", async () => {
  const row = { case_id: "a", status: "draft" };
  list.mockImplementation(async (params) => ({
    items: params?.status && params.status !== "draft" ? [] : [row],
    total: params?.status ? (params.status === "draft" ? 1 : 0) : 100,
    page: 1,
    limit: 50,
  }));
  expect((await loadServiceHubCases()).items).toEqual([row]);
});

it("propagates a status read failure instead of claiming no unfinished work", async () => {
  list.mockResolvedValueOnce({ items: [], total: 100, page: 1, limit: 50 });
  list.mockRejectedValue(new Error("offline"));
  await expect(loadServiceHubCases()).rejects.toThrow("offline");
});
