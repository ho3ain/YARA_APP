/**
 * Symptom catalog endpoint contract.
 *
 * The backend accepts `q`, `category_id`, `limit` and `offset` on
 * `GET /symptoms/catalog`, and serves category counts on
 * `GET /symptoms/categories`. The client must translate the App's camelCase
 * options into exactly those query keys and must not send empty values that
 * would be interpreted as filters.
 */

import { symptomApi } from "./symptom";

const mockRequest = jest.fn();

jest.mock("../client", () => ({
  apiClient: {
    get: (...args: unknown[]) => mockRequest("GET", ...args),
    post: (...args: unknown[]) => mockRequest("POST", ...args),
  },
}));

describe("symptomApi catalog contract", () => {
  beforeEach(() => {
    mockRequest.mockReset();
    mockRequest.mockResolvedValue({ data: [] });
  });

  it("requests the seeded category list with counts", async () => {
    await symptomApi.categories();

    expect(mockRequest).toHaveBeenCalledWith("GET", "/symptoms/categories");
  });

  it("sends no query parameters for the historical full catalog", async () => {
    await symptomApi.catalog();

    expect(mockRequest).toHaveBeenCalledWith("GET", "/symptoms/catalog", {
      params: {},
    });
  });

  it("maps camelCase options to the backend query keys", async () => {
    await symptomApi.catalog({
      q: "سردرد",
      categoryId: "c-1",
      limit: 50,
      offset: 100,
    });

    expect(mockRequest).toHaveBeenCalledWith("GET", "/symptoms/catalog", {
      params: { q: "سردرد", category_id: "c-1", limit: 50, offset: 100 },
    });
  });

  it("drops empty and null narrowing instead of sending blank filters", async () => {
    await symptomApi.catalog({
      q: "",
      categoryId: null,
      limit: null,
      offset: null,
    });

    expect(mockRequest).toHaveBeenCalledWith("GET", "/symptoms/catalog", {
      params: {},
    });
  });

  it("keeps the legacy alias-search route working with narrowing", async () => {
    await symptomApi.searchCatalog("کمردرد", { limit: 20 });

    expect(mockRequest).toHaveBeenCalledWith("GET", "/symptoms/catalog/search", {
      params: { q: "کمردرد", limit: 20 },
    });
  });
});
