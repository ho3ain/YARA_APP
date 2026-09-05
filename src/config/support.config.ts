import { Platform } from "react-native";

/**
 * Deployment-provided support and legal configuration.
 *
 * Nothing here carries a product value: a channel or a document exists only if
 * the build (or a later server endpoint) provides it, through
 * `EXPO_PUBLIC_*`. A blank value means "not configured", and the UI hides the
 * row instead of showing a placeholder the user could try to call or mail. This
 * is deliberate — an invented support number is a real-world harm, not a
 * cosmetic filler.
 */

export type SupportChannelKind =
  | "email"
  | "phone"
  | "telegram"
  | "whatsapp"
  | "web"
  /** Operator-provided crisis line. Never invented by the app. */
  | "emergency";

export type SupportChannel = {
  kind: SupportChannelKind;
  /** Persian label shown on the row. */
  label: string;
  /** The value the OS opens: mailto:, tel:, https:// … */
  target: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Read at call time, never captured at import: the values come from the build
 * environment and a future server-provided override, and a module that froze
 * them at load could not be re-resolved after a config change (or tested).
 */
function channelValue(key: string): string {
  return (process.env[key] ?? "").trim();
}

/**
 * Only a well-formed value becomes a channel. A half-configured build must not
 * offer "tel://undefined" or a link that opens an empty chat.
 */
export function resolveSupportChannels(): SupportChannel[] {
  const channels: SupportChannel[] = [];
  // First, if it exists at all: a crisis line outranks every other channel. The
  // number is a deployment value because the right one depends on the country
  // the operator is licensed in — a hardcoded 115/911 in a shipped binary is a
  // guess with consequences, so an unconfigured build simply has no row.
  const emergency = channelValue("EXPO_PUBLIC_EMERGENCY_NUMBER");
  const dialable = emergency.replace(/[ ().-]/g, "");
  if (/^[+]?[0-9]{3,}$/.test(dialable)) {
    channels.push({
      kind: "emergency",
      label: "تماس اضطراری",
      target: `tel:${emergency.replace(/[^0-9+]/g, "")}`,
    });
  }
  const email = channelValue("EXPO_PUBLIC_SUPPORT_EMAIL");
  if (EMAIL_PATTERN.test(email)) {
    channels.push({ kind: "email", label: "ایمیل", target: `mailto:${email}` });
  }
  const phone = channelValue("EXPO_PUBLIC_SUPPORT_PHONE");
  if (/^\+?[\d\s-]{7,}$/.test(phone)) {
    channels.push({ kind: "phone", label: "تلفن", target: `tel:${phone.replace(/\s|-/g, "")}` });
  }
  const telegram = channelValue("EXPO_PUBLIC_SUPPORT_TELEGRAM");
  if (/^@?[A-Za-z0-9_]{4,}$/.test(telegram)) {
    const handle = telegram.replace(/^@/, "");
    channels.push({
      kind: "telegram",
      label: "تلگرام",
      target:
        Platform.OS === "android"
          ? `tg://resolve?domain=${handle}`
          : `https://t.me/${handle}`,
    });
  }
  const whatsapp = channelValue("EXPO_PUBLIC_SUPPORT_WHATSAPP");
  if (/^\+?\d{7,}$/.test(whatsapp.replace(/[\s-]/g, ""))) {
    channels.push({
      kind: "whatsapp",
      label: "واتس‌اپ",
      target: `https://wa.me/${whatsapp.replace(/[^\d]/g, "")}`,
    });
  }
  return channels;
}

export type LegalDocumentKey = "terms" | "privacy" | "legal-notice";

export const LEGAL_DOCUMENT_LABELS: Record<LegalDocumentKey, string> = {
  terms: "شرایط استفاده",
  privacy: "حریم خصوصی",
  "legal-notice": "اطلاعیهٔ حقوقی",
};

/**
 * Where a legal text lives, when the deployment publishes one. No URL is
 * assumed: an app that links to a page it invented is worse than one that says
 * the text is not published here.
 */
export function resolveLegalDocumentUrl(key: LegalDocumentKey): string | null {
  const value =
    key === "terms"
      ? process.env.EXPO_PUBLIC_TERMS_URL
      : key === "privacy"
        ? process.env.EXPO_PUBLIC_PRIVACY_URL
        : process.env.EXPO_PUBLIC_LEGAL_NOTICE_URL;
  const trimmed = (value ?? "").trim();
  return /^https?:\/\/\S+$/.test(trimmed) ? trimmed : null;
}

/** The crisis line alone, for builds that configure nothing else. */
export function resolveEmergencyChannel(): SupportChannel | null {
  return resolveSupportChannels().find((channel) => channel.kind === "emergency") ?? null;
}

export function hasAnySupportChannel(): boolean {
  return resolveSupportChannels().length > 0;
}

/**
 * Medication catalogs the product really ships. The backend has one catalog
 * (`medication.*`) with no country partition, so Iran is the only entry and the
 * list is not a picker of things that do not exist.
 */
export const MEDICATION_DATABASES: ReadonlyArray<{ code: string; label: string; available: boolean }> = [
  { code: "IR", label: "ایران", available: true },
];

export const DEFAULT_MEDICATION_DATABASE = "IR";
