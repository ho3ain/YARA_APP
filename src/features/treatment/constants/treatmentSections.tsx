import type { TreatmentSectionViewModel } from "../types/treatment.types";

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
    iconName: "medical-outline",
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
    iconName: "pulse-outline",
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
    iconName: "walk-outline",
  },
  {
    id: "mood",
    title: "حال روحی و علائم",
    description: "حال روحی، علائم و تغییرات بدنی خود را ثبت کنید.",
    emptyTitle: "هنوز حال یا علامتی ثبت نشده است",
    emptyDescription:
      "علائم، احساسات یا تغییرات روزانه خود را ثبت کنید تا روند درمان بهتر پیگیری شود.",
    startButtonLabel: "شروع ثبت حال و علائم",
    addButtonLabel: "اضافه کردن مورد",
    iconName: "happy-outline",
  },
];
