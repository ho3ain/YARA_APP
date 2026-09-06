import React from "react";
import { render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import type { ContentResolvedSlot } from "@/src/lib/api/endpoints/content";
import { ContentSlotCard } from "./ContentSlotCard";
import { ContentSlotRenderer } from "./ContentSlotRenderer";
import { feedSlot } from "../testing/contentFixtures";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

/**
 * Slot rendering, where the two rules that matter most are: the backend's eligibility
 * decision is *read*, not recomputed; and a slot the app cannot execute never becomes a
 * button.
 */
describe("ContentSlotCard", () => {
  it("offers a CTA for an eligible product slot and names the flow it opens", () => {
    render(<ContentSlotCard slot={feedSlot()} onIntent={jest.fn()} />);
    expect(screen.getByText("داروی شما")).toBeTruthy();
    expect(screen.getByText("افزودن به برنامهٔ درمان")).toBeTruthy();
  });

  it("shows the explanation instead of a CTA when the backend marked the product unavailable", () => {
    const slot = feedSlot({ target: { medication_id: "m-1", eligible: false } });
    render(<ContentSlotCard slot={slot} onIntent={jest.fn()} />);
    expect(screen.getByText(/قابل تهیه نیست/)).toBeTruthy();
    expect(screen.queryByText("افزودن به برنامهٔ درمان")).toBeNull();
  });

  it("renders nothing for an unknown slot kind, so a newer kind cannot crash a screen", () => {
    const unknown = { ...feedSlot(), kind: "WARRANTY" } as unknown as ContentResolvedSlot;
    const { toJSON } = render(<ContentSlotCard slot={unknown} onIntent={jest.fn()} />);
    expect(JSON.stringify(toJSON())).not.toContain("WARRANTY");
  });

  it("renders text with no CTA for a custom-content slot", () => {
    const slot = feedSlot({ kind: "CUSTOM_CONTENT", target: { title: "یادآوری کوتاه" }, title: "چیزی که باید بدانید" });
    render(<ContentSlotCard slot={slot} onIntent={jest.fn()} />);
    expect(screen.getByText("چیزی که باید بدانید")).toBeTruthy();
    // A slot whose only content is prose must not grow a button that leads nowhere.
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("repeats the backend's fallback note when a slot was substituted", () => {
    const slot = feedSlot({ fallback_used: true, fallback_reason: "DISPLAY_CONDITION" });
    render(<ContentSlotCard slot={slot} onIntent={jest.fn()} />);
    expect(screen.getByText(/برای شما در این زمان فعال نیست/)).toBeTruthy();
  });
});

describe("ContentSlotRenderer", () => {
  const slots = [
    feedSlot({ slot_id: "s-1", position: "AFTER_INTRO", title: "اول" }),
    feedSlot({ slot_id: "s-2", position: "END", title: "دوم" }),
    feedSlot({ slot_id: "s-3", position: "MID_ARTICLE", title: "سوم" }),
    feedSlot({ slot_id: "s-4", position: "END", title: "چهارم" }),
  ];

  it("renders only the position it was asked for, in the order it received", () => {
    render(<ContentSlotRenderer slots={slots} position="END" onIntent={jest.fn()} />);
    const titles = ["اول", "دوم", "سوم", "چهارم"].filter((title) => screen.queryAllByText(title).length > 0);
    expect(titles).toEqual(["دوم", "چهارم"]);
  });

  it("renders nothing when no slot belongs to this position", () => {
    const { toJSON } = render(<ContentSlotRenderer slots={[]} position="MID_ARTICLE" onIntent={jest.fn()} />);
    expect(JSON.stringify(toJSON())).toBe("null");
  });

  it("keeps an unknown kind out of the visible set without dropping its neighbours", () => {
    const mixed = [
      feedSlot({ slot_id: "s-a", position: "END", title: "شناخته‌شده" }),
      { ...feedSlot({ slot_id: "s-b", position: "END" }), kind: "TELEPATHY" } as unknown as ContentResolvedSlot,
    ];
    render(<ContentSlotRenderer slots={mixed} position="END" onIntent={jest.fn()} />);
    expect(screen.getByText("شناخته‌شده")).toBeTruthy();
  });
});
