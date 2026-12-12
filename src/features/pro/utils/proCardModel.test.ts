/**
 * The Pro card model — the rules that keep the Pro surface honest.
 *
 * There is no billing provider in this build, so `not_configured` is the only
 * state the app can reach. The other branches are still tested, because they are
 * the contract the provider will be wired into: an `active` plan must never be
 * offered a purchase, and a field the provider did not report must not appear as
 * a placeholder.
 */

import {
  buildProCardViewModel,
  formatProDay,
} from "./proCardModel";
import type { ProEntitlement } from "../types";

const EMPTY: ProEntitlement = {
  status: "not_configured",
  plan: null,
  current_period_end: null,
  renews_at: null,
};

function entitlement(overrides: Partial<ProEntitlement>): ProEntitlement {
  return { ...EMPTY, ...overrides };
}

describe("not_configured — what this build can actually report", () => {
  it("keeps the pitch headline short enough for one line at 390dp", () => {
    // The card is 390dp wide with 16px padding on each side and `headingSm` type,
    // so a sentence past ~30 characters wraps and leaves an orphan. This is a copy
    // budget with a layout reason, not a preference.
    const model = buildProCardViewModel(EMPTY);
    expect(model.headline).not.toMatch(/\s\S{1,2}$/i);
    expect([...model.headline].length).toBeLessThanOrEqual(30);
  });

  it("describes the product, not a price", () => {
    const model = buildProCardViewModel(EMPTY);

    // No "به‌زودی" chip on top of the sentence that already says it: one signal,
    // not two about the same fact.
    expect(model.badge).toBeNull();
    expect(model.detail).toBe(
      "هنوز اشتراک Pro برای حساب شما فعال نیست. با انتخاب یکی از طرح‌ها، می‌توانید از امکانات و مزایای متناسب با نیازتان بهره‌مند شوید.",
    );
    expect(model.ctaLabel).toBe("مشاهده طرح‌های اشتراک");
    // No invented fields: nothing to fill in, so nothing is shown.
    expect(model.rows).toEqual([]);
  });

  it("never claims an expiry it was not given", () => {
    const model = buildProCardViewModel(EMPTY);
    const rendered = JSON.stringify(model);

    expect(rendered).not.toContain("اعتبار تا");
    expect(rendered).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });
});

describe("a real entitlement, once a provider exists", () => {
  it("prints the plan and the dates the provider reported", () => {
    const model = buildProCardViewModel(
      entitlement({
        status: "active",
        plan: "پایهٔ سالانه",
        current_period_end: "2026-08-30",
        renews_at: "2027-08-30",
      }),
    );

    expect(model.headline).toBe("اشتراک Pro فعال است");
    expect(model.badge).toEqual({ label: "فعال", variant: "success" });
    expect(model.rows).toEqual([
      { label: "طرح", value: "پایهٔ سالانه" },
      { label: "اعتبار تا", value: expect.stringMatching(/۱۴۰۵/) },
      { label: "تمدید بعدی", value: expect.stringMatching(/۱۴۰۶/) },
    ]);
  });

  it("sends an account that pays to its status, not to a pitch", () => {
    const model = buildProCardViewModel(
      entitlement({ status: "active", plan: "پایهٔ سالانه" }),
    );

    // The one state where the value axes belong is the one with nothing to report.
    expect(model.benefits).toEqual([]);
    expect(model.benefitsLead).toBeNull();
  });

  it("stops offering a purchase to an account that already pays", () => {
    const model = buildProCardViewModel(
      entitlement({ status: "active", plan: "پایهٔ سالانه" }),
    );

    expect(model.ctaLabel).toBe("مدیریت اشتراک");
    expect(model.ctaLabel).not.toContain("خرید");
    expect(model.detail).toBeNull();
  });

  it("drops the fields a plan without dates does not have", () => {
    const model = buildProCardViewModel(entitlement({ status: "active" }));

    expect(model.rows).toEqual([]);
  });

  it("treats a pending payment as neither active nor failed", () => {
    const model = buildProCardViewModel(entitlement({ status: "pending" }));

    expect(model.badge).toEqual({ label: "در حال تأیید", variant: "warning" });
    expect(model.detail).toBe("به‌محض تأیید پرداخت، Pro فعال می‌شود.");
  });

  it("keeps a grace period readable and a cancellation calm", () => {
    expect(buildProCardViewModel(entitlement({ status: "grace" })).badge).toEqual({
      label: "مهلت",
      variant: "warning",
    });
    const cancelled = buildProCardViewModel(entitlement({ status: "cancelled" }));
    expect(cancelled.badge?.variant).toBe("neutral");
    expect(cancelled.ctaLabel).toBe("مدیریت اشتراک");
  });

  it("names the previous plan when a subscription expired", () => {
    const model = buildProCardViewModel(
      entitlement({ status: "expired", plan: "پایهٔ ماهانه" }),
    );

    expect(model.headline).toBe("اشتراک Pro منقضی شده است");
    expect(model.detail).toBe("طرح پیشین: پایهٔ ماهانه");
    expect(model.badge).toEqual({ label: "منقضی", variant: "error" });
  });
});

describe("a real backend with no active quota", () => {
  it("reports the server-derived state without inventing a plan, pitch or date", () => {
    const model = buildProCardViewModel(entitlement({ status: "not_entitled" }));
    expect(model.headline).toBe("اشتراک ویژه");
    expect(model.ctaLabel).toBe("مشاهده طرح‌های اشتراک");
    expect(model.rows).toEqual([]);
    expect(model.benefits).toEqual([]);
    expect(model.detail).toContain("اشتراک Pro");
    expect(model.detail ?? "").not.toContain("تومان");
  });
});

describe("formatProDay", () => {
  it("renders a Jalali day with Persian digits", () => {
    expect(formatProDay("2026-08-30")).toMatch(/۱۴۰۵/);
    expect(formatProDay("2026-08-30")).not.toMatch(/[0-9]/);
  });

  it("returns null rather than an empty date", () => {
    expect(formatProDay(null)).toBeNull();
    expect(formatProDay(undefined)).toBeNull();
    expect(formatProDay("")).toBeNull();
    expect(formatProDay("not-a-date")).toBeNull();
  });
});
