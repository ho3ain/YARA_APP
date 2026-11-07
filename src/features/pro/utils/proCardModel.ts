import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";

import {
  PRO_BENEFITS,
  PRO_BENEFITS_LEAD,
} from "../copy";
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

/** The pitch states have no status to show, so they show the product instead. */
const PITCH_BENEFITS = [...PRO_BENEFITS];

/**
 * Both CTA labels stay verbs this build can honour: the landing page exists,
 * nothing else does. "تمدید" or "خرید" would promise a payment flow that is not
 * wired in, so the card never uses them.
 */
const PRO_STATUS_CTA = "مدیریت اشتراک";
const PRO_PITCH_CTA = "مشاهده امکانات Pro";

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
        benefits: [],
        benefitsLead: null,
        rows: [
          ...row("طرح", entitlement.plan),
          ...periodEnd,
          ...row("تمدید بعدی", formatProDay(entitlement.renews_at)),
        ],
        ctaLabel: PRO_STATUS_CTA,
      };

    case "pending":
      return {
        title: PRO_CARD_TITLE,
        headline: "اشتراک در حال تأیید است",
        detail: "به‌محض تأیید پرداخت، Pro فعال می‌شود.",
        badge: { label: "در حال تأیید", variant: "warning" },
        benefits: [],
        benefitsLead: null,
        rows: [...row("طرح", entitlement.plan), ...periodEnd],
        ctaLabel: PRO_STATUS_CTA,
      };

    case "grace":
      return {
        title: PRO_CARD_TITLE,
        headline: "Pro در مهلت نهایی فعال است",
        detail: "پس از پایان مهلت، برای ادامهٔ دسترسی به اشتراک نیاز است.",
        badge: { label: "مهلت", variant: "warning" },
        benefits: [],
        benefitsLead: null,
        rows: [...row("طرح", entitlement.plan), ...periodEnd],
        ctaLabel: PRO_STATUS_CTA,
      };

    case "expired":
      return {
        title: PRO_CARD_TITLE,
        headline: "اشتراک Pro منقضی شده است",
        detail: entitlement.plan ? `طرح پیشین: ${entitlement.plan}` : null,
        badge: { label: "منقضی", variant: "error" },
        // No pitch here: this account knows what Pro was, so it gets its own
        // period and the way back to the product page — nothing more.
        benefits: [],
        benefitsLead: null,
        rows: periodEnd,
        ctaLabel: PRO_PITCH_CTA,
      };

    case "cancelled":
      return {
        title: PRO_CARD_TITLE,
        headline: "اشتراک Pro لغو شده است",
        detail: "تا پایان دورهٔ پرداختی، دسترسی باقی می‌ماند.",
        badge: { label: "لغو شده", variant: "neutral" },
        benefits: [],
        benefitsLead: null,
        rows: [...row("طرح", entitlement.plan), ...periodEnd],
        ctaLabel: PRO_STATUS_CTA,
      };

    case "not_entitled":
      // The backend exists and answered: no active quota. No pitch, no
      // invented plan, no date. The only honest action is to see the plans.
      return {
        title: PRO_CARD_TITLE,
        headline: "اشتراک Pro فعالی ندارید",
        detail: "وضعیت شما از سرور خوانده شد؛ پلنها و سهمیه در بخش مشاوره قرار دارند.",
        badge: { label: "بدون اشتراک", variant: "neutral" },
        rows: [],
        benefits: [],
        benefitsLead: null,
        ctaLabel: "مشاهدهٔ پلنها",
      };

    case "not_configured":
    default:
      // No billing provider is wired into this build (there is nothing to ask):
      // say so, offer the introduction page, and never imply a price, a plan or
      // a purchase that does not exist.
      return {
        title: PRO_CARD_TITLE,
        headline: "تجربهٔ کامل‌تر با یارا پرو",
        detail: "در این نسخه از اپ، خرید اشتراک فعال نیست.",
        // No badge here: the sentence above already says what a "به‌زودی" chip
        // would, and two quiet signals about the same fact read as decoration.
        badge: null,
        rows: [],
        benefits: PITCH_BENEFITS,
        benefitsLead: PRO_BENEFITS_LEAD,
        ctaLabel: PRO_PITCH_CTA,
      };
  }
}
