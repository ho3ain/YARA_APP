import React from "react";
import Svg, { Path, Circle, Rect, G, Line } from "react-native-svg";
import { useAppTheme } from "@/src/theme/useAppTheme";

export type SpecialtyIconKey =
  | "pediatric"
  | "ophthalmology"
  | "cardiology"
  | "dentistry"
  | "respiratory"
  | "general_surgery"
  | "endocrinology"
  | "neurology"
  | "nephrology"
  | "audiology"
  | "ent"
  | "dermatology"
  | "infertility"
  | "oncology"
  | "neurosurgery"
  | "gynecology"
  | "urology"
  | "obesity"
  | "nutrition"
  | "hepatology"
  | "hematology"
  | "internal"
  | "orthopedics"
  | "andrology"
  | "general";

const SPECIALTY_MAP: Record<string, SpecialtyIconKey> = {
  // Pediatric
  "کودکان": "pediatric",
  "اطفال": "pediatric",
  "کودکان و نوزادان": "pediatric",
  "طب نوزادان": "pediatric",
  "pediatric": "pediatric",
  "pediatrics": "pediatric",

  // Ophthalmology
  "چشم‌پزشکی": "ophthalmology",
  "چشم": "ophthalmology",
  "ophthalmology": "ophthalmology",

  // Cardiology
  "قلب و عروق": "cardiology",
  "قلب": "cardiology",
  "کاردیولوژی": "cardiology",
  "cardiology": "cardiology",

  // Dentistry
  "دندان‌پزشکی": "dentistry",
  "دندانپزشکی": "dentistry",
  "dentistry": "dentistry",

  // Respiratory & Pulmonology
  "ریه و دستگاه تنفسی": "respiratory",
  "ریه": "respiratory",
  "بیماری‌های ریه": "respiratory",
  "تنفس": "respiratory",
  "respiratory": "respiratory",
  "pulmonology": "respiratory",

  // General Surgery
  "جراحی عمومی": "general_surgery",
  "جراحی": "general_surgery",
  "surgery": "general_surgery",
  "general_surgery": "general_surgery",

  // Endocrinology
  "غدد و متابولیسم": "endocrinology",
  "غدد": "endocrinology",
  "endocrinology": "endocrinology",

  // Neurology
  "مغز و اعصاب": "neurology",
  "نورولوژی": "neurology",
  "اعصاب و روان": "neurology",
  "روانپزشکی": "neurology",
  "neurology": "neurology",

  // Nephrology
  "کلیه و مجاری ادراری": "nephrology",
  "نفرولوژی": "nephrology",
  "کلیه": "nephrology",
  "nephrology": "nephrology",

  // Audiology & ENT
  "شنوایی‌سنجی": "audiology",
  "audiology": "audiology",
  "گوش و حلق و بینی": "ent",
  "گوش": "ent",
  "حلق و بینی": "ent",
  "ent": "ent",

  // Dermatology
  "پوست و مو": "dermatology",
  "پوست": "dermatology",
  "درماتولوژی": "dermatology",
  "پوست، مو و زیبایی": "dermatology",
  "dermatology": "dermatology",

  // Infertility
  "ناباروری": "infertility",
  "ناباروری و نازایی": "infertility",
  "درمان ناباروری": "infertility",
  "infertility": "infertility",

  // Oncology
  "انکولوژی": "oncology",
  "خون و سرطان": "oncology",
  "سرطان": "oncology",
  "oncology": "oncology",

  // Neurosurgery
  "جراحی مغز و اعصاب": "neurosurgery",
  "جراحی ستون فقرات": "neurosurgery",
  "neurosurgery": "neurosurgery",

  // Gynecology & Obstetrics
  "زنان و زایمان": "gynecology",
  "زنان": "gynecology",
  "مامایی": "gynecology",
  "gynecology": "gynecology",
  "obstetrics": "gynecology",

  // Urology
  "اورولوژی": "urology",
  "urology": "urology",

  // Obesity Surgery & Dietitian
  "جراحی چاقی": "obesity",
  "لاپاراسکوپی": "obesity",
  "obesity": "obesity",
  "تغذیه و رژیم درمانی": "nutrition",
  "تغذیه": "nutrition",
  "رژیم درمانی": "nutrition",
  "dietitian": "nutrition",
  "nutrition": "nutrition",

  // Hepatology & Gastro
  "کبد و گوارش": "hepatology",
  "کبد": "hepatology",
  "hepatology": "hepatology",

  // Hematology & Immunology
  "ایمونولوژی و هماتولوژی": "hematology",
  "خون و هماتولوژی": "hematology",
  "ایمونولوژی": "hematology",
  "hematology": "hematology",

  // Internal Medicine
  "داخلی": "internal",
  "طب داخلی": "internal",
  "گوارش": "internal",
  "گوارش و کبد": "internal",
  "internal": "internal",

  // Orthopedics & Rheumatology
  "ارتوپدی": "orthopedics",
  "ارتوپدی و روماتولوژی": "orthopedics",
  "روماتولوژی": "orthopedics",
  "استخوان و مفاصل": "orthopedics",
  "orthopedics": "orthopedics",

  // Andrology
  "سلامت مردان": "andrology",
  "اندورلوژی": "andrology",
  "andrology": "andrology",
};

export function resolveSpecialtyKey(nameOrKey: string): SpecialtyIconKey {
  const clean = nameOrKey.trim().toLowerCase();
  if (SPECIALTY_MAP[clean]) return SPECIALTY_MAP[clean];
  for (const [key, val] of Object.entries(SPECIALTY_MAP)) {
    if (clean.includes(key.toLowerCase()) || key.toLowerCase().includes(clean)) {
      return val;
    }
  }
  return "internal";
}

interface SpecialtyIconProps {
  name: string;
  size?: number;
  color?: string;
}

export function SpecialtyIcon({ name, size = 28, color }: SpecialtyIconProps) {
  const theme = useAppTheme();
  const strokeColor = color || theme.colors.action.primary;
  const key = resolveSpecialtyKey(name);

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      accessibilityLabel={`آیکون تخصص ${name}`}
    >
      {renderSpecialtySvg(key, strokeColor)}
    </Svg>
  );
}

function renderSpecialtySvg(key: SpecialtyIconKey, color: string) {
  const strokeProps = {
    stroke: color,
    strokeWidth: 2.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: "none",
  };

  switch (key) {
    case "pediatric":
      // Swaddled Baby Icon (Matching Image Row 1 Item 1)
      return (
        <G>
          {/* Baby Head */}
          <Circle cx="24" cy="14" r="7" {...strokeProps} />
          {/* Gentle Face Curve */}
          <Path d="M22 14c1 1 3 1 4 0" {...strokeProps} strokeWidth={2} />
          {/* Swaddle Body Envelope */}
          <Path
            d="M17 19c-3 4-3 14 0 19s14 5 14-4c0-7-4-11-7-15"
            {...strokeProps}
          />
          {/* Inner Swaddle Wraps */}
          <Path d="M19 26c3 2 7 2 10-1" {...strokeProps} />
          <Path d="M18 32c3 2 8 2 11-1" {...strokeProps} />
        </G>
      );

    case "ophthalmology":
      // Eye Icon (Matching Image Row 1 Item 2)
      return (
        <G>
          <Path
            d="M6 24C12 14 36 14 42 24C36 34 12 34 6 24Z"
            {...strokeProps}
          />
          <Circle cx="24" cy="24" r="6" {...strokeProps} />
          <Circle cx="24" cy="24" r="2.5" fill={color} />
        </G>
      );

    case "cardiology":
      // Heart with ECG Pulse Line inside (Matching Image Row 1 Item 3)
      return (
        <G>
          <Path
            d="M24 40S9 29 9 17a9 9 0 0 1 15-6.7A9 9 0 0 1 39 17c0 12-15 23-15 23Z"
            {...strokeProps}
          />
          <Path
            d="M14 22h4l2.5-5 3.5 10 3-7 2 2h5"
            {...strokeProps}
            strokeWidth={2.2}
          />
        </G>
      );

    case "dentistry":
      // Tooth Icon (Matching Image Row 1 Item 4)
      return (
        <G>
          <Path
            d="M15 8c-5 0-7 5-7 11 0 8 4 21 8 21s3-8 8-8 4 8 8 8 8-13 8-21c0-6-2-11-7-11-4 0-6 3-9 3s-5-3-9-3Z"
            {...strokeProps}
          />
          <Path d="M20 18c2 3 6 3 8 0" {...strokeProps} strokeWidth={2} />
        </G>
      );

    case "respiratory":
      // Lungs & Trachea Icon (Matching Image Row 1 Item 5 & Row 3 Item 6)
      return (
        <G>
          {/* Trachea */}
          <Path d="M24 6v10m-3-7h6m-6 4h6" {...strokeProps} strokeWidth={2.2} />
          {/* Left Bronchus & Lung */}
          <Path
            d="M24 16c-3 3-5 5-7 5-5 0-9 4-9 11 0 7 4 10 8 10 5 0 8-5 8-12v-14"
            {...strokeProps}
          />
          {/* Right Bronchus & Lung */}
          <Path
            d="M24 16c3 3 5 5 7 5 5 0 9 4 9 11 0 7-4 10-8 10-5 0-8-5-8-12v-14"
            {...strokeProps}
          />
        </G>
      );

    case "general_surgery":
      // Scalpel & Incision Line (Matching Image Row 1 Item 6)
      return (
        <G>
          <Path
            d="M38 10L27 21l-3 7 7-3 11-11c2-2 1-5-1-6s-2 0-3 2Z"
            {...strokeProps}
          />
          <Path d="M28 20l4 4" {...strokeProps} strokeWidth={2} />
          {/* Dashed surgical incision line */}
          <Path
            d="M6 36h20"
            {...strokeProps}
            strokeDasharray="4 3"
            strokeWidth={2.2}
          />
        </G>
      );

    case "endocrinology":
      // Head Profile & Thyroid Gland (Matching Image Row 1 Item 7)
      return (
        <G>
          <Path
            d="M18 10a10 10 0 0 1 18 6c0 4-2 7-4 9v7c0 3-2 5-5 5h-4"
            {...strokeProps}
          />
          <Path
            d="M18 10c-5 0-8 4-8 8 0 3 2 5 2 7l-2 3h6l1 6"
            {...strokeProps}
          />
          {/* Thyroid butterfly gland highlighted */}
          <Path
            d="M21 34c2-1 4-1 6 0m-7 3c1-2 2-3 4-3s3 1 4 3"
            {...strokeProps}
            strokeWidth={3}
          />
        </G>
      );

    case "neurology":
      // Head with Brain Inside (Matching Image Row 2 Item 1)
      return (
        <G>
          {/* Head profile */}
          <Path
            d="M14 38v-4c-4 0-6-3-6-6 0-3 2-5 2-8 0-8 7-14 15-14s15 6 15 14c0 7-4 12-10 14v4"
            {...strokeProps}
          />
          {/* Brain convolutions */}
          <Path
            d="M20 18c2-2 6-2 8 0m-9 5c3-1 6-1 9 1m-7 4c2-1 4-1 6 1"
            {...strokeProps}
            strokeWidth={2}
          />
        </G>
      );

    case "nephrology":
      // Kidneys Pair (Matching Image Row 2 Item 2)
      return (
        <G>
          {/* Left Kidney */}
          <Path
            d="M18 14c-5 0-8 5-8 10s3 10 8 10c3 0 4-3 4-5s-2-3-2-5 2-3 2-5-1-5-4-5Z"
            {...strokeProps}
          />
          {/* Right Kidney */}
          <Path
            d="M30 14c5 0 8 5 8 10s-3 10-8 10c-3 0-4-3-4-5s2-3 2-5-2-3-2-5 1-5 4-5Z"
            {...strokeProps}
          />
          {/* Ureters */}
          <Path d="M19 29c2 5 4 10 5 13m5-13c-2 5-4 10-5 13" {...strokeProps} />
        </G>
      );

    case "audiology":
      // Ear with Sound Waves (Matching Image Row 2 Item 3)
      return (
        <G>
          <Path
            d="M17 12c-5 0-9 4-9 10 0 8 5 12 7 14s4 4 4 6c0 2-2 3-4 3"
            {...strokeProps}
          />
          <Path
            d="M14 22c2-2 4-2 5 0s0 5-2 6"
            {...strokeProps}
            strokeWidth={2}
          />
          {/* Sound waves */}
          <Path d="M26 16c4 3 4 11 0 14" {...strokeProps} />
          <Path d="M32 12c7 6 7 18 0 22" {...strokeProps} />
          <Path d="M38 8c10 9 10 25 0 30" {...strokeProps} strokeWidth={2} />
        </G>
      );

    case "ent":
      // Nose and Mouth Profile (Matching Image Row 2 Item 4)
      return (
        <G>
          <Path
            d="M24 8v16l7 8c2 2 1 4-2 4h-5c-2 0-3-1-3-3v-2"
            {...strokeProps}
          />
          <Path d="M21 34c3 3 7 3 10 0" {...strokeProps} strokeWidth={2.2} />
        </G>
      );

    case "dermatology":
      // Face Profile with Skin Stippling (Matching Image Row 2 Item 5)
      return (
        <G>
          <Path
            d="M28 8c-9 0-16 7-16 16 0 7 4 12 10 14l2 4h4"
            {...strokeProps}
          />
          <Path d="M24 18c0 3 2 4 4 4" {...strokeProps} strokeWidth={2} />
          {/* Dermatological spots */}
          <Circle cx="28" cy="24" r="1.5" fill={color} />
          <Circle cx="32" cy="27" r="1.5" fill={color} />
          <Circle cx="26" cy="29" r="1.5" fill={color} />
          <Circle cx="30" cy="32" r="1.5" fill={color} />
        </G>
      );

    case "infertility":
      // Fertilization / Reproductive Cell (Matching Image Row 2 Item 6)
      return (
        <G>
          <Circle cx="24" cy="24" r="15" {...strokeProps} />
          <Path d="M14 34L34 14" {...strokeProps} />
          <Circle cx="19" cy="19" r="3" {...strokeProps} strokeWidth={2} />
          <Path d="M27 27c3 3 5 5 7 7" {...strokeProps} strokeWidth={2} />
        </G>
      );

    case "oncology":
      // Cancer Cells / Microscopic Structure (Matching Image Row 2 Item 7)
      return (
        <G>
          <Circle cx="24" cy="24" r="15" {...strokeProps} />
          <Circle cx="24" cy="24" r="4" {...strokeProps} />
          <Circle cx="18" cy="19" r="2.5" {...strokeProps} strokeWidth={2} />
          <Circle cx="29" cy="19" r="2.5" {...strokeProps} strokeWidth={2} />
          <Circle cx="20" cy="29" r="2.5" {...strokeProps} strokeWidth={2} />
          <Circle cx="29" cy="28" r="2" {...strokeProps} strokeWidth={2} />
        </G>
      );

    case "neurosurgery":
      // Brain Anatomy (Matching Image Row 3 Item 1)
      return (
        <G>
          <Path
            d="M24 10c-8 0-14 5-14 13 0 5 3 9 7 11 2 1 4 4 7 4s5-3 7-4c4-2 7-6 7-11 0-8-6-13-14-13Z"
            {...strokeProps}
          />
          <Path d="M24 10v28" {...strokeProps} strokeWidth={2} />
          <Path
            d="M17 18c3 2 4 4 2 7m10-7c-3 2-4 4-2 7m-11 3c2 2 4 2 6 0m2 0c2 2 4 2 6 0"
            {...strokeProps}
            strokeWidth={2}
          />
        </G>
      );

    case "gynecology":
      // Fetus / Obstetrics & Gynecology (Matching Image Row 3 Item 2)
      return (
        <G>
          {/* Uterus Contour */}
          <Path
            d="M14 12c-4 4-5 12-3 18 3 8 13 12 19 8s9-11 6-18c-2-5-6-8-11-8"
            {...strokeProps}
          />
          {/* Developing Fetus */}
          <Circle cx="26" cy="20" r="4.5" {...strokeProps} strokeWidth={2} />
          <Path
            d="M24 24c-3 3-3 8 0 10 3 2 7 1 8-3"
            {...strokeProps}
            strokeWidth={2}
          />
        </G>
      );

    case "urology":
      // Bladder & Urinary Tract (Matching Image Row 3 Item 3)
      return (
        <G>
          {/* Ureters input */}
          <Path d="M16 8v6m16-6v6" {...strokeProps} />
          {/* Bladder */}
          <Path
            d="M12 16c0 10 7 18 12 20 5-2 12-10 12-20-4-2-20-2-24 0Z"
            {...strokeProps}
          />
          {/* Urethra */}
          <Path d="M24 36v6" {...strokeProps} strokeWidth={3} />
        </G>
      );

    case "obesity":
      // Torso & Waistline Arrows (Matching Image Row 3 Item 4)
      return (
        <G>
          {/* Body Torso */}
          <Path
            d="M14 10c4 6 2 12-1 16-3 4-1 14 3 16m14-32c-4 6-2 12 1 16 3 4 1 14-3 16"
            {...strokeProps}
          />
          {/* Inward compression arrows */}
          <Path d="M8 24h6m-3-3l3 3-3 3" {...strokeProps} strokeWidth={2.2} />
          <Path d="M40 24h-6m3-3l-3 3 3 3" {...strokeProps} strokeWidth={2.2} />
        </G>
      );

    case "nutrition":
      // Dietitian Scale (Matching Image Row 3 Item 5)
      return (
        <G>
          <Rect
            x="10"
            y="10"
            width="28"
            height="28"
            rx="6"
            {...strokeProps}
          />
          <Circle cx="24" cy="18" r="5" {...strokeProps} strokeWidth={2} />
          <Line x1="24" y1="18" x2="26" y2="16" {...strokeProps} strokeWidth={2} />
          <Path d="M16 28h16" {...strokeProps} strokeWidth={2} />
        </G>
      );

    case "hepatology":
      // Liver Organ (Matching Image Row 4 Item 1)
      return (
        <G>
          <Path
            d="M10 24c0-8 6-12 16-12 8 0 14 4 14 10 0 8-12 16-20 16-6 0-10-6-10-14Z"
            {...strokeProps}
          />
          <Path d="M22 14c2 6 4 12 5 18" {...strokeProps} strokeWidth={2} />
        </G>
      );

    case "hematology":
      // Blood Drops (Matching Image Row 4 Item 2)
      return (
        <G>
          {/* Top Drop */}
          <Path
            d="M24 8c-3 4-5 7-5 10a5 5 0 0 0 10 0c0-3-2-6-5-10Z"
            {...strokeProps}
          />
          {/* Bottom Left Drop */}
          <Path
            d="M16 22c-3 4-4 6-4 9a4 4 0 0 0 8 0c0-3-1-5-4-9Z"
            {...strokeProps}
          />
          {/* Bottom Right Drop */}
          <Path
            d="M32 22c-3 4-4 6-4 9a4 4 0 0 0 8 0c0-3-1-5-4-9Z"
            {...strokeProps}
          />
        </G>
      );

    case "internal":
      // Stomach Anatomy (Matching Image Row 4 Item 3)
      return (
        <G>
          {/* Esophagus */}
          <Path d="M21 8v6" {...strokeProps} strokeWidth={2.5} />
          {/* Stomach J-shape */}
          <Path
            d="M21 14c-6 2-11 8-11 15 0 8 7 13 14 13s14-5 14-14c0-6-4-10-10-10-3 0-5 2-7 2"
            {...strokeProps}
          />
          {/* Duodenum */}
          <Path d="M36 28c3 2 4 6 2 9" {...strokeProps} strokeWidth={2.2} />
        </G>
      );

    case "orthopedics":
      // Joint / Bone Articulation (Matching Image Row 4 Item 4 & 5)
      return (
        <G>
          {/* Femur Bone Top */}
          <Path
            d="M20 8c-3 0-5 2-5 5 0 2 2 4 4 5l2 6h6l2-6c2-1 4-3 4-5 0-3-2-5-5-5-2 0-3 1-4 2-1-1-2-2-4-2Z"
            {...strokeProps}
          />
          {/* Tibia Bone Bottom */}
          <Path
            d="M21 28l-2 6c-2 1-4 3-4 5 0 3 2 5 5 5 2 0 3-1 4-2 1 1 2 2 4 2 3 0 5-2 5-5 0-2-2-4-4-5l-2-6h-6Z"
            {...strokeProps}
          />
          {/* Joint Gap */}
          <Circle cx="24" cy="26" r="1.5" fill={color} />
        </G>
      );

    case "andrology":
      // Male Symbol (Matching Image Row 4 Item 7)
      return (
        <G>
          <Circle cx="20" cy="28" r="10" {...strokeProps} />
          <Path d="M27 21L38 10m0 0h-7m7 0v7" {...strokeProps} strokeWidth={2.5} />
        </G>
      );

    default:
      // General Stethoscope
      return (
        <G>
          <Path
            d="M14 10v12a10 10 0 0 0 20 0V10m-20 0h-3m23 0h3"
            {...strokeProps}
          />
          <Path d="M24 32v4a6 6 0 0 0 12 0v-2" {...strokeProps} />
          <Circle cx="36" cy="34" r="3" {...strokeProps} fill={color} />
        </G>
      );
  }
}
