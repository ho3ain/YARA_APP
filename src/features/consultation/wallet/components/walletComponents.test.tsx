import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";

import { CONSULTATION_COPY } from "../../copy";
import { WALLET_TOP_UP_CONFIG } from "../config";
import type { WalletLedgerEntry } from "../types";
import { WalletLedger } from "./WalletLedger";
import { WalletTopUpCard } from "./WalletTopUpCard";

const mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

const mockMutate = jest.fn();
let mockTopUpState: any;
jest.mock("../../hooks", () => ({
  useTopUpMutation: () => mockTopUpState,
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockTopUpState = {
    data: undefined,
    error: null,
    isPending: false,
    isError: false,
    isSuccess: false,
    mutate: mockMutate,
    reset: jest.fn(),
  };
});

describe("WalletTopUpCard", () => {
  it("keeps top-up unavailable without a submit control while PSP is undecided", () => {
    render(<WalletTopUpCard available={false} config={WALLET_TOP_UP_CONFIG} />);
    expect(screen.getByText(CONSULTATION_COPY.walletTopUpUnavailable)).toBeTruthy();
    expect(screen.queryByTestId("wallet-topup-submit")).toBeNull();
  });

  it("supports a preset and a custom bounded amount with a real mutation payload", () => {
    render(<WalletTopUpCard available config={WALLET_TOP_UP_CONFIG} />);
    const submit = screen.getByTestId("wallet-topup-submit");
    expect(submit.props.accessibilityState.disabled).toBe(true);

    fireEvent.press(screen.getByTestId("wallet-topup-preset-1000000"));
    fireEvent.changeText(screen.getByTestId("wallet-topup-reference"), "payment-ref-123");
    expect(submit.props.accessibilityState.disabled).toBe(false);
    fireEvent.press(submit);
    expect(mockMutate).toHaveBeenCalledWith({
      amountMinor: 1_000_000,
      paymentReference: "payment-ref-123",
    });

    fireEvent.changeText(screen.getByTestId("wallet-topup-amount"), "1500000");
    fireEvent.press(submit);
    expect(mockMutate).toHaveBeenLastCalledWith({
      amountMinor: 1_500_000,
      paymentReference: "payment-ref-123",
    });

    fireEvent.changeText(screen.getByTestId("wallet-topup-amount"), "99999");
    expect(screen.getByText(CONSULTATION_COPY.walletTopUpBelowMin)).toBeTruthy();
    expect(submit.props.accessibilityState.disabled).toBe(true);
  });
});

const entry: WalletLedgerEntry = {
  entry_id: "entry-1",
  wallet_id: "wallet-1",
  user_id: "user-1",
  balance_type: "cash",
  direction: "credit",
  amount_minor: 500000,
  reason: "verified_cash_top_up",
  reference_type: "gateway_payment",
  reference_id: null,
  idempotency_key: "key-1",
  policy_snapshot: {},
  created_at: "2026-01-01T00:00:00Z",
};

describe("WalletLedger", () => {
  it("opens read-only details and never fabricates a row for a malformed response", () => {
    const { rerender } = render(
      <WalletLedger
        page={{ items: [entry], total: 1 }}
        isLoading={false}
        isError={false}
        errorMessage=""
        onRetry={jest.fn()}
      />,
    );
    fireEvent.press(screen.getByTestId("wallet-transaction-entry-1"));
    expect(screen.getByTestId("wallet-transaction-detail")).toBeTruthy();
    fireEvent.press(screen.getByTestId("wallet-transaction-close"));
    expect(screen.queryByTestId("wallet-transaction-detail")).toBeNull();

    rerender(
      <WalletLedger
        page={null}
        isLoading={false}
        isError={false}
        errorMessage=""
        onRetry={jest.fn()}
      />,
    );
    expect(screen.getByText(CONSULTATION_COPY.walletNoLedger)).toBeTruthy();
  });

  it("keeps compensatory credit visually separate from cash", () => {
    render(
      <WalletLedger
        page={{
          items: [{ ...entry, entry_id: "gift-1", balance_type: "compensatory" }],
          total: 1,
        }}
        isLoading={false}
        isError={false}
        errorMessage=""
        onRetry={jest.fn()}
      />,
    );
    expect(screen.getByText(CONSULTATION_COPY.walletGiftSeparate)).toBeTruthy();
  });
});
