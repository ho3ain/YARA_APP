/** Presentation is derived from real case state; never from medical inference. */
import type { CaseRecord } from "@/src/lib/api/endpoints/consultationCases";
import { Routes } from "@/src/navigation/routes";
import {
  SERVICE_HUB_FEATURES,
  type ServiceFeature,
} from "../catalog/serviceHubCatalog";

export { loadServiceHubCases } from "./loadServiceHubCases";

export function hubFeature(id: string): ServiceFeature {
  const feature = SERVICE_HUB_FEATURES.find((item) => item.id === id);
  if (!feature) throw new Error(`SERVICE_HUB_FEATURE_MISSING:${id}`);
  return feature;
}

const RESUME_STATES: Record<
  string,
  { rank: number; title: string; caption: string; cta: string }
> = {
  awaiting_patient: {
    rank: 0,
    title: "گفت‌وگو منتظر شماست",
    caption: "برای مشاهده پیام‌ها و پاسخ به پزشک به گفت‌وگو برگردید.",
    cta: "ادامه گفت‌وگو",
  },
  in_consultation: {
    rank: 1,
    title: "مشاوره شما در جریان است",
    caption: "گفت‌وگو با پزشک را از همان‌جا ادامه دهید.",
    cta: "ادامه گفت‌وگو",
  },
  accepted: {
    rank: 2,
    title: "درخواست شما پذیرفته شده است",
    caption: "وضعیت درخواست و جزئیات مشاوره را مشاهده کنید.",
    cta: "مشاهده مشاوره",
  },
  awaiting_payment: {
    rank: 3,
    title: "یک قدم تا ثبت مشاوره",
    caption: "درخواست شما ذخیره شده است. برای تکمیل آن، پرداخت را انجام دهید.",
    cta: "تکمیل پرداخت",
  },
  draft: {
    rank: 4,
    title: "درخواست نیمه‌تمام دارید",
    caption: "می‌توانید اطلاعات ذخیره‌شده را مرور و درخواست را تکمیل کنید.",
    cta: "تکمیل درخواست",
  },
  submitted: {
    rank: 5,
    title: "درخواست شما ثبت شده است",
    caption: "آخرین وضعیت درخواست را از اینجا پیگیری کنید.",
    cta: "پیگیری درخواست",
  },
  awaiting_assignment: {
    rank: 5,
    title: "در انتظار پذیرش پزشک",
    caption: "درخواست شما ثبت شده و در انتظار بررسی و تخصیص پزشک است.",
    cta: "پیگیری درخواست",
  },
};

export type CareContinuationStateKind =
  | "action_required"
  | "doctor_pending"
  | "in_progress";

export function getCareStateKind(status: string): CareContinuationStateKind {
  if (
    status === "awaiting_patient" ||
    status === "awaiting_payment" ||
    status === "draft"
  ) {
    return "action_required";
  }
  if (status === "in_consultation" || status === "accepted") {
    return "in_progress";
  }
  return "doctor_pending";
}

export function selectResumeCase(cases: readonly CaseRecord[]) {
  const candidates = cases.filter(
    (row) =>
      typeof row.case_id === "string" &&
      row.case_id.length > 0 &&
      typeof row.status === "string" &&
      Boolean(RESUME_STATES[row.status]),
  );
  candidates.sort((a, b) => {
    const rank =
      RESUME_STATES[String(a.status)].rank -
      RESUME_STATES[String(b.status)].rank;
    // Most recently updated wins ties; invalid/missing dates never affect sorting.
    const time = (row: CaseRecord) => {
      const parsed = Date.parse(String(row.updated_at ?? row.created_at ?? ""));
      return Number.isFinite(parsed) ? parsed : 0;
    };
    return (
      rank ||
      time(b) - time(a) ||
      String(a.case_id).localeCompare(String(b.case_id))
    );
  });
  const row = candidates[0];
  if (!row) return null;
  const statusStr = String(row.status);
  return {
    ...RESUME_STATES[statusStr],
    caseId: String(row.case_id),
    status: statusStr,
    stateKind: getCareStateKind(statusStr),
    feature: {
      ...hubFeature("quick_track_requests"),
      id: "resume_case",
      destination: {
        kind: "root" as const,
        root: Routes.Root.Consultation,
        screen: Routes.Consultation.CaseDetail,
        params: { caseId: String(row.case_id) },
      },
    },
  };
}

/** Stable positions build muscle memory. Context belongs in the resume card. */
export const HUB_QUICK_ACTIONS = [
  { id: "quick_pharmacist_consultation", label: "مشاوره" },
  { id: "quick_track_requests", label: "پیگیری‌ها" },
  { id: "quick_refill_inventory", label: "موجودی دارو" },
  { id: "quick_pro", label: "یارا پرو" },
  { id: "quick_support_tickets", label: "پشتیبانی" },
  { id: "quick_care_circle", label: "شبکهٔ مراقبت" },
] as const;

/** Editorial discovery, NOT a recommendation engine, offer, price or diagnosis. */
export const HUB_SUGGESTIONS = [
  {
    id: "pharmacist_new_request",
    title: "سؤالتان را بپرسید",
    caption: "پرسش‌های دارویی‌تان را با داروساز مطرح کنید.",
    tag: "مشاورهٔ دارویی",
    icon: "MessagesSquare" as const,
  },
  {
    id: "care_shared_tasks",
    title: "مراقبت، کنار هم",
    caption: "کارهای مراقبتی را با همراهان خود هماهنگ کنید.",
    tag: "برای شما و عزیزانتان",
    icon: "HeartHandshake" as const,
  },
  {
    id: "quick_saved",
    title: "خواندنی‌های شما",
    caption: "به مقاله‌هایی که ذخیره کرده‌اید برگردید.",
    tag: "آگاهی و سلامت",
    icon: "Bookmark" as const,
  },
] as const;
