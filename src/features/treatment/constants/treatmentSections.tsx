import type { IconName } from "@/src/components/ui/AppIcon";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";

import type {
  TreatmentSectionId,
  TreatmentSectionViewModel,
} from "../types/treatment.types";

export const treatmentSections: TreatmentSectionViewModel[] = [
  {
    id: "medication",
    title: "داروها",
    description: "برنامه مصرف داروهای خود را مدیریت کنید.",
    emptyTitle: "هنوز دارویی ثبت نشده است",
    emptyDescription:
      "برای شروع، داروهای مصرفی خود را همراه با زمان مصرف ثبت کنید.",
    startButtonLabel: "شروع ثبت دارو",
    addButtonLabel: "اضافه کردن دارو",
  },
  {
    id: "measurement",
    title: "اندازه‌گیری‌ها",
    description: "اندازه‌گیری‌های مهم سلامتی خود را ثبت و پیگیری کنید.",
    emptyTitle: "هنوز اندازه‌گیری ثبت نشده است",
    emptyDescription:
      "مواردی مثل فشار خون، قند خون، وزن یا سایر شاخص‌ها را اینجا اضافه کنید.",
    startButtonLabel: "شروع ثبت اندازه‌گیری",
    addButtonLabel: "اضافه کردن اندازه‌گیری",
  },
  {
    id: "activities",
    title: "فعالیت‌ها",
    description: "فعالیت‌های روزانه و ورزشی خود را دنبال کنید.",
    emptyTitle: "هنوز فعالیتی ثبت نشده است",
    emptyDescription:
      "فعالیت‌هایی مثل پیاده‌روی، ورزش، تمرین تنفسی یا عادت‌های روزانه را اضافه کنید.",
    startButtonLabel: "شروع ثبت فعالیت",
    addButtonLabel: "اضافه کردن فعالیت",
  },
  {
    id: "mood",
    // Wording fixed by the treatment-hub design: symptoms first, mood second.
    title: "علائم و حال‌وروحی",
    description: "حال روحی، علائم و تغییرات بدنی خود را ثبت کنید.",
    emptyTitle: "هنوز حال یا علامتی ثبت نشده است",
    emptyDescription:
      "علائم، احساسات یا تغییرات روزانه خود را ثبت کنید تا روند درمان بهتر پیگیری شود.",
    startButtonLabel: "شروع ثبت حال و علائم",
    addButtonLabel: "اضافه کردن مورد",
  },
];

/**
 * The glyph each section uses. Presentation only, so it lives with the view
 * models rather than in a screen (the add sheet and the empty invite need the
 * same map, and it must never be duplicated per call site).
 */
export const SECTION_ICONS: Record<TreatmentSectionId, IconName> = {
  medication: "Pill",
  measurement: "Gauge",
  activities: "Dumbbell",
  mood: "HeartPulse",
};

/**
 * Where each section starts a new item. One map = no duplicated if-chains, and
 * any screen (Treatment, Today) can reuse the exact same destinations instead of
 * inventing a second creation flow.
 */
export const SECTION_ADD_ROUTES: Record<
  TreatmentSectionId,
  keyof TreatmentStackParamList
> = {
  medication: Routes.Treatment.SelectMedication,
  measurement: Routes.Treatment.SelectMeasurement,
  activities: Routes.Treatment.SelectActivity,
  mood: Routes.Treatment.SymptomRecipient,
};
