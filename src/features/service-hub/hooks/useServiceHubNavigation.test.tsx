import { renderHook, act } from "@testing-library/react-native";
import { useServiceHubNavigation } from "./useServiceHubNavigation";
import { navigationRef } from "@/src/navigation/navigationRef";
import { hubFeature } from "../utils/serviceHubPresentation";
import type { ServiceHubData } from "./useServiceHubData";

jest.mock("@/src/navigation/navigationRef", () => ({
  navigationRef: { navigate: jest.fn() },
}));

const data: ServiceHubData = {
  isPatient: true,
  isLoading: false,
  isError: false,
  isRefreshing: false,
  isCasesLoading: false,
  isCasesError: false,
  refetchAll: jest.fn(),
  entitlements: null,
  subscription: null,
  cases: [],
  pendingCases: 0,
  completedCases: 0,
  cancelledCases: 0,
  firstOpenCaseId: null,
  unreadCount: 0,
  ticketCount: 0,
  savedCount: 0,
  refill: { total: 0, eligible: 0, firstLocalId: null },
};

beforeEach(() => jest.clearAllMocks());

it.each([
  ["header_profile", "Tabs.Profile", { screen: "Account.Home" }],
  [
    "quick_wallet",
    "Root.Consultation",
    { screen: "Consultation.Wallet", params: undefined },
  ],
  ["quick_help_center", "Support.Center", undefined],
  [
    "pro_manage",
    "Root.Consultation",
    { screen: "Consultation.Plans", params: undefined },
  ],
  ["pro_benefits", "Pro.Landing", undefined],
])(
  "resolves %s to the mounted route through the real navigation boundary",
  (id, route, params) => {
    const { result } = renderHook(() => useServiceHubNavigation(data));
    act(() => result.current.open(hubFeature(id as string)));
    expect(navigationRef.navigate).toHaveBeenCalledWith(route, params);
  },
);
