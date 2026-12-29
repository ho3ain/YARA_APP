import { WALLET_TOP_UP_CONFIG } from "./config";
import {
  parseWalletTopUpAmount,
  parseWalletTransactionPage,
  validateWalletTopUpAmount,
  walletTopUpResultFromResponse,
} from "./utils";

describe("wallet top-up amount validation", () => {
  it("accepts Persian digits and separators but keeps IRR as the wire unit", () => {
    expect(parseWalletTopUpAmount("۱٬۰۰۰٬۰۰۰")).toBe(1_000_000);
    expect(parseWalletTopUpAmount("12.5")).toBeNull();
  });

  it("enforces inclusive configurable bounds", () => {
    const config = { minMinor: 100_000, maxMinor: 100_000_000, presets: [] };
    expect(validateWalletTopUpAmount("99999", config).error).toBe("below_min");
    expect(validateWalletTopUpAmount("100000", config).error).toBeNull();
    expect(validateWalletTopUpAmount("100000001", config).error).toBe("above_max");
    expect(WALLET_TOP_UP_CONFIG.presets.length).toBeGreaterThan(0);
  });
});

describe("wallet ledger response parsing", () => {
  it("normalizes bigint wire values without changing the amount", () => {
    const page = parseWalletTransactionPage({
      items: [
        {
          entry_id: "entry-1",
          balance_type: "cash",
          direction: "credit",
          amount_minor: "500000",
          reason: "verified_cash_top_up",
          created_at: "2026-01-01T00:00:00Z",
        },
      ],
      total: "1",
    });
    expect(page?.items[0].amount_minor).toBe(500000);
    expect(page?.total).toBe(1);
  });

  it("rejects an entitlements-shaped response instead of inventing a ledger", () => {
    expect(parseWalletTransactionPage({ cash_minor: 500000 })).toBeNull();
  });
});

describe("wallet top-up result states", () => {
  it("only treats the explicit verified response as success", () => {
    expect(walletTopUpResultFromResponse({ status: "verified" })).toBe("success");
    expect(walletTopUpResultFromResponse({ status: "processing" })).toBe("pending");
    expect(walletTopUpResultFromResponse({})).toBe("unknown");
  });
});
