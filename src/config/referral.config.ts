import { APP_NAME } from "./version";

/**
 * The "recommend YARA" link, from the deployment rather than from the code.
 *
 * A referral is a claim about where a new user lands, so the only honest source
 * is the URL the store or the web host actually serves. It is therefore not
 * invented here: a build that does not set `EXPO_PUBLIC_REFERRAL_URL` (or an
 * existing one that is not an absolute http(s) URL) has no referral row at all.
 *
 * Attribution is deliberately absent too. The backend has no table for who
 * invited whom, so nothing in the app says "your friend will be linked to you";
 * the row shares a link and stops there.
 */

const REFERRAL_URL_ENV = "EXPO_PUBLIC_REFERRAL_URL";

function channelValue(key: string): string {
  // Read at call time, never captured at import: a config change (or a test
  // that sets the variable after this module loaded) has to be visible.
  return (process.env[key] ?? "").trim();
}

export function resolveReferralLink(): string | null {
  const value = channelValue(REFERRAL_URL_ENV);
  return /^https?:\/\/\S+$/.test(value) ? value : null;
}

/**
 * The text handed to the OS share sheet. The link is inserted verbatim — a
 * share sheet is the one place a Latin URL is expected — and nothing else is
 * claimed: no promo code, no reward, no "they get a free month".
 */
export function referralShareMessage(link: string): string {
  return `«${APP_NAME}» را به یک دوست معرفی کنید: ${link}`;
}
