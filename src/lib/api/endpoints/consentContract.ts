import type { ConsentEntry, ConsentPurpose } from "./settings";

/** This copy is the backend's CONSENT_POLICY for v1.1. New server policy
 * versions must ship reviewed text before this client can record a decision. */
const POLICY_VERSION = "v1.1";
const COPY: Record<ConsentPurpose, { title: string; description: string }> = {
  essential: { title: "ضروری", description: "برای ساخت حساب، امنیت ورود، ذخیرهٔ اطلاعات درمانی که خودتان ثبت می‌کنید و یادآوری داروها. بدون این بخش، برنامه کار نمی‌کند." },
  analytics: { title: "تحلیل و آمار", description: "اندازه‌گیری بی‌نامِ چگونگی استفاده از برنامه، برای اولویت‌بندی بهبودها. با خاموش‌کردن این گزینه، هیچ داده‌ای برای شمارش ارسال نمی‌شود." },
  survey: { title: "نظرسنجی", description: "درخواست‌های دوره‌ایِ بازخورد و پرسش‌های کوتاه دربارهٔ تجربهٔ استفاده. این گزینه روی یادآوری داروها اثری ندارد." },
  health_data: { title: "داده‌های سلامت", description: "همگام‌سازی دادهٔ سلامت از اتصال‌های دستگاه و اشتراک‌گذاری گزارش درمان با مخاطبان شبکهٔ مراقبت. با خاموش‌کردن آن، اتصال جدید یا اشتراک‌گذاری جدیدی ساخته نمی‌شود." },
};

/** Unwrap the real GET/PUT response. Reject malformed or unknown policy data
 * rather than presenting empty or invented choices or recording blind consent. */
export function parseConsentResponse(payload: unknown): ConsentEntry[] {
  if (!payload || typeof payload !== "object") throw new Error("Invalid consent response");
  const envelope = payload as Record<string, unknown>;
  if (envelope.policy_version !== POLICY_VERSION || !Array.isArray(envelope.consents)) {
    throw new Error("Unsupported consent policy or invalid response");
  }
  return envelope.consents.map((item: unknown) => {
    if (!item || typeof item !== "object") throw new Error("Invalid consent entry");
    const row = item as Record<string, unknown>;
    if (typeof row.purpose !== "string" || !Object.prototype.hasOwnProperty.call(COPY, row.purpose) ||
        typeof row.granted !== "boolean" || typeof row.user_controlled !== "boolean" ||
        typeof row.needs_reask !== "boolean" || typeof row.policy_version !== "string" ||
        !(row.changed_at === null || typeof row.changed_at === "string")) {
      throw new Error("Invalid consent entry");
    }
    const purpose = row.purpose as ConsentPurpose;
    return { purpose, ...COPY[purpose], granted: row.granted,
      user_controlled: row.user_controlled, policy_version: row.policy_version,
      needs_reask: row.needs_reask, changed_at: row.changed_at, document: null };
  });
}
