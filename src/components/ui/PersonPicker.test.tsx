/**
 * PersonPicker — the canonical person-selection presentation (Phase 2).
 * Pins the loading / error / empty / selection contract that previously
 * existed only in the progress feature variant.
 */

import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

import { PersonPicker } from "./PersonPicker";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

const persons = [
  { id: "p1", name: "علی رضایی", subtitle: "خودم" },
  { id: "p2", name: "سارا محمدی", subtitle: "زیرپوشش" },
];

describe("PersonPicker", () => {
  it("renders people with the selected check and selects on press", () => {
    const onSelect = jest.fn();
    const { getByText, getByLabelText } = render(
      <PersonPicker
        visible
        onClose={jest.fn()}
        persons={persons}
        selectedId="p1"
        onSelect={onSelect}
      />,
    );

    expect(getByText("علی رضایی")).toBeTruthy();
    expect(getByText("سارا محمدی")).toBeTruthy();

    const selectedRow = getByLabelText("انتخاب علی رضایی");
    expect(selectedRow.props.accessibilityState).toMatchObject({ selected: true });

    fireEvent.press(getByText("سارا محمدی"));
    expect(onSelect).toHaveBeenCalledWith(persons[1]);
  });

  it("shows the loading state", () => {
    render(
      <PersonPicker visible onClose={jest.fn()} persons={[]} isLoading onSelect={jest.fn()} />,
    );
    expect(screen.getByText("در حال دریافت افراد…")).toBeTruthy();
  });

  it("shows the error state with retry", () => {
    const onRetry = jest.fn();
    const { getByText } = render(
      <PersonPicker
        visible
        onClose={jest.fn()}
        persons={[]}
        errorMessage="دریافت ناموفق بود"
        onRetry={onRetry}
        onSelect={jest.fn()}
      />,
    );
    expect(getByText("دریافت ناموفق بود")).toBeTruthy();
    fireEvent.press(getByText("تلاش دوباره"));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("R-03: centered title, no close button, no default subtitle", () => {
    render(
      <PersonPicker visible onClose={jest.fn()} persons={persons} onSelect={jest.fn()} />,
    );
    expect(screen.queryByTestId("sheet-close")).toBeNull();
    expect(
      screen.queryByText("داده‌های سلامت همین فرد در همهٔ تب‌ها نمایش داده می‌شود."),
    ).toBeNull();
    expect(screen.getByText("انتخاب فرد")).toBeTruthy();
  });

  it("shows the empty state", () => {
    const { getByText } = render(
      <PersonPicker visible onClose={jest.fn()} persons={[]} onSelect={jest.fn()} />,
    );
    expect(getByText("فردی در دسترس نیست")).toBeTruthy();
  });
});
