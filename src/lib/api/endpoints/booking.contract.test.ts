import { bookingApi } from "./booking";
import { apiClient } from "../client";

jest.mock("../client", () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

describe("Phase 4 bookingApi contract", () => {
  beforeEach(() => jest.clearAllMocks());

  it("creates a hold with Idempotency-Key header", async () => {
    (apiClient.post as jest.Mock).mockResolvedValue({
      data: { booking_id: "bk-1", status: "HELD" },
    });

    const payload = {
      provider_user_id: "prov-1",
      slot_id: "slot-1",
      service_type_key: "text_consultation",
      idempotency_key: "idem-12345678",
    };
    const out = await bookingApi.createHold(payload);
    expect(apiClient.post).toHaveBeenCalledWith("/booking/holds", payload, {
      headers: { "Idempotency-Key": "idem-12345678" },
    });
    expect(out.status).toBe("HELD");
  });

  it("lists my bookings", async () => {
    (apiClient.get as jest.Mock).mockResolvedValue({ data: [] });
    await bookingApi.listMine();
    expect(apiClient.get).toHaveBeenCalledWith("/booking/mine");
  });

  it("cancels a booking with reason", async () => {
    (apiClient.post as jest.Mock).mockResolvedValue({
      data: { booking_id: "bk-1", status: "CANCELLED" },
    });
    const out = await bookingApi.cancel("bk-1", "تغییر برنامه");
    expect(apiClient.post).toHaveBeenCalledWith("/booking/bk-1/cancel", {
      reason: "تغییر برنامه",
    });
    expect(out.status).toBe("CANCELLED");
  });

  it("initiates payment with Idempotency-Key header", async () => {
    (apiClient.post as jest.Mock).mockResolvedValue({
      data: { intent_id: "pi-1", status: "PENDING" },
    });
    await bookingApi.initiatePayment("bk-1", "pay-idem-12345678");
    expect(apiClient.post).toHaveBeenCalledWith(
      "/booking/bk-1/payment/initiate",
      {},
      { headers: { "Idempotency-Key": "pay-idem-12345678" } },
    );
  });

  it("lists availability for a provider", async () => {
    (apiClient.get as jest.Mock).mockResolvedValue({ data: [] });
    await bookingApi.listAvailability("prov-1", {
      service_type_key: "text_consultation",
    });
    expect(apiClient.get).toHaveBeenCalledWith(
      "/booking/providers/prov-1/availability",
      { params: { service_type_key: "text_consultation" } },
    );
  });
});
