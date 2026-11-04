/**
 * CareTask + connection-activity contract at the mobile ↔ backend seam
 * (spec §10.1/§10.2-ready backend, §5 pages 5/6/15).
 *
 * Pins the exact requests the care-circle screens make and the response
 * shapes they read, so a silent field rename at the seam fails here instead
 * of rendering an empty task list in production.
 */

import { careTasksApi } from "./careTasks";
import { connectionApi } from "./connection";

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPatch = jest.fn();

jest.mock("@/src/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  mockPatch.mockReset();
});

describe("care tasks", () => {
  it("lists with patient filter and pagination", async () => {
    mockGet.mockResolvedValue({ data: { items: [], total: 0, page: 1, limit: 20 } });
    const page = await careTasksApi.list({ patient_id: "p-1", limit: 50 });
    expect(mockGet).toHaveBeenCalledWith("/care-tasks", {
      params: { patient_id: "p-1", limit: 50 },
    });
    expect(page.items).toEqual([]);
  });

  it("creates with the documented body (no reminder fields invented)", async () => {
    mockPost.mockResolvedValue({ data: { id: "t-1" } });
    await careTasksApi.create({ patient_id: "p-1", title: "تهیه دارو" });
    expect(mockPost).toHaveBeenCalledWith("/care-tasks", {
      patient_id: "p-1",
      title: "تهیه دارو",
    });
  });

  it("assign/complete/cancel/confirm hit the action routes", async () => {
    mockPost.mockResolvedValue({ data: { id: "t-1" } });
    await careTasksApi.assign("t-1", "user-2");
    expect(mockPost).toHaveBeenCalledWith("/care-tasks/t-1/assign", {
      assigned_to_user_id: "user-2",
    });
    await careTasksApi.complete("t-1");
    expect(mockPost).toHaveBeenCalledWith("/care-tasks/t-1/complete", {});
    await careTasksApi.cancel("t-1");
    expect(mockPost).toHaveBeenCalledWith("/care-tasks/t-1/cancel", {});
    await careTasksApi.confirm("t-1");
    expect(mockPost).toHaveBeenCalledWith("/care-tasks/t-1/confirm", {});
  });
});

describe("connection activity (spec §10.1)", () => {
  it("reads the party-only history page", async () => {
    mockGet.mockResolvedValue({
      data: { items: [], total: 0, page: 1, limit: 20, total_pages: 0 },
    });
    await connectionApi.getActivity("c-1", 2, 20);
    expect(mockGet).toHaveBeenCalledWith("/connections/c-1/activity", {
      params: { page: 2, limit: 20 },
    });
  });
});
