import React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { toPersianDigits } from "@/src/utils/digits";

import {
  SYMPTOM_SEVERITY_VALUES,
  SYMPTOM_SUGGESTION_PAGE_SIZE,
  SymptomEntryScreen,
  normalizeSymptomSeverity,
} from "./SymptomEntryScreen";

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
let mockRouteParams: Record<string, unknown> = {};

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockRouteParams }),
}));

jest.mock("uuid", () => ({
  v4: jest.fn(() => "symptom-attempt-1"),
}));

const mockLogSymptom = jest.fn();
let mockCatalogState: any;
let mockCategoriesState: any;
const mockUseSymptomCatalog = jest.fn();

jest.mock("@/src/features/treatment/hooks/useSymptoms", () => ({
  useLogSymptom: () => ({
    mutateAsync: mockLogSymptom,
    isPending: false,
  }),
  useSymptomCatalog: (params: unknown) => {
    mockUseSymptomCatalog(params);
    return mockCatalogState;
  },
  useSymptomCategories: () => mockCategoriesState,
}));

jest.mock(
  "@/src/features/reminder/components/calendar/CalendarPickerModal",
  () => ({
    CalendarPickerModal: () => null,
  }),
);

jest.mock(
  "@/src/features/reminder/components/time-picker/ReminderTimePickerModal",
  () => ({
    ReminderTimePickerModal: () => null,
  }),
);

const mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

const catalogData = [
  { id: "headache", name: "سردرد", category: { name: "عمومی" } },
  { id: "nausea", name: "تهوع", category: { name: "گوارشی" } },
];

const categoriesData = [
  { id: "c-general", name: "عمومی", symptom_count: 40 },
  { id: "c-digestive", name: "گوارشی", symptom_count: 48 },
];

beforeEach(() => {
  jest.clearAllMocks();
  mockRouteParams = { patientId: "patient-1" };
  mockCatalogState = {
    data: catalogData,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: jest.fn(),
  };
  mockCategoriesState = {
    data: categoriesData,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: jest.fn(),
  };
  mockUseSymptomCatalog.mockClear();
  mockLogSymptom.mockResolvedValue({ queued: false });
});

describe("SymptomEntryScreen — per-symptom severity progress", () => {
  it("exposes exactly the user-facing integer severity range 1–10", () => {
    expect(SYMPTOM_SEVERITY_VALUES).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
    expect(normalizeSymptomSeverity(1)).toBe(1);
    expect(normalizeSymptomSeverity(10)).toBe(10);
    expect(normalizeSymptomSeverity(0)).toBeNull();
    expect(normalizeSymptomSeverity(11)).toBeNull();
    expect(normalizeSymptomSeverity(4.5)).toBeNull();
    expect(normalizeSymptomSeverity(null)).toBeNull();
  });

  it("does not turn reminder metadata into a pre-selected severity for the new entry", async () => {
    mockRouteParams = {
      patientId: "patient-1",
      planId: "plan-1",
      metadata: {
        symptoms: [{ id: "headache", name: "سردرد", severity: 7 }],
      },
    };
    render(<SymptomEntryScreen />);

    expect(
      screen.getByTestId("symptom-severity-progress-headache"),
    ).toBeTruthy();
    expect(screen.getByText("ثبت نشده")).toBeTruthy();
    expect(
      screen.getByLabelText("شدت سردرد: ۷ از ۱۰").props.accessibilityState,
    ).toMatchObject({ checked: false, selected: false });

    fireEvent.press(screen.getByLabelText("حال: خوب"));
    fireEvent.press(screen.getByLabelText("ذخیره ثبت حال و علائم"));

    await waitFor(() => expect(mockLogSymptom).toHaveBeenCalledTimes(1));
    expect(mockLogSymptom.mock.calls[0][0].record.items).toEqual([
      { symptom_id: "headache" },
    ]);
  });

  it("shows a 1–10 progress bar under a selected symptom and submits its severity", async () => {
    render(<SymptomEntryScreen />);

    fireEvent.press(screen.getByLabelText("افزودن علامت سردرد"));

    expect(
      screen.getByTestId("symptom-severity-progress-headache"),
    ).toBeTruthy();
    expect(screen.getByText("ثبت نشده")).toBeTruthy();
    for (const value of SYMPTOM_SEVERITY_VALUES) {
      expect(
        screen.getByLabelText(
          `شدت سردرد: ${toPersianDigits(value)} از ۱۰`,
        ),
      ).toBeTruthy();
    }

    fireEvent.press(screen.getByLabelText("حال: خوب"));
    fireEvent.press(screen.getByLabelText("شدت سردرد: ۷ از ۱۰"));
    expect(screen.getByText("۷ از ۱۰")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("ذخیره ثبت حال و علائم"));

    await waitFor(() => expect(mockLogSymptom).toHaveBeenCalledTimes(1));
    const call = mockLogSymptom.mock.calls[0][0];
    expect(call).toMatchObject({
      occurrenceId: undefined,
      idempotencyKey: "symptom-attempt-1",
      record: {
        patient_id: "patient-1",
        mood_score: 8,
        items: [{ symptom_id: "headache", severity: 7 }],
      },
    });
    expect(call.record).not.toHaveProperty("plan_id");
    expect(Number.isNaN(Date.parse(call.record.logged_at))).toBe(false);
    await waitFor(() => expect(mockNav.goBack).toHaveBeenCalled());
  });

  it("keeps severities independent per symptom and removal removes only that symptom", async () => {
    render(<SymptomEntryScreen />);

    fireEvent.press(screen.getByLabelText("افزودن علامت سردرد"));
    fireEvent.press(screen.getByLabelText("افزودن علامت تهوع"));
    fireEvent.press(screen.getByLabelText("شدت سردرد: ۳ از ۱۰"));
    fireEvent.press(screen.getByLabelText("شدت تهوع: ۹ از ۱۰"));
    fireEvent.press(screen.getByLabelText("حذف علامت سردرد"));
    fireEvent.press(screen.getByLabelText("حال: معمولی"));
    fireEvent.press(screen.getByLabelText("ذخیره ثبت حال و علائم"));

    await waitFor(() => expect(mockLogSymptom).toHaveBeenCalledTimes(1));
    expect(mockLogSymptom.mock.calls[0][0].record.items).toEqual([
      { symptom_id: "nausea", severity: 9 },
    ]);
  });

  it("can clear a chosen severity and then omits severity instead of sending zero", async () => {
    render(<SymptomEntryScreen />);

    fireEvent.press(screen.getByLabelText("افزودن علامت سردرد"));
    fireEvent.press(screen.getByLabelText("شدت سردرد: ۵ از ۱۰"));
    expect(screen.getByText("۵ از ۱۰")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("پاک‌کردن شدت سردرد"));
    expect(screen.getByText("ثبت نشده")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("حال: خیلی خوب"));
    fireEvent.press(screen.getByLabelText("ذخیره ثبت حال و علائم"));

    await waitFor(() => expect(mockLogSymptom).toHaveBeenCalledTimes(1));
    expect(mockLogSymptom.mock.calls[0][0].record.items).toEqual([
      { symptom_id: "headache" },
    ]);
  });

  it("preserves severity, timestamp and idempotency key when a save fails and is retried", async () => {
    mockLogSymptom
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ queued: false });
    render(<SymptomEntryScreen />);

    fireEvent.press(screen.getByLabelText("حال: بد"));
    fireEvent.press(screen.getByLabelText("افزودن علامت سردرد"));
    fireEvent.press(screen.getByLabelText("شدت سردرد: ۸ از ۱۰"));
    fireEvent.press(screen.getByLabelText("ذخیره ثبت حال و علائم"));

    await screen.findByText("اتصال به سرور برقرار نیست — دوباره تلاش کنید");
    expect(screen.getByText("۸ از ۱۰")).toBeTruthy();

    fireEvent.press(screen.getByText("تلاش دوباره"));

    await waitFor(() => expect(mockLogSymptom).toHaveBeenCalledTimes(2));
    const [first, second] = mockLogSymptom.mock.calls.map(
      (call) => call[0],
    );
    expect(second.idempotencyKey).toBe(first.idempotencyKey);
    expect(second.record.logged_at).toBe(first.record.logged_at);
    expect(second.record.items).toEqual([
      { symptom_id: "headache", severity: 8 },
    ]);
  });

  it("warning cancel preserves the form when mood is missing, while confirm saves", async () => {
    render(<SymptomEntryScreen />);

    fireEvent.press(screen.getByLabelText("افزودن علامت سردرد"));
    fireEvent.press(screen.getByLabelText("شدت سردرد: ۴ از ۱۰"));
    fireEvent.press(screen.getByLabelText("ذخیره ثبت حال و علائم"));

    expect(
      screen.getByText(/حال‌وهوایی انتخاب نشده است/),
    ).toBeTruthy();
    fireEvent.press(screen.getByText("بازگشت و تکمیل"));
    expect(mockLogSymptom).not.toHaveBeenCalled();
    expect(screen.getByText("۴ از ۱۰")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("ذخیره ثبت حال و علائم"));
    fireEvent.press(screen.getByLabelText("تأیید ذخیره ثبت ناقص"));

    await waitFor(() => expect(mockLogSymptom).toHaveBeenCalledTimes(1));
    expect(mockLogSymptom.mock.calls[0][0].record).toMatchObject({
      mood_score: null,
      items: [{ symptom_id: "headache", severity: 4 }],
    });
  });

  it("does not truncate a note over 200 Unicode characters and blocks saving visibly", () => {
    render(<SymptomEntryScreen />);
    const note = "😊".repeat(201);

    fireEvent.changeText(screen.getByLabelText("یادداشت"), note);

    expect(screen.getByLabelText("یادداشت").props.value).toBe(note);
    expect(screen.getByText(/متن کوتاه نشده است/)).toBeTruthy();
    fireEvent.press(screen.getByLabelText("ذخیره ثبت حال و علائم"));
    expect(mockLogSymptom).not.toHaveBeenCalled();
  });
});

describe("SymptomEntryScreen — incomplete-entry warnings and single submit", () => {
  it("saves a mood-only entry directly (Q18: mood is an independent record)", async () => {
    render(<SymptomEntryScreen />);

    // Mood only → no warning dialog; the entry saves as-is with empty items.
    fireEvent.press(screen.getByLabelText("حال: خوب"));
    fireEvent.press(screen.getByLabelText("ذخیره ثبت حال و علائم"));

    await waitFor(() => expect(mockLogSymptom).toHaveBeenCalledTimes(1));
    expect(mockLogSymptom.mock.calls[0][0].record).toMatchObject({
      items: [],
    });
    expect(mockLogSymptom.mock.calls[0][0].record.mood_score).not.toBeNull();
    expect(screen.queryByText(/علامتی انتخاب نشده است/)).toBeNull();
  });

  it("warns about both when neither mood nor symptoms were chosen", () => {
    render(<SymptomEntryScreen />);

    fireEvent.press(screen.getByLabelText("ذخیره ثبت حال و علائم"));

    expect(screen.getByText(/حال و علامتی انتخاب نشده است/)).toBeTruthy();
    expect(mockLogSymptom).not.toHaveBeenCalled();
  });

  it("an intentionally empty entry saves once after confirmation", async () => {
    render(<SymptomEntryScreen />);

    fireEvent.press(screen.getByLabelText("ذخیره ثبت حال و علائم"));
    fireEvent.press(screen.getByLabelText("تأیید ذخیره ثبت ناقص"));

    await waitFor(() => expect(mockLogSymptom).toHaveBeenCalledTimes(1));
    expect(mockLogSymptom.mock.calls[0][0].record).toMatchObject({
      mood_score: null,
      items: [],
    });
    expect(mockLogSymptom.mock.calls[0][0].record).not.toHaveProperty("note");
  });

  it("double-tapping save while the first attempt is in flight submits exactly once", async () => {
    let resolveSave: ((value: unknown) => void) | undefined;
    mockLogSymptom.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        }),
    );
    render(<SymptomEntryScreen />);

    fireEvent.press(screen.getByLabelText("حال: معمولی"));
    fireEvent.press(screen.getByLabelText("افزودن علامت سردرد"));
    fireEvent.press(screen.getByLabelText("ذخیره ثبت حال و علائم"));
    fireEvent.press(screen.getByLabelText("ذخیره ثبت حال و علائم"));
    fireEvent.press(screen.getByLabelText("ذخیره ثبت حال و علائم"));

    expect(mockLogSymptom).toHaveBeenCalledTimes(1);
    resolveSave?.({ queued: false });
    await waitFor(() => expect(mockNav.goBack).toHaveBeenCalled());
  });
});

describe("SymptomEntryScreen — catalog categories and paging", () => {
  it("builds the category filter from the catalog API instead of hard-coded names", () => {
    render(<SymptomEntryScreen />);

    expect(screen.getByTestId("symptom-entry-categories")).toBeTruthy();
    expect(screen.getByLabelText("دسته: عمومی، ۴۰ علامت")).toBeTruthy();
    expect(screen.getByLabelText("دسته: گوارشی، ۴۸ علامت")).toBeTruthy();
    expect(screen.getByLabelText("همهٔ دسته‌ها، ۸۸ علامت")).toBeTruthy();

    // The first request is unfiltered and uses the first page size.
    expect(mockUseSymptomCatalog).toHaveBeenCalledWith({
      q: undefined,
      categoryId: null,
      limit: SYMPTOM_SUGGESTION_PAGE_SIZE,
    });
  });

  it("filters by the chosen category while keeping already selected symptoms", () => {
    render(<SymptomEntryScreen />);

    fireEvent.press(screen.getByLabelText("افزودن علامت سردرد"));
    expect(screen.getByTestId("selected-symptom-headache")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("دسته: گوارشی، ۴۸ علامت"));

    expect(mockUseSymptomCatalog).toHaveBeenLastCalledWith({
      q: undefined,
      categoryId: "c-digestive",
      limit: SYMPTOM_SUGGESTION_PAGE_SIZE,
    });
    // The selection survives the filter change and leaves the suggestion list.
    expect(screen.getByTestId("selected-symptom-headache")).toBeTruthy();
    expect(screen.queryByLabelText("افزودن علامت سردرد")).toBeNull();
  });

  it("clears the category filter when the same chip is pressed again", () => {
    render(<SymptomEntryScreen />);

    fireEvent.press(screen.getByLabelText("دسته: گوارشی، ۴۸ علامت"));
    expect(mockUseSymptomCatalog).toHaveBeenLastCalledWith(
      expect.objectContaining({ categoryId: "c-digestive" }),
    );

    fireEvent.press(screen.getByLabelText("دسته: گوارشی، ۴۸ علامت"));
    expect(mockUseSymptomCatalog).toHaveBeenLastCalledWith(
      expect.objectContaining({ categoryId: null }),
    );
  });

  it("pages through a large catalog instead of rendering every row at once", () => {
    mockCatalogState = {
      ...mockCatalogState,
      data: Array.from({ length: SYMPTOM_SUGGESTION_PAGE_SIZE }, (_, index) => ({
        id: `symptom-${index}`,
        name: `علامت ${index}`,
        category: { name: "عمومی" },
      })),
    };
    render(<SymptomEntryScreen />);

    expect(screen.getByTestId("symptom-entry-show-more")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("نمایش علائم بیشتر"));

    expect(mockUseSymptomCatalog).toHaveBeenLastCalledWith({
      q: undefined,
      categoryId: null,
      limit: SYMPTOM_SUGGESTION_PAGE_SIZE * 2,
    });
  });

  it("hides the paging control when the catalog fits the first page", () => {
    render(<SymptomEntryScreen />);

    expect(screen.queryByTestId("symptom-entry-show-more")).toBeNull();
    expect(screen.getByText("برای یافتن سریع‌تر، نام علامت را جست‌وجو کنید.")).toBeTruthy();
  });

  it("offers a retry when the categories cannot be loaded", () => {
    const refetch = jest.fn();
    mockCategoriesState = {
      data: undefined,
      isLoading: false,
      isFetching: false,
      isError: true,
      refetch,
    };
    render(<SymptomEntryScreen />);

    expect(screen.getByText("دریافت دسته‌های علائم ممکن نشد.")).toBeTruthy();
    fireEvent.press(
      screen.getByLabelText("تلاش مجدد برای دریافت دسته‌های علائم"),
    );
    expect(refetch).toHaveBeenCalledTimes(1);
    // Symptoms stay usable even when only the category filter failed.
    expect(screen.getByLabelText("افزودن علامت سردرد")).toBeTruthy();
  });

  it("explains an empty category instead of showing a generic message", () => {
    mockCatalogState = { ...mockCatalogState, data: [] };
    render(<SymptomEntryScreen />);

    fireEvent.press(screen.getByLabelText("دسته: گوارشی، ۴۸ علامت"));

    expect(screen.getByText("در این دسته علامتی ثبت نشده است.")).toBeTruthy();
  });
});
