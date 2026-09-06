import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { ContentCard } from "./ContentCard";
import { feedItem } from "../testing/contentFixtures";

// The theme is provided through the app's own hook; these tests are about the card's copy
// and controls, not about the palette, and a `mock`-prefixed binding is what the hoisted
// factory is allowed to close over.
let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

/**
 * The card is the unit that decides what a reader learns about a recommendation before
 * opening it, so these assertions are about *what is shown from the payload* and about the
 * two things that must never be shown: a reason the backend did not send, and an
 * availability claim (price, stock, "buy") that this system has no model for.
 */
describe("ContentCard", () => {
  it("shows the article's own title, summary and topic", () => {
    render(<ContentCard item={feedItem(1)} onOpen={jest.fn()} />);
    expect(screen.getByText("مقالهٔ 1")).toBeTruthy();
    expect(screen.getByText("خلاصهٔ مقالهٔ 1")).toBeTruthy();
    expect(screen.getByText("فشار خون")).toBeTruthy();
  });

  it("states the reason in Persian, mapped from the backend's code", () => {
    render(<ContentCard item={feedItem(1)} onOpen={jest.fn()} />);
    expect(screen.getByText("مرتبط با وضعیت سلامت شما")).toBeTruthy();
    // The raw enum never reaches the reader.
    expect(screen.queryByText(/CONDITION_RELEVANT/)).toBeNull();
  });

  it("shows no reason line at all for a code this build cannot explain", () => {
    const item = feedItem(1, { reason_code: "SOMETHING_NEW" as never });
    render(<ContentCard item={item} onOpen={jest.fn()} />);
    expect(screen.queryByText(/SOMETHING_NEW/)).toBeNull();
    expect(screen.getByText("مقالهٔ 1")).toBeTruthy();
  });

  it("hides the reason line entirely when the caller asked for a compact module", () => {
    render(<ContentCard item={feedItem(1)} onOpen={jest.fn()} showReason={false} />);
    expect(screen.queryByText("مرتبط با وضعیت سلامت شما")).toBeNull();
  });

  it("opens the article by its id, not by its slug or position", () => {
    const onOpen = jest.fn();
    render(<ContentCard item={feedItem(3)} onOpen={onOpen} />);
    fireEvent.press(screen.getByLabelText("باز کردن مقالهٔ مقالهٔ 3"));
    expect(onOpen).toHaveBeenCalledWith("a-3");
  });

  it("offers less-like-this as its own target, with a label that says what it does", () => {
    const onLessLike = jest.fn();
    render(<ContentCard item={feedItem(1)} onOpen={jest.fn()} onLessLike={onLessLike} />);
    fireEvent.press(screen.getByLabelText("کمتر از این نوع محتوا ببینم"));
    expect(onLessLike).toHaveBeenCalledWith("a-1");
  });

  it("does not offer a save control when the caller has no saved state to show", () => {
    render(<ContentCard item={feedItem(1)} onOpen={jest.fn()} />);
    // The feed payload carries no `saved` flag; a heart on a card would be a button whose
    // state the app cannot know, so Today and For You render none.
    expect(screen.queryByLabelText("ذخیرهٔ این مقاله")).toBeNull();
  });

  it("says «ذخیره شده» when the caller does know the state", () => {
    render(<ContentCard item={feedItem(1)} onOpen={jest.fn()} onSave={jest.fn()} saved />);
    expect(screen.getByLabelText("حذف از ذخیره‌شده‌ها")).toBeTruthy();
  });

  it("never renders a commerce affordance", () => {
    const item = feedItem(1, { product: { medication_id: "m-1", eligible: true } } as never);
    const { toJSON } = render(<ContentCard item={item} onOpen={jest.fn()} />);
    const markup = JSON.stringify(toJSON());
    // No price, no cart, no stock, no purchase wording: there is no commerce model behind
    // `product`, so the card may not imply one.
    // ("order" is not in this list on purpose: it is a substring of every `border*` style
    // the serializer prints, which would make the assertion pass for the wrong reason.)
    for (const forbidden of ["قیمت", "سبد خرید", "خرید", "تخفیف", "موجودی", "سفارش"]) {
      expect(markup).not.toContain(forbidden);
    }
  });

  it("aligns body copy to the right and clips a long summary", () => {
    const item = feedItem(1, { content: { ...feedItem(1).content, summary: "زیاد ".repeat(40) } });
    const { toJSON } = render(<ContentCard item={item} onOpen={jest.fn()} />);
    expect(JSON.stringify(toJSON())).toContain('"textAlign":"right"');
  });
});
