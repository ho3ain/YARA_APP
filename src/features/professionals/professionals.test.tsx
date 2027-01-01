import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";
import { Routes } from "@/src/navigation/routes";
import { apiClient } from "@/src/lib/api/client";
import {
  parseProfessional,
  professionalMediaUri,
  getProfessional,
  getProfessionals,
} from "./api";
import { ProfessionalProfileView } from "./components/ProfessionalProfileView";
import { ProfessionalDirectoryScreen } from "./screens/ProfessionalDirectoryScreen";
import { PublicProfessionalScreen } from "./screens/PublicProfessionalScreen";
import type { PublicProfessional } from "./types";

jest.mock("@/src/lib/api/client", () => ({
  apiClient: {
    get: jest.fn(),
    defaults: { baseURL: "https://api.example.invalid/v1" },
  },
}));
let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
const mockPush = jest.fn();
const mockRefetch = jest.fn();
const mockFetchNextPage = jest.fn();
let mockDirectory: Record<string, unknown>;
let mockDetail: Record<string, unknown>;
const mockDirectoryHook = jest.fn();
const mockNavigate = jest.fn();
jest.mock("./hooks", () => ({
  useProfessionalDirectory: (filters: unknown) => {
    mockDirectoryHook(filters);
    return mockDirectory;
  },
  usePublicProfessional: () => mockDetail,
  // B-03 booking data hooks stay available for the booking flow; the
  // restored profile page itself does not consume them.
  useProviderServices: () => ({ data: [], isPending: false, isError: false, error: null }),
  useProviderAvailability: () => ({ data: [], isPending: false, isError: false, error: null }),
}));
jest.mock("@/src/navigation/navigationRef", () => ({
  navigationRef: { navigate: (...args: unknown[]) => mockNavigate(...args) },
}));
const PROFILE: PublicProfessional = {
  id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e00",
  role: "doctor",
  display_name: "پزشک نمایشی",
  license_number: "QA-123",
  identity_verified: true,
  headline: "معرفی حرفه‌ای",
  about: "معرفی نوشته‌شده توسط صاحب حساب",
  city: "شهر آزمایشی",
  practice_address: "نشانی حرفه‌ای عمومی",
  specialties: ["قلب"],
  skills: ["آموزش سلامت"],
  languages: ["فارسی"],
  experience: [
    {
      title: "سابقهٔ نمونه",
      organization: "مؤسسهٔ نمایشی",
      period: "۱۴۰۰–۱۴۰۳",
      description: "شرح نمونه",
    },
  ],
  education: [
    {
      title: "تحصیلات نمونه",
      organization: "دانشگاه نمایشی",
      period: "۱۳۹۹",
      description: "",
    },
  ],
  awards: [],
  avatar_url: null,
  banner_url: null,
  claims_source: "self_declared",
  consultation: {
    direct_booking_enabled: false,
    provider_selection_enabled: false,
  },
};

const directoryProps = () =>
  ({
    route: { params: { role: "doctor" } },
    navigation: { push: mockPush, goBack: jest.fn() },
  }) as unknown as React.ComponentProps<typeof ProfessionalDirectoryScreen>;
const profileProps = () =>
  ({
    route: { params: { profileId: PROFILE.id } },
    navigation: { push: mockPush, goBack: jest.fn() },
  }) as unknown as React.ComponentProps<typeof PublicProfessionalScreen>;
beforeEach(() => {
  jest.clearAllMocks();
  mockTheme = lightTheme;
  mockDirectory = {
    data: { pages: [{ items: [PROFILE], total: 1 }] },
    isPending: false,
    isError: false,
    isRefetching: false,
    hasNextPage: false,
    fetchNextPage: mockFetchNextPage,
    refetch: mockRefetch,
  };
  mockDetail = {
    data: PROFILE,
    isPending: false,
    isError: false,
    isRefetching: false,
    error: null,
    refetch: mockRefetch,
    isStale: false,
    isFetching: false,
  };
});

describe("professional public contract", () => {
  it("accepts only valid, verified professional presentations", () => {
    expect(parseProfessional(PROFILE)).toEqual(PROFILE);
    for (const change of [
      { role: "patient" },
      { identity_verified: false },
      { skills: null },
      { avatar_url: "https://tracker.invalid/photo" },
      { experience: [{ title: "bad" }] },
    ])
      expect(() => parseProfessional({ ...PROFILE, ...change })).toThrow();
  });
  it("uses the configured API base path for public media and rejects external URLs", () => {
    expect(
      professionalMediaUri(`/professionals/${PROFILE.id}/media/avatar?v=2`),
    ).toBe(
      `https://api.example.invalid/v1/professionals/${PROFILE.id}/media/avatar?v=2`,
    );
    expect(professionalMediaUri("https://external.invalid/x")).toBeUndefined();
    expect(professionalMediaUri(null)).toBeUndefined();
  });
  it("calls the real directory contract with bounded pagination and an abort signal", async () => {
    jest.mocked(apiClient.get).mockResolvedValueOnce({
      data: { items: [PROFILE], total: 1, page: 1, limit: 20 },
    });
    const signal = new AbortController().signal;
    expect(
      (await getProfessionals({ role: "doctor", specialty: "قلب" }, 1, signal))
        .items[0].id,
    ).toBe(PROFILE.id);
    expect(apiClient.get).toHaveBeenCalledWith("/professionals", {
      params: { role: "doctor", specialty: "قلب", page: 1, limit: 20 },
      signal,
    });
  });
  it("rejects an invalid public id before making a request", async () => {
    await expect(getProfessional("owner-user-id")).rejects.toThrow();
    expect(apiClient.get).not.toHaveBeenCalled();
  });
});
describe("professional profile surface", () => {
  it.each(["light", "dark"])(
    "renders the restored (pre-bb7cdee) profile sections in %s",
    (mode) => {
      mockTheme = mode === "dark" ? darkTheme : lightTheme;
      render(
        <ProfessionalProfileView profile={PROFILE} onBrowseArea={mockPush} />,
      );
      // The whole page is back to its pre-bb7cdee state: identity, about,
      // the plus-divided services grid, resume/education, specialities &
      // skills, address, reviews and FAQ sections all render again.
      for (const text of [
        "پزشک نمایشی",
        "دربارهٔ من",
        "خدمات و مشاوره‌های تخصصی",
        "مشاوره متنی آنلاین",
        "سوابق و تحصیلات",
        "حوزه‌های فعالیت و مهارت‌ها",
        "حوزه‌های تخصصی فعالیت",
        "مهارت‌ها و رویه‌های درمانی",
        "نشانی حرفه‌ای",
        "نظرات مراجعین",
        "سؤالات متداول پیش از ویزیت",
      ])
        expect(screen.getByText(text)).toBeTruthy();
    },
  );
  it("pharmacist profile offers technical-manager consultation", () => {
    render(
      <ProfessionalProfileView
        profile={{ ...PROFILE, role: "pharmacist" }}
        onBrowseArea={mockPush}
        onConsultTeam={mockPush}
      />,
    );
    fireEvent.press(screen.getByText("ارتباط و مشاوره با مسئول فنی"));
    expect(mockPush).toHaveBeenCalledTimes(1);
  });
  it("shows the selected individual's profile, not an arbitrary first doctor", () => {
    render(<ProfessionalDirectoryScreen {...directoryProps()} />);
    fireEvent.press(screen.getByTestId(`professional-row-${PROFILE.id}`));
    expect(mockPush).toHaveBeenCalledWith(Routes.Professionals.Profile, {
      profileId: PROFILE.id,
    });
  });
  it("applies search, exact activity-area and city filters only on explicit submit", () => {
    render(<ProfessionalDirectoryScreen {...directoryProps()} />);
    fireEvent.changeText(screen.getByLabelText("نام یا عنوان حرفه‌ای"), "مهر");
    fireEvent.changeText(screen.getByLabelText("حوزهٔ فعالیت"), "قلب");
    fireEvent.changeText(screen.getByLabelText("شهر"), "تهران");
    fireEvent.press(screen.getByText("نمایش نتایج"));
    expect(mockDirectoryHook).toHaveBeenLastCalledWith({
      role: "doctor",
      q: "مهر",
      specialty: "قلب",
      city: "تهران",
    });
  });
  it("renders loading, retry and empty states without synthetic professionals", () => {
    mockDirectory = { ...mockDirectory, data: undefined, isPending: true };
    const view = render(<ProfessionalDirectoryScreen {...directoryProps()} />);
    expect(screen.getByText("دریافت فهرست متخصصان…")).toBeTruthy();
    mockDirectory = { ...mockDirectory, isPending: false, isError: true };
    view.rerender(<ProfessionalDirectoryScreen {...directoryProps()} />);
    fireEvent.press(screen.getByText("تلاش مجدد"));
    expect(mockRefetch).toHaveBeenCalled();
    mockDirectory = {
      ...mockDirectory,
      isError: false,
      data: { pages: [{ items: [], total: 0 }] },
    };
    view.rerender(<ProfessionalDirectoryScreen {...directoryProps()} />);
    expect(screen.getByText("هنوز متخصصی در این فهرست نیست")).toBeTruthy();
    expect(screen.queryByText(PROFILE.display_name)).toBeNull();
  });
  it("loads another bounded page only when requested", () => {
    mockDirectory.hasNextPage = true;
    render(<ProfessionalDirectoryScreen {...directoryProps()} />);
    fireEvent.press(screen.getByText("نمایش بیشتر"));
    expect(mockFetchNextPage).toHaveBeenCalled();
  });
  it("restored page: black floating pill bar carries booking + online consultation", () => {
    render(<PublicProfessionalScreen {...profileProps()} />);
    expect(screen.getByText(PROFILE.display_name)).toBeTruthy();

    // The floating capsule is the pre-bb7cdee dark bar (#0F172A) with both
    // CTA items and the divider between them. Walk up from the item to the
    // capsule container and read its flattened background.
    const bookItem = screen.getByLabelText("دریافت نوبت ویزیت");
    let pillBackground: unknown;
    let node: unknown = bookItem;
    for (let depth = 0; depth < 6 && node; depth += 1) {
      const style = (node as { props?: { style?: unknown } }).props?.style;
      if (style && typeof style !== "function") {
        const flat = StyleSheet.flatten(style as never) as unknown as Record<
          string,
          unknown
        >;
        if (typeof flat.backgroundColor === "string") {
          pillBackground = flat.backgroundColor;
          break;
        }
      }
      node = (node as { parent?: unknown }).parent;
    }
    expect(pillBackground).toBe("#0F172A");
    expect(screen.getByText("مشاوره آنلاین")).toBeTruthy();

    fireEvent.press(bookItem);
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Root.Consultation, {
      screen: Routes.Consultation.Booking,
      params: expect.objectContaining({
        provider_user_id: PROFILE.id,
        doctor_name: PROFILE.display_name,
        doctor_specialty: "قلب",
        doctor_avatar_url: null,
      }),
    });

    fireEvent.press(screen.getByLabelText("مشاوره آنلاین"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Root.Consultation, {
      screen: Routes.Consultation.NewCase,
    });
  });
  it("restored page: community tab shows the specialist community posts again", () => {
    render(<PublicProfessionalScreen {...profileProps()} />);
    fireEvent.press(screen.getByLabelText("تب انجمن تخصصی"));
    expect(
      screen.getByText("راهنمای جامع مدیریت و کنترل پرفشاری خون در منزل"),
    ).toBeTruthy();
  });
  it("hides revoked cached detail after a 404 instead of leaking stale content", () => {
    mockDetail = { ...mockDetail, isError: true, error: { status: 404 } };
    render(<PublicProfessionalScreen {...profileProps()} />);
    expect(
      screen.getByText("این پروفایل در حال حاضر قابل نمایش نیست."),
    ).toBeTruthy();
    expect(screen.queryByText(PROFILE.display_name)).toBeNull();
  });
});
