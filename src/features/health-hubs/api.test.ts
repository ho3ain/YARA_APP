import { apiClient } from "@/src/lib/api/client";
import { getProfessionals } from "@/src/features/professionals/api";
import {
  directoryOptions,
  discoverDoctors,
  listPharmacies,
  medicationInteractions,
  medicationReference,
  parseMedication,
  searchMedicationReferences,
} from "./api";
jest.mock("@/src/lib/api/client", () => ({ apiClient: { get: jest.fn() } }));
jest.mock("@/src/features/professionals/api", () => ({
  getProfessionals: jest.fn(),
}));
const ID = "e05871f8-37db-4b50-a7e4-559ca799fd42";
const med = {
  medication_id: ID,
  name: "داروی نمایشی آزمون",
  brand_name: "برند آزمون",
  warnings: ["هشدار ثبت‌شدهٔ آزمون"],
  price: 100,
  stock: 9,
  owner_id: "PRIVATE",
};
const get = jest.mocked(apiClient.get);
beforeEach(() => jest.clearAllMocks());
describe("Existing read-only hub API adapters", () => {
  it("allowlists catalog reference fields without inventing commerce", () => {
    const parsed = parseMedication(med);
    expect(parsed).not.toHaveProperty("price");
    expect(parsed).not.toHaveProperty("stock");
    expect(parsed).not.toHaveProperty("owner_id");
    expect(parsed.warnings).toEqual(med.warnings);
  });
  it.each([
    {},
    null,
    { ...med, medication_id: "../private" },
    { ...med, name: "" },
  ])("rejects malformed medication projections", (value) =>
    expect(() => parseMedication(value)).toThrow(),
  );
  it("uses existing q/brand/offset contracts and cancellation", async () => {
    get.mockResolvedValueOnce({
      data: { items: [med], total: 21, offset: 20, limit: 20 },
    });
    const signal = new AbortController().signal;
    const result = await searchMedicationReferences(
      { q: "نام", brand: "برند" },
      20,
      signal,
    );
    expect(get).toHaveBeenCalledWith("/medication/catalog", {
      params: { q: "نام", brand: "برند", limit: 20, offset: 20 },
      signal,
    });
    expect(result.total).toBe(21);
  });
  it.each([
    { items: [], total: "2", offset: 0, limit: 20 },
    { items: [], total: 2, offset: 20, limit: 20 },
    { data: [], total: 0 },
  ])("fails closed on incompatible catalog envelopes", async (data) => {
    get.mockResolvedValueOnce({ data });
    await expect(searchMedicationReferences({}, 0)).rejects.toThrow();
  });
  it("reads a real medication detail by UUID", async () => {
    get.mockResolvedValueOnce({ data: med });
    await expect(medicationReference(ID)).resolves.toHaveProperty(
      "name",
      med.name,
    );
    expect(get).toHaveBeenCalledWith(`/medication/catalog/${ID}`, {
      signal: undefined,
    });
  });
  it("rejects invalid or mismatched detail identities", async () => {
    await expect(medicationReference("../../admin")).rejects.toThrow();
    expect(get).not.toHaveBeenCalled();
    get.mockResolvedValueOnce({
      data: { ...med, medication_id: "ef3210c9-27d7-4028-8b34-83682eea54e9" },
    });
    await expect(medicationReference(ID)).rejects.toThrow();
  });
  it("keeps an empty interaction result empty, not a safety claim", async () => {
    get.mockResolvedValueOnce({ data: [] });
    await expect(medicationInteractions(ID)).resolves.toEqual([]);
    expect(get).toHaveBeenCalledWith(`/medication/my/interactions/${ID}`, {
      signal: undefined,
    });
  });
  it("projects only existing interaction fields", async () => {
    get.mockResolvedValueOnce({
      data: [
        {
          id: ID,
          severity: "HIGH",
          description: "شرح آزمون",
          medication_a: { name: "الف" },
          medication_b: { name: "ب" },
          patient_id: "PRIVATE",
        },
      ],
    });
    const result = await medicationInteractions(ID);
    expect(result[0].medication_a_name).toBe("الف");
    expect(result[0]).not.toHaveProperty("patient_id");
  });
  it("fails closed on an invented interaction envelope", async () => {
    get.mockResolvedValueOnce({ data: { safe: true, interactions: [] } });
    await expect(medicationInteractions(ID)).rejects.toThrow();
  });
  it("projects pharmacy public directory fields and drops internal identities", async () => {
    get.mockResolvedValueOnce({
      data: {
        data: [
          {
            pharmacy_id: ID,
            name: "داروخانه آزمون",
            address: "شهر آزمون",
            latitude: "35.5",
            longitude: "51.2",
            owner_id: "PRIVATE",
            email: "private@example.invalid",
            verified_note: "PRIVATE",
          },
        ],
        total: 1,
        page: 1,
        limit: 20,
      },
    });
    const result = await listPharmacies("نام", 1);
    expect(result.items[0]).toEqual({
      id: ID,
      name: "داروخانه آزمون",
      address: "شهر آزمون",
      latitude: 35.5,
      longitude: 51.2,
    });
    expect(get).toHaveBeenCalledWith("/pharmacy", {
      params: { search: "نام", is_active: true, page: 1, limit: 20 },
      signal: undefined,
    });
  });
  it("does not turn absent/invalid coordinates into a real map location", async () => {
    get.mockResolvedValueOnce({
      data: {
        data: [{ pharmacy_id: ID, name: "نام", latitude: "", longitude: 200 }],
        total: 1,
        page: 1,
        limit: 20,
      },
    });
    expect((await listPharmacies("", 1)).items[0]).toMatchObject({
      latitude: null,
      longitude: null,
    });
  });
  it("uses name/headline plus exact-specialty lookup, without duplicate doctors or fake totals", async () => {
    const row = { id: ID };
    jest.mocked(getProfessionals).mockResolvedValue({
      items: [row],
      total: 21,
      page: 1,
      limit: 20,
    } as never);
    const signal = new AbortController().signal;
    const page = await discoverDoctors({ q: "قلب", city: "شهر" }, 1, signal);
    expect(getProfessionals).toHaveBeenCalledWith(
      { role: "doctor", city: "شهر", specialty: "قلب" },
      1,
      signal,
    );
    expect(page.items).toHaveLength(1);
    expect(page.hasMore).toBe(true);
    expect(page).not.toHaveProperty("total");
  });
  it("preserves an explicit specialty when searching by name/city", async () => {
    jest
      .mocked(getProfessionals)
      .mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 });
    await discoverDoctors({ q: "نام", specialty: "قلب", city: "شهر" }, 1);
    expect(getProfessionals).toHaveBeenCalledTimes(1);
    expect(getProfessionals).toHaveBeenCalledWith(
      { role: "doctor", q: "نام", specialty: "قلب", city: "شهر" },
      1,
      undefined,
    );
  });
});

describe("controlled DB filter options", () => {
  it("reads a bounded projection and drops unknown fields", async () => {
    get.mockResolvedValueOnce({
      data: {
        items: [
          {
            key: "test",
            label: "شهر آزمون",
            value: "شهر آزمون",
            owner: "private",
          },
        ],
        total: 1,
        page: 1,
        limit: 100,
        hasMore: false,
      },
    });
    expect(await directoryOptions("city", 1)).toEqual({
      items: [{ key: "test", label: "شهر آزمون", value: "شهر آزمون" }],
      total: 1,
      page: 1,
      limit: 100,
      hasMore: false,
    });
    expect(get).toHaveBeenCalledWith("/professionals/filter-options", {
      params: { kind: "city", page: 1, limit: 100 },
      signal: undefined,
    });
  });
  it.each([
    { items: [], total: 0, page: 1, limit: 100, hasMore: true },
    {
      items: [{ key: "x", label: "", value: "x" }],
      total: 1,
      page: 1,
      limit: 100,
      hasMore: false,
    },
    {
      items: [
        { key: "x", label: "x", value: "x" },
        { key: "x", label: "x", value: "x" },
      ],
      total: 2,
      page: 1,
      limit: 100,
      hasMore: false,
    },
  ])("fails closed for malformed options", async (data) => {
    get.mockResolvedValueOnce({ data });
    await expect(directoryOptions("city", 1)).rejects.toThrow();
  });
});
