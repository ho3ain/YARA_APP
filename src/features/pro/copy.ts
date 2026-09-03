/**
 * Salamat Pro — product copy.
 *
 * Kept in one file on purpose: there is no requirements document for Pro yet, so
 * nothing here claims a benefit that the product has not decided (no invented
 * numbers, no clinical promise). Rewriting this file is all a copy change needs.
 */
/**
 * What Pro is being built around.
 *
 * These are *product-intent* lines: they describe the axes Pro is designed on,
 * and none of them promises that this account owns anything, that a price
 * exists, or that a capability is being taken away. `proCardModel` attaches them
 * only to the pitch state, so an account with a real plan never reads them.
 */
export const PRO_BENEFITS: readonly string[] = [
  "بینش بیشتر دربارهٔ روند درمان",
  "اشتراک‌گذاری راحت‌تر با پزشک و مراقب",
  "دسترسی زودتر به قابلیت‌های تازه",
];

/**
 * How the list above is framed — design intent, not a promise about the account.
 * Only the landing page prints it: in the hub's card the list is three short lines
 * under a heading, and a fourth line of framing is one sentence too many.
 */
export const PRO_BENEFITS_LEAD = "Pro روی این سه محور طراحی می‌شود:";

export const PRO_LANDING_COPY = {
  title: "Salamat Pro",
  intro:
    "Pro لایهٔ افزودهٔ سالمبا است. هر قابلیتی که با Pro باز شود، از همین صفحه و از بخش پروفایل در دسترس شما قرار می‌گیرد.",
  statusHeading: "وضعیت Pro در حساب شما",
  benefitsHeading: "برای چه چیزی",
  benefitsLead: PRO_BENEFITS_LEAD,
  noticeTitle: "خرید اشتراک در این نسخه فعال نیست",
  noticeBody:
    "در این نسخه از اپ، امکان خرید یا تمدید پرداختی وجود ندارد. به‌محض راه‌اندازی، همین صفحه مسیر آن را نشان می‌دهد.",
  ctaBack: "بازگشت به پروفایل",
} as const;
