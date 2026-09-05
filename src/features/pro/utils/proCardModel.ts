import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";

import {
  PRO_CARD_TITLE,
  type ProCardRow,
  type ProCardViewModel,
  type ProEntitlement,
} from "../types";

/**
 * `YYYY-MM-DD` (or an ISO instant) → «۱۲ خرداد ۱۴۰۵», or `null` when the billing
 * system sent nothing usable. Shared with the rest of the app through
 * `src/shared/calendar/jalaliDate`, so a Pro date cannot look different from an
 * appointment or a profile date.
 */
export function formatProDay(value: string | null | undefined): string | null {
  return formatJalaliDayFa(value);
}

function row(label: string, value: string | null | undefined): ProCardRow[] {
  const text = typeof value === "string" ? value.trim() : "";
  return text ? [{ label, value: text }] : [];
}

/**
 * The Pro card's copy, derived from the entitlement — the hub and the landing
 * page render this and nothing else, so an already-paying account can never be
 * shown a purchase CTA, and an account with no billing record can never be shown
 * an expiry it does not have.
 */
export function buildProCardViewModel(
  entitlement: ProEntitlement,
): ProCardViewModel {
  const periodEnd = row("اعتبار تا", formatProDay(entitlement.current_period_end));

  switch (entitlement.status) {
    case "active":
      return {
        title: PRO_CARD_TITLE,
        headline: "اشتراک Pro فعال است",
        detail: null,
        badge: { label: "فعال", variant: "success" },
        rows: [
          ...row("طرح", entitlement.plan),
          ...periodEnd,
          ...row("تمدید بعدی", formatProDay(entitlement.renews_at)),
        ],
        ctaLabel: "مشاهده جزئیات اشتراک",
      };

    case "pending":
      return {
        title: PRO_CARD_TITLE,
        headline: "اشتراک در حال تأیید است",
        detail: "به‌محض تأیید پرداخت، Pro فعال می‌شود.",
        badge: { label: "در حال تأیید", variant: "warning" },
        rows: [...row("طرح", entitlement.plan), ...periodEnd],
        ctaLabel: "مشاهده جزئیات اشتراک",
      };

    case "grace":
      return {
        title: PRO_CARD_TITLE,
        headline: "Pro در مهلت نهایی فعال است",
        detail: "پس از پایان مهلت، برای ادامهٔ دسترسی به اشتراک نیاز است.",
        badge: { label: "مهلت", variant: "warning" },
        rows: [...row("طرح", entitlement.plan), ...periodEnd],
        ctaLabel: "تمدید اشتراک",
      };

    case "expired":
      return {
        title: PRO_CARD_TITLE,
        headline: "اشتراک Pro منقضی شده است",
        detail: entitlement.plan ? `طرح پیشین: ${entitlement.plan}` : null,
        badge: { label: "منقضی", variant: "error" },
        rows: periodEnd,
        ctaLabel: "تمدید اشتراک",
      };

    case "cancelled":
      return {
        title: PRO_CARD_TITLE,
        headline: "اشتراک Pro لغو شده است",
        detail: "تا پایان دورهٔ پرداختی، دسترسی باقی می‌ماند.",
        badge: { label: "لغو شده", variant: "neutral" },
        rows: [...row("طرح", entitlement.plan), ...periodEnd],
        ctaLabel: "مشاهده جزئیات اشتراک",
      };

    case "not_configured":
    default:
      // No billing provider is wired into this build (there is nothing to ask):
      // say so, offer the introduction page, and never imply a price, a plan or
      // a purchase that does not exist.
      return {
        title: PRO_CARD_TITLE,
        headline: "امکانات افزوده برای پیگیری منظم‌تر",
        detail: "در این نسخه از اپ، خرید اشتراک فعال نیست.",
        badge: { label: "به‌زودی", variant: "neutral" },
        rows: [],
        ctaLabel: "مشاهده Salamat Pro",
      };
  }
}
