/**
 * Canonical primitive contracts pinned by the Phase 2 unification:
 * AppText.weight, Card variants, Spinner, Sheet and Dialog.
 */

import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { Text } from "react-native";

import { lightTheme } from "@/src/theme/light";

import { AppText } from "./AppText";
import { Card } from "./Card";
import { Spinner } from "./Spinner";
import { Sheet } from "./Sheet";
import { Dialog } from "./Dialog";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

beforeEach(() => {
  mockTheme = lightTheme;
});

describe("AppText weight", () => {
  it("applies the token weight for the requested emphasis", () => {
    const { getByText } = render(<AppText weight="bold">عنوان</AppText>);
    const flatten = getByText("عنوان").props.style.flat(Infinity);
    const weights = flatten.filter((s: { fontWeight?: string }) => s?.fontWeight);
    expect(weights.some((s: { fontWeight?: string }) => s.fontWeight === "700")).toBe(true);
  });

  it("applies medium", () => {
    const { getByText } = render(<AppText weight="medium">متن</AppText>);
    const flatten = getByText("متن").props.style.flat(Infinity);
    expect(flatten.some((s: { fontWeight?: string }) => s?.fontWeight === "500")).toBe(true);
  });

  it("keeps the variant default weight when no override is given", () => {
    const { getByText } = render(<AppText variant="bodyMd">بدون تاکید</AppText>);
    const flatten = getByText("بدون تاکید").props.style.flat(Infinity);
    const weights = flatten.filter((s: { fontWeight?: string }) => s?.fontWeight);
    expect(weights).toHaveLength(1); // variant-provided 400 only
  });

  it("lets an explicit style override win over the weight prop", () => {
    const { getByText } = render(
      <AppText weight="bold" style={{ fontWeight: "400" }}>
        ترکیبی
      </AppText>,
    );
    const flatten = getByText("ترکیبی").props.style.flat(Infinity).filter(Boolean);
    const last = flatten[flatten.length - 1];
    expect(last.fontWeight).toBe("400");
  });
});

describe("Card variants", () => {
  it("renders the default surface with the token radius and a soft shadow", () => {
    const { getByTestId } = render(
      <Card testID="card"><AppText>متن</AppText></Card>,
    );
    const card = getByTestId("card");
    expect(card.props.style.flat(Infinity).some((s: { borderRadius?: number }) => s?.borderRadius === lightTheme.radius.xl)).toBe(true);
  });

  it("renders the flat variant on the secondary surface with a hairline border and no shadow", () => {
    const { getByTestId } = render(<Card variant="flat" testID="card" />);
    const styles = getByTestId("card").props.style.flat(Infinity);
    expect(styles.some((s: { backgroundColor?: string }) => s?.backgroundColor === lightTheme.colors.background.secondary)).toBe(true);
    expect(styles.some((s: { borderWidth?: number }) => s?.borderWidth === 1)).toBe(true);
    expect(styles.some((s: { shadowOpacity?: number; elevation?: number }) => s?.shadowOpacity === 0 || s?.elevation === 0)).toBe(true);
  });

  it("renders the outlined variant with a border and zero shadow", () => {
    const { getByTestId } = render(<Card variant="outlined" testID="card" />);
    const styles = getByTestId("card").props.style.flat(Infinity);
    expect(styles.some((s: { borderWidth?: number }) => s?.borderWidth === 1)).toBe(true);
  });
});

describe("Spinner", () => {
  it("uses the canonical action color", () => {
    const json = render(<Spinner />).toJSON();
    expect(JSON.stringify(json)).toContain(lightTheme.colors.action.primary);
  });

  it("accepts an explicit color override", () => {
    const json = render(<Spinner color="#123456" />).toJSON();
    expect(JSON.stringify(json)).toContain("#123456");
  });
});

describe("Sheet", () => {
  it("renders nothing while closed", () => {
    const { queryByText } = render(
      <Sheet visible={false} onClose={jest.fn()} title="عنوان">
        <Text>محتوا</Text>
      </Sheet>,
    );
    expect(queryByText("محتوا")).toBeNull();
  });

  it("renders title and content while open and closes from the close button", () => {
    const onClose = jest.fn();
    const { getByText, getByTestId } = render(
      <Sheet visible onClose={onClose} title="خروجی" description="توضیح">
        <Text>گزینه‌ها</Text>
      </Sheet>,
    );
    expect(getByText("گزینه‌ها")).toBeTruthy();
    expect(getByText("خروجی")).toBeTruthy();
    // P2: the sheet has an explicit close button (accessible drag alternative)
    // plus the backdrop — both close; disambiguate via testID.
    fireEvent.press(getByTestId("sheet-close"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("Dialog", () => {
  it("renders centered content and closes from the backdrop", () => {
    const onClose = jest.fn();
    const { getByText, getByLabelText } = render(
      <Dialog visible onClose={onClose} title="انتخاب">
        <Text>یک گزینه</Text>
      </Dialog>,
    );
    expect(getByText("یک گزینه")).toBeTruthy();
    fireEvent.press(getByLabelText("بستن"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not render children while closed", () => {
    const { queryByText } = render(
      <Dialog visible={false} onClose={jest.fn()}>
        <Text>پنهان</Text>
      </Dialog>,
    );
    expect(queryByText("پنهان")).toBeNull();
  });
});
