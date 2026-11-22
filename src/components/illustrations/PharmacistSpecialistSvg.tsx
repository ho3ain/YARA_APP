import React from "react";
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

type Props = {
  size?: number;
  width?: number | string;
  height?: number | string;
};

/**
 * Pharmacist Specialist Vector Illustration
 * Follows YARA design system: Clinical Teal, clean geometry, friendly medical avatar.
 * Matches exact geometry, stroke weights, and palette with DoctorSpecialistSvg.
 */
export function PharmacistSpecialistSvg({ size = 110, width, height }: Props) {
  const w = width ?? size;
  const h = height ?? size;

  return (
    <Svg
      width={w}
      height={h}
      viewBox="0 0 200 200"
      fill="none"
      accessibilityRole="image"
      accessibilityLabel="آیکون اختصاصی خدمات داروساز"
    >
      <Defs>
        <LinearGradient id="pharmBgGrad" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#E6F7F5" />
          <Stop offset="100%" stopColor="#CCFBF1" />
        </LinearGradient>
        <LinearGradient id="pharmTealGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#00A389" />
          <Stop offset="100%" stopColor="#0D9488" />
        </LinearGradient>
        <LinearGradient id="pharmSkinGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#FCD34D" />
          <Stop offset="100%" stopColor="#F59E0B" />
        </LinearGradient>
        <LinearGradient id="pharmHairGrad" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#64748B" />
          <Stop offset="100%" stopColor="#334155" />
        </LinearGradient>
        <LinearGradient id="pharmPillGrad" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#00A389" />
          <Stop offset="100%" stopColor="#06B6D4" />
        </LinearGradient>
      </Defs>

      {/* Background Soft Aura Circle */}
      <Circle cx="100" cy="100" r="92" fill="url(#pharmBgGrad)" />
      <Circle
        cx="100"
        cy="100"
        r="91"
        stroke="#99F6E4"
        strokeWidth="2"
        strokeDasharray="4 4"
      />

      {/* Decorative Sparkles / Floating cross */}
      <Path
        d="M25 42H35M30 37V47"
        stroke="#0D9488"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <Circle cx="168" cy="65" r="4" fill="#14B8A6" opacity={0.6} />
      <Circle cx="30" cy="135" r="3.5" fill="#0D9488" opacity={0.5} />

      {/* Body / Shoulders Container */}
      <G>
        {/* Inner Teal Shirt */}
        <Path
          d="M78 140L100 162L122 140V195H78V140Z"
          fill="url(#pharmTealGrad)"
        />

        {/* Lab Coat / Outer Shoulders */}
        <Path
          d="M42 195C42 158 64 140 78 135L90 195H42Z"
          fill="#FFFFFF"
          stroke="#0F172A"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <Path
          d="M158 195C158 158 136 140 122 135L110 195H158Z"
          fill="#FFFFFF"
          stroke="#0F172A"
          strokeWidth="4"
          strokeLinejoin="round"
        />

        {/* Lab Coat Lapels */}
        <Path
          d="M78 135L96 172L74 195"
          stroke="#0F172A"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="#F8FAFC"
        />
        <Path
          d="M122 135L104 172L126 195"
          stroke="#0F172A"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="#F8FAFC"
        />

        {/* Pharmacist Pharmacy Cross Badge on Left Lapel */}
        <Circle cx="64" cy="164" r="10" fill="#0D9488" stroke="#0F172A" strokeWidth="2.5" />
        <Path
          d="M64 158V170M58 164H70"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Neck */}
        <Path
          d="M86 115V145C86 152 92 158 100 158C108 158 114 152 114 145V115H86Z"
          fill="#FBBF24"
          stroke="#0F172A"
          strokeWidth="4"
        />

        {/* Hair - Back layer */}
        <Path
          d="M60 76C60 48 78 36 100 36C122 36 140 48 140 76C140 102 135 125 130 135C125 125 125 110 125 110C125 110 75 110 75 110C75 110 75 125 70 135C65 125 60 102 60 76Z"
          fill="url(#pharmHairGrad)"
          stroke="#0F172A"
          strokeWidth="4"
          strokeLinejoin="round"
        />

        {/* Head / Face */}
        <Path
          d="M70 76C70 54 82 44 100 44C118 44 130 54 130 76C130 98 116 118 100 118C84 118 70 98 70 76Z"
          fill="#FCD34D"
          stroke="#0F172A"
          strokeWidth="4"
        />

        {/* Hair - Front bangs & styling */}
        <Path
          d="M68 66C72 50 84 40 100 40C116 40 128 50 132 66C124 54 112 50 100 52C88 50 76 54 68 66Z"
          fill="url(#pharmHairGrad)"
          stroke="#0F172A"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />

        {/* Floating Capsule / Pill symbol on Right side */}
        <G transform="translate(138, 148) rotate(-25)">
          <Rect
            x="0"
            y="0"
            width="24"
            height="12"
            rx="6"
            fill="#FFFFFF"
            stroke="#0F172A"
            strokeWidth="3"
          />
          <Path
            d="M0 0H12V12H0C-3.3 12 -6 9.3 -6 6C-6 2.7 -3.3 0 0 0Z"
            fill="url(#pharmPillGrad)"
          />
          <Path
            d="M12 0V12"
            stroke="#0F172A"
            strokeWidth="2.5"
          />
        </G>
      </G>
    </Svg>
  );
}
