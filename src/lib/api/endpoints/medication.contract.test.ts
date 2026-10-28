/**
 * Medication catalog contract at the mobile ↔ backend seam.
 *
 * GET /medication/catalog returns `{ items, total, limit, offset }`.
 * The reminder wizard previously typed and read that response as
 * `{ data, total }`, so a successful backend search rendered as an empty
 * catalog. These tests pin the exact request and response page shape.
 */

import { medicationApi } from "./medication";

const mockGet = jest.fn();

jest.mock("@/src/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

beforeEach(() => {
  mockGet.mockReset();
});

describe("medication catalog search", () => {
  it("asks /medication/catalog with q and limit only", async () => {
    mockGet.mockResolvedValue({
      data: { items: [], total: 0, limit: 20, offset: 0 },
    });

    await medicationApi.searchCatalog("متفورمین ۵۰۰");

    expect(mockGet).toHaveBeenCalledWith("/medication/catalog", {
      params: { q: "متفورمین ۵۰۰", limit: 20 },
    });
  });

  it("returns the backend page with items, not an invented data field", async () => {
    const page = {
      items: [
        {
          medication_id: "11111111-1111-5111-8111-111111111111",
          name: "متفورمین",
          generic_name: "METFORMIN",
          brand_name: null,
          dosage_form: "TABLET",
          manufacturer: null,
          strength: "500 mg",
        },
      ],
      total: 1,
      limit: 20,
      offset: 0,
    };
    mockGet.mockResolvedValue({ data: page });

    await expect(medicationApi.searchCatalog("متفورمین", 20)).resolves.toEqual(
      page,
    );
  });
});
