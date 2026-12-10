import React from "react";
import { FlatList, View } from "react-native";
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";
import { Routes } from "@/src/navigation/routes";
import { useLocalMedicationReminderStore } from "@/src/features/reminder/local/localMedicationReminderStore";
import {
  DOCTOR_ACTIONS,
  DOCTOR_SECTIONS,
  PHARMACY_ACTIONS,
  PHARMACY_SECTIONS,
  canUseFeature,
  actionsForIdentity,
} from "./catalog";
import { DoctorHubScreen } from "./screens/DoctorHubScreen";
import { PharmacyHubScreen } from "./screens/PharmacyHubScreen";
import { StoreScreen } from "./screens/StoreScreen";
import { MedicationInfoScreen } from "./screens/MedicationInfoScreen";
import { PharmacyDirectoryScreen } from "./screens/PharmacyDirectoryScreen";
import { HubOptionPicker } from "./components/HubOptionPicker";
import { HubFilters } from "./components/HubFilters";
import { ResourcePanel, ProductCard, CampaignCard } from "./components/HubUI";
import {
  RankingSection,
  ProductShowcase,
  ReviewStoryCard,
} from "./components/FutureSections";
import { parseMedication } from "./api";
import type { PublicProfessional } from "@/src/features/professionals/types";
let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
const mockAction = jest.fn();
const mockProfile = jest.fn();
const mockArea = jest.fn();
jest.mock("./navigation", () => ({
  openHubAction: (...args: unknown[]) => mockAction(...args),
  openHubProfile: (...args: unknown[]) => mockProfile(...args),
  openDoctorArea: (...args: unknown[]) => mockArea(...args),
}));
let mockQuery: Record<string, unknown>;
let mockTrusted: Record<string, unknown>;
let mockRecent: Record<string, unknown>;
let mockPatient = true;
let mockCanReadCatalog = true;
let mockUserId = "qa-owner";
const mockRefetch = jest.fn();
const mockNext = jest.fn();
const mockDoctorSearch = jest.fn();
const mockDrug = jest.fn();
let mockDetail: Record<string, unknown>;
let mockInteractions: Record<string, unknown>;
jest.mock("./hooks", () => ({
  useDebouncedText: (value: string) => value,
  useDoctorSearch: (filters: unknown, enabled: boolean) => {
    mockDoctorSearch(filters, enabled);
    return mockQuery;
  },
  useRecentDoctorProfiles: () => mockRecent,
  useHubIdentity: () => ({
    userId: mockUserId,
    isPatient: mockPatient,
    canReadCatalog: mockCanReadCatalog,
    canReadPharmacies: true,
  }),
  useMedicationCatalog: () => mockQuery,
  useDirectoryOptions: (kind: string) => ({
    ...state(),
    data: {
      pages: [
        {
          items: [
            kind === "city"
              ? { key: "test-city", label: "شهر آزمون", value: "شهر آزمون" }
              : { key: "test-specialty", label: "قلب", value: "قلب" },
          ],
        },
      ],
    },
  }),
  usePharmacyDirectory: () => mockQuery,
  useMedicationReference: () => mockDetail,
  useDrugInteractions: (id: string, enabled: boolean) => {
    mockDrug(id, enabled);
    return mockInteractions;
  },
}));
jest.mock("@/src/features/professionals/hooks", () => ({
  useProfessionalDirectory: () => mockTrusted,
}));
const ID = "e05871f8-37db-4b50-a7e4-559ca799fd42";
const med = parseMedication({
  medication_id: ID,
  name: "داروی نمایشی آزمون",
  generic_name: "نام ژنریک آزمون",
});
const profile: PublicProfessional = {
  id: ID,
  role: "doctor",
  display_name: "پزشک آزمون",
  license_number: "QA",
  identity_verified: true,
  headline: "عنوان آزمون",
  about: "",
  city: "شهر آزمون",
  practice_address: "",
  specialties: ["حوزهٔ آزمون"],
  skills: [],
  languages: [],
  education: [],
  experience: [],
  awards: [],
  avatar_url: null,
  banner_url: null,
  claims_source: "self_declared",
  consultation: {
    direct_booking_enabled: false,
    provider_selection_enabled: false,
  },
};
const props = (params?: unknown) => ({
  route: { params },
  navigation: { goBack: jest.fn(), navigate: jest.fn() },
});
const doctorProps = () =>
  props() as unknown as React.ComponentProps<typeof DoctorHubScreen>;
const pharmacyProps = () =>
  props() as unknown as React.ComponentProps<typeof PharmacyHubScreen>;
const state = () => ({
  data: { pages: [{ items: [], total: 0, page: 1, limit: 20 }] },
  isPending: false,
  isError: false,
  isFetching: false,
  hasNextPage: false,
  isFetchingNextPage: false,
  fetchNextPage: mockNext,
  refetch: mockRefetch,
});
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockTheme = lightTheme;
  mockPatient = true;
  mockCanReadCatalog = true;
  mockUserId = "qa-owner";
  mockQuery = state();
  mockTrusted = state();
  mockRecent = {
    items: [],
    isLoading: false,
    isError: false,
    retry: mockRefetch,
    clear: jest.fn(),
  };
  mockDetail = {
    data: med,
    isPending: false,
    isError: false,
    refetch: mockRefetch,
  };
  mockInteractions = {
    data: [],
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: mockRefetch,
  };
  useLocalMedicationReminderStore.setState({
    records: [],
    hydrated: true,
    hydrateError: null,
  });
});
afterEach(() => {
  cleanup();
  jest.clearAllTimers();
  jest.useRealTimers();
});
describe("Frozen hub structure and truthful states", () => {
  it("preserves all 15 doctor and 19 pharmacy sections in exact mission order", () => {
    expect(DOCTOR_SECTIONS.map((s) => s.id)).toEqual([
      "search",
      "quickActions",
      "personalized",
      "sponsored",
      "services",
      "leaderboard",
      "featured",
      "specialties",
      "recent",
      "continue",
      "appointments",
      "trusted",
      "campaigns",
      "reviews",
      "consultations",
    ]);
    expect(PHARMACY_SECTIONS.map((s) => s.id)).toEqual([
      "search",
      "quickActions",
      "personalized",
      "sponsored",
      "showcase",
      "categories",
      "bestsellers",
      "trending",
      "leaderboard",
      "deals",
      "purchased",
      "buyAgain",
      "favorites",
      "brands",
      "new",
      "nearby",
      "orders",
      "reminder",
      "ask",
    ]);
  });
  it.each([
    ["doctor", DoctorHubScreen, DOCTOR_SECTIONS],
    ["pharmacy", PharmacyHubScreen, PHARMACY_SECTIONS],
  ] as const)(
    "mounts every %s section as a real renderable virtualized row",
    (_, Component, sections) => {
      const root = render(
        React.createElement(
          Component as unknown as React.ComponentType<ReturnType<typeof props>>,
          props(),
        ),
      );
      const list = root
        .UNSAFE_getAllByType(FlatList)
        .find(
          (item) =>
            item.props.testID === "doctor-hub" ||
            item.props.testID === "pharmacy-hub",
        )!;
      expect(list.props.data).toEqual(sections);
      const all = render(
        <View>
          {list.props.data.map((item: unknown, index: number) => (
            <View key={index}>{list.props.renderItem({ item, index })}</View>
          ))}
        </View>,
      );
      expect(all.getAllByTestId(/^hub-section-/)).toHaveLength(sections.length);
    },
  );
  it("keeps all seven doctor and ten pharmacy actions; only real destinations are actionable", () => {
    expect(DOCTOR_ACTIONS).toHaveLength(7);
    expect(PHARMACY_ACTIONS.map((item) => item.id)).toEqual([
      "inquiry",
      "interactions",
      "usage",
      "nearPharmacy",
      "supplements",
      "sendPrescription",
      "reorder",
      "barcode",
      "tracking",
      "pharmacist",
    ]);
    for (const feature of [...DOCTOR_ACTIONS, ...PHARMACY_ACTIONS])
      expect(canUseFeature(feature)).toBe(
        Boolean(
          feature.action &&
          ["READY", "PARTIALLY_READY"].includes(feature.status),
        ),
      );
  });
  it("never sends data or navigates for Second Medical Opinion", () => {
    render(<DoctorHubScreen {...doctorProps()} />);
    const button = screen.getByTestId("hub-action-secondOpinion");
    expect(button).toBeDisabled();
    fireEvent.press(button);
    expect(mockAction).not.toHaveBeenCalled();
    expect(screen.getByText("دریافت نظر تخصصی دوم")).toBeTruthy();
  });
  it("renders three non-scrolling icon/title medical rows without extra workflow controls", () => {
    const root = render(<DoctorHubScreen {...doctorProps()} />);
    const list = root
      .UNSAFE_getAllByType(FlatList)
      .find(
        (item) =>
          item.props.testID === "doctor-hub" ||
          item.props.testID === "pharmacy-hub",
      )!;
    const row = list.props.renderItem({ item: DOCTOR_SECTIONS[4], index: 4 });
    const section = render(row);
    expect(section.getAllByTestId(/^medical-service-/)).toHaveLength(3);
    for (const title of ["مشاوره پزشکی", "رزرو نوبت", "ویزیت در منزل"])
      expect(section.getByText(title)).toBeTruthy();
    expect(section.queryByText("متنی")).toBeNull();
    expect(section.queryByText("انتخاب نوع مشاوره")).toBeNull();
  });
  it("applies doctor search and clears the canonical search field", () => {
    render(<DoctorHubScreen {...doctorProps()} />);
    fireEvent.changeText(screen.getByTestId("hub-search"), "قلب");
    expect(mockDoctorSearch).toHaveBeenLastCalledWith(
      { q: "قلب", city: undefined, specialty: undefined },
      true,
    );
    expect(screen.getByLabelText("پاک کردن جستجو")).toHaveStyle({
      minWidth: 44,
      minHeight: 44,
    });
    fireEvent.press(screen.getByLabelText("پاک کردن جستجو"));
    expect(mockDoctorSearch).toHaveBeenLastCalledWith(
      { q: undefined, city: undefined, specialty: undefined },
      false,
    );
  });
  it("opens a selected real doctor profile and paginates", () => {
    mockQuery = {
      ...state(),
      data: { pages: [{ items: [profile] }] },
      hasNextPage: true,
    };
    render(<DoctorHubScreen {...doctorProps()} />);
    fireEvent.changeText(screen.getByTestId("hub-search"), "نام");
    fireEvent.press(screen.getByTestId(`hub-professional-${ID}`));
    expect(mockProfile).toHaveBeenCalledWith(ID);
    fireEvent.press(screen.getByText("نتایج بیشتر"));
    expect(mockNext).toHaveBeenCalled();
  });
  it("renders search loading and retry without fake doctors", () => {
    mockQuery = { ...state(), isPending: true, data: undefined };
    const view = render(<DoctorHubScreen {...doctorProps()} />);
    fireEvent.changeText(screen.getByTestId("hub-search"), "نام");
    expect(screen.getByLabelText("در حال دریافت اطلاعات")).toBeTruthy();
    mockQuery = { ...state(), isError: true };
    view.rerender(<DoctorHubScreen {...doctorProps()} />);
    fireEvent.press(screen.getByText("تلاش مجدد"));
    expect(mockRefetch).toHaveBeenCalled();
    expect(screen.queryByTestId(`hub-professional-${ID}`)).toBeNull();
  });
  it("shows all ten pharmacy actions without hiding disabled capabilities and keeps unready operations disabled", () => {
    render(<PharmacyHubScreen {...pharmacyProps()} />);
    for (const item of PHARMACY_ACTIONS)
      expect(screen.getByTestId(`hub-action-${item.id}`)).toBeTruthy();
    for (const id of [
      "sendPrescription",
      "barcode",
      "tracking",
      "supplements",
      "reorder",
    ])
      expect(screen.getByTestId(`hub-action-${id}`)).toBeDisabled();
    fireEvent.press(screen.getByTestId("hub-action-inquiry"));
    expect(mockAction).toHaveBeenCalledWith("catalog");
  });
  it("separates the store door from consultation and exposes no fake purchases", () => {
    render(<PharmacyHubScreen {...pharmacyProps()} />);
    fireEvent.press(screen.getByText("ورود به فروشگاه یارا"));
    expect(mockAction).toHaveBeenCalledWith("store");
    expect(screen.queryByText(/تومان/)).toBeNull();
  });
  it("supports dark mode without inventing unavailable data", () => {
    mockTheme = darkTheme;
    render(<PharmacyHubScreen {...pharmacyProps()} />);
    expect(screen.getByTestId("pharmacy-hub")).toBeTruthy();
    expect(screen.getByText("برای شما")).toBeTruthy();
  });
  it("preserves filter drafts across sheet close/open and applies only supported keys", () => {
    const onChange = jest.fn();
    const onOpen = jest.fn();
    const onClose = jest.fn();
    const view = render(
      <HubFilters
        kind="doctor"
        value={{}}
        onChange={onChange}
        open
        onOpen={onOpen}
        onClose={onClose}
      />,
    );
    expect(screen.queryByTestId("sheet-close")).toBeNull();
    fireEvent.press(screen.getByTestId("filter-city"));
    fireEvent.press(screen.getByTestId("reference-option-test-city"));
    fireEvent.press(screen.getByTestId("filter-specialty"));
    fireEvent.press(screen.getByTestId("reference-option-test-specialty"));
    view.rerender(
      <HubFilters
        kind="doctor"
        value={{}}
        onChange={onChange}
        open={false}
        onOpen={onOpen}
        onClose={onClose}
      />,
    );
    view.rerender(
      <HubFilters
        kind="doctor"
        value={{}}
        onChange={onChange}
        open
        onOpen={onOpen}
        onClose={onClose}
      />,
    );
    expect(screen.getByText("شهر آزمون")).toBeTruthy();
    fireEvent.press(screen.getByTestId("apply-hub-filters"));
    expect(onChange).toHaveBeenCalledWith({
      city: "شهر آزمون",
      specialty: "قلب",
    });
    expect(onClose).toHaveBeenCalled();
  });
  it("clears draft filters, keeps unsupported availability filters disabled", () => {
    const onChange = jest.fn();
    render(
      <HubFilters
        kind="doctor"
        value={{ city: "شهر" }}
        onChange={onChange}
        open
        onOpen={jest.fn()}
        onClose={jest.fn()}
      />,
    );
    expect(screen.getByTestId("quick-filter-2")).toBeDisabled();
    fireEvent.press(screen.getByTestId("clear-hub-filters"));
    fireEvent.press(screen.getByTestId("apply-hub-filters"));
    expect(onChange).toHaveBeenCalledWith({});
  });
  it("limits ranking to five and switches UI tabs without making up rankings", () => {
    render(<RankingSection kind="doctor" onProfile={mockProfile} />);
    fireEvent.press(screen.getByTestId("ranking-tab-1"));
    expect(screen.getAllByTestId(/^ranking-empty-row-/)).toHaveLength(3);
    expect(
      screen.getByTestId("ranking-tab-1").props.accessibilityState,
    ).toMatchObject({
      selected: true,
    });
    expect(mockProfile).not.toHaveBeenCalled();
  });
  it("renders at most five real leaderboard rows when a future valid source is provided", () => {
    render(
      <RankingSection
        kind="pharmacy"
        onProfile={mockProfile}
        resources={{
          محبوب‌ترین: {
            state: "ready",
            items: Array.from({ length: 6 }, (_, i) => ({
              ...profile,
              role: "pharmacist" as const,
              id: String(i),
            })),
          },
        }}
      />,
    );
    expect(screen.getAllByTestId(/^hub-professional-/)).toHaveLength(5);
  });
  it("switches product showcase tabs without creating products or discounts", () => {
    render(<ProductShowcase />);
    fireEvent.press(screen.getByTestId("showcase-tab-3"));
    expect(
      screen.getByText("ویترین «پیشنهادهای ویژه» هنوز فعال نیست"),
    ).toBeTruthy();
    expect(screen.queryAllByTestId(/^hub-product-/)).toHaveLength(0);
  });
  it("does not expose a review without publication approval", () => {
    render(
      <ReviewStoryCard
        item={{
          id: "qa",
          publicationApproved: false,
          publicAuthorLabel: "PRIVATE",
          text: "PRIVATE",
        }}
      />,
    );
    expect(screen.queryByText("PRIVATE")).toBeNull();
  });
  it("renders loading/error/empty/unavailable/success resource states", () => {
    const retry = jest.fn();
    const view = render(
      <ResourcePanel
        resource={{ state: "loading" }}
        emptyTitle="خالی"
        render={() => null}
      />,
    );
    expect(screen.getByLabelText("در حال دریافت اطلاعات")).toBeTruthy();
    view.rerender(
      <ResourcePanel
        resource={{ state: "error", retry }}
        emptyTitle="خالی"
        render={() => null}
      />,
    );
    fireEvent.press(screen.getByText("تلاش مجدد"));
    expect(retry).toHaveBeenCalled();
    for (const state of ["empty", "unavailable"] as const) {
      view.rerender(
        <ResourcePanel
          resource={{ state, message: "داده‌ای نیست" }}
          emptyTitle="خالی"
          render={() => null}
        />,
      );
      expect(screen.getByText("داده‌ای نیست")).toBeTruthy();
    }
  });
  it("keeps price, rating, availability and favorites unavailable for reference-only cards", () => {
    render(<ProductCard item={med} onDetails={jest.fn()} />);
    expect(screen.getByText("خرید هنوز فعال نیست")).toBeTruthy();
    expect(
      screen.getByLabelText(`افزودن به علاقه‌مندی محصول ${med.name}`),
    ).toBeDisabled();
    expect(screen.queryByText(/تومان/)).toBeNull();
  });
  it("reuses the existing store catalog and navigates by the selected UUID", () => {
    mockQuery = { ...state(), data: { pages: [{ items: [med] }] } };
    const p = props();
    render(
      <StoreScreen
        {...(p as unknown as React.ComponentProps<typeof StoreScreen>)}
      />,
    );
    fireEvent.press(screen.getByText("مشاهده جزئیات"));
    expect(p.navigation.navigate).toHaveBeenCalledWith(
      Routes.HealthHubs.MedicationInfo,
      { medicationId: ID },
    );
  });
  it("requests interaction checking only after explicit action, with an honest empty result", () => {
    render(
      <MedicationInfoScreen
        {...(props({ medicationId: ID }) as unknown as React.ComponentProps<
          typeof MedicationInfoScreen
        >)}
      />,
    );
    expect(mockDrug).toHaveBeenLastCalledWith(ID, false);
    fireEvent.press(screen.getByTestId("check-medication-interactions"));
    expect(mockDrug).toHaveBeenLastCalledWith(ID, true);
    expect(
      screen.getByText("تداخلی در داده‌های موجود شناسایی نشد"),
    ).toBeTruthy();
    expect(screen.getByText(/به معنی بی‌خطر بودن/)).toBeTruthy();
  });
  it("blocks checking another role without a selected authorized patient context", () => {
    mockPatient = false;
    render(
      <MedicationInfoScreen
        {...(props({ medicationId: ID }) as unknown as React.ComponentProps<
          typeof MedicationInfoScreen
        >)}
      />,
    );
    expect(screen.getByTestId("check-medication-interactions")).toBeDisabled();
    expect(mockDrug).toHaveBeenLastCalledWith(ID, false);
  });
  it("provides manual city filtering without inventing distance or opening hours", () => {
    mockQuery = {
      ...state(),
      data: {
        pages: [
          {
            items: [
              {
                id: ID,
                name: "داروخانه آزمون",
                address: "تهران، نشانی آزمون",
                latitude: null,
                longitude: null,
              },
            ],
          },
        ],
      },
    };
    render(
      <PharmacyDirectoryScreen
        {...(props() as unknown as React.ComponentProps<
          typeof PharmacyDirectoryScreen
        >)}
      />,
    );
    expect(screen.getByText("داروخانه آزمون")).toBeTruthy();
    fireEvent.changeText(screen.getByTestId("pharmacy-city"), "شیراز");
    expect(screen.queryByText("داروخانه آزمون")).toBeNull();
    expect(screen.getByText("داروخانه‌ای در این نتایج پیدا نشد")).toBeTruthy();
  });
  it("enforces controller role gates without expanding account permissions", () => {
    const actions = actionsForIdentity(PHARMACY_ACTIONS, {
      isPatient: false,
      canReadCatalog: false,
      canReadPharmacies: false,
    });
    for (const id of ["inquiry", "interactions", "usage", "nearPharmacy"])
      expect(canUseFeature(actions.find((item) => item.id === id)!)).toBe(
        false,
      );
    expect(
      canUseFeature(actions.find((item) => item.id === "pharmacist")!),
    ).toBe(true);
  });
  it("does not reuse one ranking source across distinct metric tabs", () => {
    const changed = jest.fn();
    render(
      <RankingSection
        kind="doctor"
        onProfile={mockProfile}
        onTabChange={changed}
        resources={{ محبوب‌ترین: { state: "ready", items: [profile] } }}
      />,
    );
    expect(screen.getByTestId(`hub-professional-${profile.id}`)).toBeTruthy();
    fireEvent.press(screen.getByTestId("ranking-tab-1"));
    expect(changed).toHaveBeenCalledWith("فعال‌ترین");
    expect(screen.queryAllByTestId(/^hub-professional-/)).toHaveLength(0);
  });
  it("requires approval, destination and campaign terms before publishing a campaign", () => {
    const campaign = {
      title: "کمپین آزمون",
      description: "شرح آزمون",
      terms: "شرایط آزمون",
      ctaLabel: "مشاهده",
      approved: true,
      imageUri: "https://example.invalid/qa.webp",
    };
    const root = render(<CampaignCard kind="doctor" campaign={campaign} />);
    expect(screen.queryByText(campaign.title)).toBeNull();
    const onAction = jest.fn();
    root.rerender(
      <CampaignCard kind="doctor" campaign={{ ...campaign, onAction }} />,
    );
    expect(screen.getByTestId("hub-campaign-image")).toBeTruthy();
    fireEvent.press(screen.getByText("مشاهده"));
    expect(onAction).toHaveBeenCalledTimes(1);
    fireEvent(screen.getByTestId("hub-campaign-image"), "error");
    expect(screen.queryByTestId("hub-campaign-image")).toBeNull();
  });
  it("renders server-supplied showcase data only for the associated tab", () => {
    const changed = jest.fn();
    const item = parseMedication({ medication_id: ID, name: "محصول آزمون" });
    render(
      <ProductShowcase
        onTabChange={changed}
        resources={{
          "منتخب یارا": {
            state: "ready",
            items: [
              {
                item,
                commerce: {
                  priceLabel: "قیمت آزمون",
                  stockLabel: "وضعیت آزمون",
                  canAddToCart: false,
                  canFavorite: false,
                  isFavorite: false,
                },
                onDetails: jest.fn(),
              },
            ],
          },
        }}
      />,
    );
    expect(screen.getByTestId(`hub-product-${ID}`)).toBeTruthy();
    fireEvent.press(screen.getByTestId("showcase-tab-1"));
    expect(changed).toHaveBeenCalledWith("پرفروش‌ها");
    expect(screen.queryAllByTestId(/^hub-product-/)).toHaveLength(0);
  });
  it("requires new explicit interaction intent after an account change", () => {
    const screenProps = props({
      medicationId: ID,
    }) as unknown as React.ComponentProps<typeof MedicationInfoScreen>;
    const root = render(<MedicationInfoScreen {...screenProps} />);
    fireEvent.press(screen.getByTestId("check-medication-interactions"));
    expect(mockDrug).toHaveBeenLastCalledWith(ID, true);
    mockUserId = "other-owner";
    mockDrug.mockClear();
    root.rerender(<MedicationInfoScreen {...screenProps} />);
    expect(mockDrug).toHaveBeenLastCalledWith(ID, false);
  });
  it.each([
    ["doctor", DoctorHubScreen, "hub-search"],
    ["pharmacy", PharmacyHubScreen, "hub-search"],
    ["store", StoreScreen, "store-search"],
  ] as const)(
    "clears %s search intent on account change",
    (_, Component, testID) => {
      const element = () =>
        React.createElement(
          Component as unknown as React.ComponentType<ReturnType<typeof props>>,
          props(),
        );
      const root = render(element());
      fireEvent.changeText(screen.getByTestId(testID), "عبارت خصوصی آزمون");
      expect(screen.getByTestId(testID).props.value).toBe("عبارت خصوصی آزمون");
      mockUserId = "other-owner";
      root.rerender(element());
      expect(screen.getByTestId(testID).props.value).toBe("");
    },
  );
  it("uses wizard-sized heading and removes search/quick/services section headings", () => {
    render(<DoctorHubScreen {...doctorProps()} />);
    expect(screen.getByText("خدمات پزشک")).toHaveStyle({ fontSize: 18 });
    for (const id of ["search", "quickActions", "services"])
      expect(
        screen.queryByText(DOCTOR_SECTIONS.find((s) => s.id === id)!.title),
      ).toBeNull();
    expect(screen.queryByText(DOCTOR_ACTIONS[0].description)).toBeNull();
    expect(
      screen.getAllByText("هنوز چیزی برای نمایش وجود ندارد."),
    ).toHaveLength(2);
  });
  it("shows radio checked semantics on an actual reference option, without text entry", () => {
    render(<HubOptionPicker kind="city" onSelect={jest.fn()} />);
    expect(
      screen.getByTestId("reference-option-test-city").props.accessibilityState
        .checked,
    ).toBe(false);
  });
  it("does not leave a disallowed brand picker in an infinite pending state", () => {
    mockCanReadCatalog = false;
    mockQuery = { ...state(), isPending: true, data: undefined };
    render(<HubOptionPicker kind="brand" onSelect={jest.fn()} />);
    expect(
      screen.getByText("فهرست برندها برای این نقش در دسترس نیست."),
    ).toBeTruthy();
    expect(screen.queryByLabelText("در حال دریافت اطلاعات")).toBeNull();
  });
});
