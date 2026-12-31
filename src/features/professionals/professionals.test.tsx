import React from "react";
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
jest.mock("./hooks", () => ({
  useProfessionalDirectory: (filters: unknown) => {
    mockDirectoryHook(filters);
    return mockDirectory;
  },
  usePublicProfessional: () => mockDetail,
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
    "renders real sections and no invented social counts in %s",
    (mode) => {
      mockTheme = mode === "dark" ? darkTheme : lightTheme;
      render(
        <ProfessionalProfileView profile={PROFILE} onBrowseArea={mockPush} />,
      );
      for (const text of [
        "پزشک نمایشی",
        "دربارهٔ من",
        "حوزه‌های فعالیت و مهارت‌ها",
        "سوابق و تحصیلات",
        "حوزه‌های فعالیت",
        "سوابق حرفه‌ای",
        "تحصیلات",
        "مهارت‌ها",
        "نشانی حرفه‌ای",
      ])
        expect(screen.getByText(text)).toBeTruthy();
      expect(screen.queryByText("افتخارات و عضویت‌ها")).toBeNull();
      expect(screen.queryByText("زبان‌ها")).toBeNull();
      expect(
        screen.queryByText(/دنبال‌کننده|امتیاز کاربران|رزرو نوبت پزشک/),
      ).toBeNull();
      for (const text of [
        "خدمات و مشاوره‌های تخصصی",
        "نظرات مراجعین",
        "سؤالات متداول پیش از ویزیت",
        "Heartstone_",
        "دریافت نوبت ویزیت",
      ])
        expect(screen.queryByText(text)).toBeNull();
      fireEvent.press(screen.getByLabelText("متخصصان حوزهٔ قلب"));
      expect(mockPush).toHaveBeenCalledWith("قلب");
    },
  );
  it("offers team consultation for a pharmacist without promising that individual", () => {
    render(
      <ProfessionalProfileView
        profile={{ ...PROFILE, role: "pharmacist" }}
        onBrowseArea={mockPush}
        onConsultTeam={mockPush}
      />,
    );
    fireEvent.press(screen.getByText("مشاوره با تیم داروسازان"));
    expect(mockPush).toHaveBeenCalled();
    expect(
      screen.getByText(/انتخاب این فرد در نسخهٔ فعلی امکان‌پذیر نیست/),
    ).toBeTruthy();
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
  it("does not invent community posts, metrics, or booking actions", () => {
    render(<PublicProfessionalScreen {...profileProps()} />);
    expect(screen.getByText(PROFILE.display_name)).toBeTruthy();
    expect(screen.queryByText("راهنمای جامع مدیریت و کنترل پرفشاری خون در منزل")).toBeNull();
    expect(screen.queryByText("دکتر مریم صادقی")).toBeNull();
    expect(screen.queryByText("دریافت نوبت ویزیت")).toBeNull();
    expect(screen.queryByText("۱۴۲۰")).toBeNull();

    fireEvent.press(screen.getByLabelText("تب انجمن تخصصی"));
    expect(screen.getByText("مطالب این متخصص در دسترس نیست.")).toBeTruthy();
    expect(screen.queryByText("Heartstone_")).toBeNull();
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
