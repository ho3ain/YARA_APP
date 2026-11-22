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
 * Doctor Specialist Vector Illustration
 * Follows YARA design system: Clinical Teal, clean geometry, friendly medical avatar.
 */
export function DoctorSpecialistSvg({ size = 110, width, height }: Props) {
  const w = width ?? size;
  const h = height ?? size;

  return (
    <Svg
      width={w}
      height={h}
      viewBox="0 0 200 200"
      fill="none"
      accessibilityRole="image"
      accessibilityLabel="آیکون اختصاصی خدمات پزشک"
    >
      <Defs>
        <LinearGradient id="docBgGrad" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#E6F7F5" />
          <Stop offset="100%" stopColor="#CCFBF1" />
        </LinearGradient>
        <LinearGradient id="docTealGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#00A389" />
          <Stop offset="100%" stopColor="#0D9488" />
        </LinearGradient>
        <LinearGradient id="docSkinGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#FCD34D" />
          <Stop offset="100%" stopColor="#F59E0B" />
        </LinearGradient>
        <LinearGradient id="docHairGrad" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#94A3B8" />
          <Stop offset="100%" stopColor="#64748B" />
        </LinearGradient>
      </Defs>

      {/* Background Soft Aura Circle */}
      <Circle cx="100" cy="100" r="92" fill="url(#docBgGrad)" />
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
        d="M165 42H175M170 37V47"
        stroke="#0D9488"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <Circle cx="32" cy="70" r="4" fill="#14B8A6" opacity={0.6} />
      <Circle cx="170" cy="135" r="3.5" fill="#0D9488" opacity={0.5} />

      {/* Body / Shoulders Container */}
      <G>
        {/* Inner Teal Shirt */}
        <Path
          d="M78 140L100 162L122 140V195H78V140Z"
          fill="url(#docTealGrad)"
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

        {/* Neck */}
        <Path
          d="M86 115V145C86 152 92 158 100 158C108 158 114 152 114 145V115H86Z"
          fill="#FBBF24"
          stroke="#0F172A"
          strokeWidth="4"
        />

        {/* Head / Face */}
        <Path
          d="M68 76C68 52 82 40 100 40C118 40 132 52 132 76C132 100 118 122 100 122C82 122 68 100 68 76Z"
          fill="#FCD34D"
          stroke="#0F172A"
          strokeWidth="4"
        />

        {/* Hair */}
        <Path
          d="M68 72C66 60 72 40 100 40C124 40 133 54 133 70C127 60 118 54 104 54C86 54 78 64 68 72Z"
          fill="url(#docHairGrad)"
          stroke="#0F172A"
          strokeWidth="4"
          strokeLinejoin="round"
        />

        {/* Ears */}
        <Path
          d="M68 74C64 74 62 78 62 82C62 86 65 89 68 89"
          stroke="#0F172A"
          strokeWidth="4"
          strokeLinecap="round"
          fill="#FCD34D"
        />
        <Path
          d="M132 74C136 74 138 78 138 82C138 86 135 89 132 89"
          stroke="#0F172A"
          strokeWidth="4"
          strokeLinecap="round"
          fill="#FCD34D"
        />

        {/* Stethoscope */}
        {/* Left Tube */}
        <Path
          d="M72 132C66 142 64 155 64 168C64 175 70 180 76 180C82 180 86 175 86 168V145"
          stroke="#0F172A"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Stethoscope Chest Piece / Bell */}
        <Circle cx="76" cy="174" r="8" fill="#334155" stroke="#0F172A" strokeWidth="3" />
        <Circle cx="76" cy="174" r="3" fill="#38BDF8" />

        {/* Right Tube */}
        <Path
          d="M128 132C134 142 136 155 136 166C136 174 142 180 148 178C154 176 156 168 154 158"
          stroke="#0F172A"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </G>
    </Svg>
  );
}
