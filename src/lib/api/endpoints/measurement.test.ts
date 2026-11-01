import { measurementApi } from "./measurement";
const mockPost = jest.fn();
jest.mock("../client", () => ({ apiClient: { post: (...args: unknown[]) => mockPost(...args) } }));
beforeEach(() => { mockPost.mockReset(); mockPost.mockResolvedValue({ data: { id: "created" } }); });
it("sends a selected caregiver patient in the request body, not only the query", async () => {
  const payload = { measurement_definition_id: "definition", frequency_type: "every_x_days", every_x_days: 7, times_of_day: ["08:00:00"], selected_unit_code: "kg" };
  await measurementApi.createPlan("patient-id", payload, "key");
  expect(mockPost).toHaveBeenCalledWith("/measurement/plans", { ...payload, patient_id: "patient-id" }, { headers: { "Idempotency-Key": "key" } });
});
it("lets the backend resolve self when no patient id is supplied", async () => {
  await measurementApi.createPlan(undefined, { measurement_definition_id: "definition", frequency_type: "daily", selected_unit_code: "kg" });
  expect(mockPost.mock.calls[0][1].patient_id).toBeUndefined();
});
