/**
 * Component-level evidence for the consultation module.
 *
 * These tests pin the truthful states: separated balances, no invented legal
 * text, no invented plan price, explicit payment choice, and no dead
 * controls for blocked capabilities.
 */

import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import type { Entitlements } from "../types";
import { EntitlementsSummary } from "./EntitlementsSummary";
import { EmergencyNoticeBanner } from "./EmergencyNoticeBanner";
import { PaymentMethodSelector } from "./PaymentMethodSelector";
import { CaseStatusChip } from "./CaseStatusChip";
import { CaseCard } from "./CaseCard";
import { OpenDecisionsNotice } from "./OpenDecisionsNotice";
import { ConsultationGatewayCard } from "./ConsultationGatewayCard";
import { buildPaymentMethodOptions } from "../utils/guards";
import { CONSULTATION_COPY } from "../copy";

const mockTheme = lightTheme;

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

const mockNavigate = jest.fn();
jest.mock("@/src/navigation/navigationRef", () => ({
  navigationRef: { navigate: (...args: unknown[]) => mockNavigate(...args), goBack: jest.fn() },
}));

const mockEntitlementsQuery = jest.fn();
jest.mock("../hooks", () => ({
  useConsultationEntitlements: (enabled?: boolean) => mockEntitlementsQuery(enabled),
}));

const data: Entitlements = {
  cash_minor: 500000,
  compensatory_minor: 0,
  free_trial: 2,
  pro_quota: 8,
  currency: "IRR",
  trial_wiped_by_pro: true,
  emergency: {
    warning_required: true,
    notice_text_fa: null,
    legal_approval_pending: true,
    automatic_detection: false,
    immediate_response_promise: false,
  },
  allowed_file_mime_types: ["image/jpeg", "image/png", "application/pdf"],
  open_decisions: ["psp_provider", "pro_plan_prices"],
};

beforeEach(() => {
  jest.clearAllMocks();
  mockEntitlementsQuery.mockReturnValue({
    data: undefined,
    isError: false,
    isLoading: false,
    refetch: jest.fn(),
  });
});

describe("EntitlementsSummary", () => {
  it("renders FOUR separated balances and never shows trial/quota as money", () => {
    render(
      <EntitlementsSummary
        entitlements={data}
        isLoading={false}
        isError={false}
        message=""
      />,
    );
    expect(screen.getByTestId("entitlement-cash")).toBeTruthy();
    expect(screen.getByTestId("entitlement-compensatory")).toBeTruthy();
    expect(screen.getByTestId("entitlement-trial")).toBeTruthy();
    expect(screen.getByTestId("entitlement-pro")).toBeTruthy();
    expect(within(screen.getByTestId("entitlement-trial")).getByText("۲")).toBeTruthy();
    expect(within(screen.getByTestId("entitlement-pro")).getByText("۸")).toBeTruthy();
    expect(within(screen.getByTestId("entitlement-trial")).queryByText(/تومان/)).toBeNull();
    expect(screen.getByTestId("trial-wiped-note")).toBeTruthy();
  });

  it("shows a real error instead of a fabricated zero balance", () => {
    render(
      <EntitlementsSummary
        entitlements={undefined}
        isLoading={false}
        isError
        message="دریافت ناموفق بود"
      />,
    );
    expect(screen.getByText("دریافت ناموفق بود")).toBeTruthy();
    expect(screen.queryByTestId("entitlements-summary")).toBeNull();
  });
});

describe("EmergencyNoticeBanner", () => {
  it("never invents legal text when approval is pending", () => {
    render(
      <EmergencyNoticeBanner
        notice={{
          warning_required: true,
          notice_text_fa: null,
          legal_approval_pending: true,
          automatic_emergency_detection: false,
          smart_triage: false,
          emergency_connection: false,
          immediate_response_promise: false,
          future_capability_requires_medical_legal_operational_approval: true,
        }}
      />,
    );
    expect(screen.getByTestId("emergency-notice-pending")).toBeTruthy();
    expect(screen.queryByTestId("emergency-notice-server-text")).toBeNull();
    expect(screen.getByText(CONSULTATION_COPY.noticeNoAutoDetection)).toBeTruthy();
  });

  it("renders ONLY a server-owned approved text", () => {
    render(
      <EmergencyNoticeBanner
        notice={{
          warning_required: true,
          notice_text_fa: "متن تأیید شده سرور",
          legal_approval_pending: false,
          automatic_emergency_detection: false,
          smart_triage: false,
          emergency_connection: false,
          immediate_response_promise: false,
          future_capability_requires_medical_legal_operational_approval: true,
        }}
      />,
    );
    expect(screen.getByText("متن تأیید شده سرور")).toBeTruthy();
  });
});

describe("PaymentMethodSelector", () => {
  it("an unavailable method cannot be selected and shows its real reason", () => {
    const noFunds = { ...data, pro_quota: 0, cash_minor: 0, compensatory_minor: 0 };
    const options = buildPaymentMethodOptions(noFunds, 500000);
    const onSelect = jest.fn();
    render(
      <PaymentMethodSelector options={options} selected={null} onSelect={onSelect} />,
    );
    expect(screen.getByTestId("payment-method-free_trial")).toBeTruthy();
    expect(screen.getByTestId("payment-method-reason-pro_quota")).toBeTruthy();
    fireEvent.press(screen.getByTestId("payment-method-pro_quota"));
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId("payment-method-free_trial"));
    expect(onSelect).toHaveBeenCalledWith("free_trial");
  });

  it("the explicit-choice rule is visible when no method is available", () => {
    const options = buildPaymentMethodOptions(undefined, 500000);
    render(<PaymentMethodSelector options={options} selected={null} onSelect={jest.fn()} />);
    expect(screen.getByTestId("payment-method-reason-cash")).toBeTruthy();
  });
});

describe("CaseStatusChip / CaseCard", () => {
  it("labels the backend status without inventing one", () => {
    render(<CaseStatusChip status="completed" />);
    expect(screen.getByText("پایان یافته")).toBeTruthy();
  });

  it("a case card only renders server-reported fields", () => {
    const onPress = jest.fn();
    render(
      <CaseCard
        row={{
          case_id: "c-1",
          case_number: "SC-100",
          status: "draft",
          priority: "standard",
          created_at: "2026-11-07T10:00:00Z",
        }}
        onPress={onPress}
      />,
    );
    expect(screen.getByText("SC-100")).toBeTruthy();
    expect(screen.getByText("پیش نویس")).toBeTruthy();
    fireEvent.press(screen.getByTestId("case-card-c-1"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("OpenDecisionsNotice / gateway", () => {
  it("lists the server's open keys with descriptions, never decisions", () => {
    render(<OpenDecisionsNotice entitlements={data} />);
    expect(screen.getByTestId("open-decisions-notice")).toBeTruthy();
    expect(screen.getByText(/درگاه پرداخت/)).toBeTruthy();
  });

  it("the Support gateway is disabled for a non-patient and offline", () => {
    const { rerender } = render(
      <ConsultationGatewayCard isPatient={false} isOnline onOpen={jest.fn()} />,
    );
    expect(screen.getByText(CONSULTATION_COPY.gatewayPatientOnly)).toBeTruthy();
    expect(screen.getByTestId("consultation-gateway-cta").props.accessibilityState.disabled).toBe(true);

    rerender(<ConsultationGatewayCard isPatient isOnline={false} onOpen={jest.fn()} />);
    expect(screen.getByText(CONSULTATION_COPY.gatewayOffline)).toBeTruthy();
  });

  it("the gateway shows REAL entitlements and opens the consultation stack", () => {
    mockEntitlementsQuery.mockReturnValue({
      data,
      isError: false,
      isLoading: false,
      refetch: jest.fn(),
    });
    const onOpen = jest.fn();
    render(<ConsultationGatewayCard isPatient isOnline onOpen={onOpen} />);
    expect(screen.getByText(/مشاورهٔ رایگان: ۲/)).toBeTruthy();
    fireEvent.press(screen.getByTestId("consultation-gateway-cta"));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
