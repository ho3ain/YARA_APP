/**
 * Illustration scenes (P3-18) — one calm geometric language.
 *
 * Every scene is an inline-SVG React component composed from the same
 * vocabulary: one large soft fill (action.primarySoft), one accent stroke
 * (action.primary), a supporting neutral (border.default / secondary text),
 * and — only where the STATE carries meaning — a status color (success/
 * warning). No scene carries text; no scene encodes meaning by color alone.
 *
 * Colors arrive from the theme → Light/Dark adaptation is automatic and no
 * raw hex lives here (lint:ui `hex` rule). Scenes are RTL-neutral by design
 * (centered compositions, no directional arrows).
 */

import React from "react";
import Svg, { Circle, Path, Rect, Line, G } from "react-native-svg";

import { useAppTheme } from "@/src/theme/useAppTheme";

export type IllustrationScene =
  | "welcome"
  | "reminder"
  | "connect"
  | "planEmpty"
  | "history"
  | "allDone"
  | "noData"
  | "offline"
  | "errorState"
  | "medication"
  | "measurement"
  | "progress"
  | "support";

type SceneProps = {
  size: number;
};

/** Shared palette read from the current theme (P3-18 §8.4 — no raw hex). */
function usePalette() {
  const theme = useAppTheme();
  return {
    soft: theme.colors.action.primarySoft,
    accent: theme.colors.action.primary,
    neutral: theme.colors.border.strong,
    faint: theme.colors.background.secondary,
    success: theme.colors.status.success,
    warning: theme.colors.status.warning,
  };
}

function Welcome({ size }: SceneProps) {
  const p = usePalette();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Circle cx={60} cy={60} r={44} fill={p.soft} />
      <Path
        d="M42 52c-5 4-5 12-1 17 6 8 18 15 19 15s13-7 19-15c4-5 4-13-1-17-6-4-13-2-16 3l-2 3-2-3c-3-5-10-7-16-3Z"
        fill={p.accent}
        opacity={0.85}
      />
      <Circle cx={88} cy={34} r={7} fill={p.neutral} opacity={0.5} />
      <Circle cx={30} cy={88} r={4} fill={p.neutral} opacity={0.4} />
    </Svg>
  );
}

function Reminder({ size }: SceneProps) {
  const p = usePalette();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Circle cx={60} cy={62} r={42} fill={p.soft} />
      <Path
        d="M60 34a18 18 0 0 1 18 18v10l5 9a2 2 0 0 1-1.7 3H38.7a2 2 0 0 1-1.7-3l5-9V52a18 18 0 0 1 18-18Z"
        fill={p.accent}
        opacity={0.9}
      />
      <Path d="M54 78a6 6 0 0 0 12 0" stroke={p.accent} strokeWidth={4} strokeLinecap="round" />
      <Line x1={88} y1={30} x2={94} y2={36} stroke={p.warning} strokeWidth={4} strokeLinecap="round" />
      <Line x1={94} y1={30} x2={88} y2={36} stroke={p.warning} strokeWidth={4} strokeLinecap="round" />
      <Circle cx={28} cy={40} r={4} fill={p.neutral} opacity={0.5} />
    </Svg>
  );
}

function Connect({ size }: SceneProps) {
  const p = usePalette();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Circle cx={44} cy={48} r={20} fill={p.soft} />
      <Circle cx={44} cy={44} r={9} fill={p.accent} opacity={0.85} />
      <Path d="M30 66c3-7 9-10 14-10s11 3 14 10" fill={p.accent} opacity={0.55} />
      <Circle cx={80} cy={54} r={16} fill={p.faint} />
      <Circle cx={80} cy={50} r={7} fill={p.neutral} opacity={0.7} />
      <Path d="M68 70c2.5-6 7.5-8.5 12-8.5s9.5 2.5 12 8.5" fill={p.neutral} opacity={0.55} />
      <Path d="M64 88c8 5 24 5 32-4" stroke={p.accent} strokeWidth={3.5} strokeLinecap="round" opacity={0.6} />
    </Svg>
  );
}

function PlanEmpty({ size }: SceneProps) {
  const p = usePalette();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Rect x={26} y={30} width={68} height={62} rx={12} fill={p.soft} />
      <Rect x={26} y={30} width={68} height={16} rx={8} fill={p.accent} opacity={0.75} />
      <Line x1={40} y1={24} x2={40} y2={34} stroke={p.accent} strokeWidth={4} strokeLinecap="round" />
      <Line x1={80} y1={24} x2={80} y2={34} stroke={p.accent} strokeWidth={4} strokeLinecap="round" />
      <Rect x={40} y={58} width={18} height={10} rx={3} fill={p.neutral} opacity={0.35} />
      <Rect x={64} y={58} width={18} height={10} rx={3} fill={p.neutral} opacity={0.35} />
      <Rect x={40} y={74} width={18} height={10} rx={3} fill={p.neutral} opacity={0.35} />
      <Rect x={64} y={74} width={18} height={10} rx={3} fill={p.neutral} opacity={0.2} />
    </Svg>
  );
}

function History({ size }: SceneProps) {
  const p = usePalette();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Circle cx={60} cy={62} r={42} fill={p.soft} />
      <Circle cx={60} cy={62} r={26} fill={p.accent} opacity={0.12} />
      <Circle cx={60} cy={62} r={26} stroke={p.accent} strokeWidth={4} opacity={0.8} />
      <Path d="M60 48v15l10 6" stroke={p.accent} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={60} cy={62} r={3.5} fill={p.accent} />
    </Svg>
  );
}

function AllDone({ size }: SceneProps) {
  const p = usePalette();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Circle cx={60} cy={60} r={42} fill={p.soft} />
      <Circle cx={60} cy={60} r={26} fill={p.success} opacity={0.18} />
      <Circle cx={60} cy={60} r={22} stroke={p.success} strokeWidth={4} opacity={0.85} />
      <Path d="M49 61l8 8 15-17" stroke={p.success} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={92} cy={32} r={4} fill={p.neutral} opacity={0.5} />
      <Circle cx={28} cy={86} r={3} fill={p.neutral} opacity={0.4} />
    </Svg>
  );
}

function NoData({ size }: SceneProps) {
  const p = usePalette();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Rect x={24} y={34} width={72} height={56} rx={12} fill={p.soft} />
      <Line x1={38} y1={78} x2={38} y2={62} stroke={p.neutral} strokeWidth={6} strokeLinecap="round" opacity={0.45} />
      <Line x1={54} y1={78} x2={54} y2={54} stroke={p.neutral} strokeWidth={6} strokeLinecap="round" opacity={0.3} />
      <Line x1={70} y1={78} x2={70} y2={64} stroke={p.neutral} strokeWidth={6} strokeLinecap="round" opacity={0.45} />
      <Line x1={86} y1={78} x2={86} y2={58} stroke={p.neutral} strokeWidth={6} strokeLinecap="round" opacity={0.3} />
      <Line x1={34} y1={46} x2={86} y2={46} stroke={p.accent} strokeWidth={3.5} strokeLinecap="round" opacity={0.55} />
    </Svg>
  );
}

function Offline({ size }: SceneProps) {
  const p = usePalette();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Circle cx={60} cy={60} r={42} fill={p.soft} />
      <Path
        d="M42 68a12 12 0 0 1 2-23.8A16 16 0 0 1 74 48a11 11 0 0 1 5 20.6"
        fill={p.accent}
        opacity={0.7}
      />
      <Line x1={36} y1={86} x2={84} y2={40} stroke={p.warning} strokeWidth={5} strokeLinecap="round" />
    </Svg>
  );
}

function ErrorState({ size }: SceneProps) {
  const p = usePalette();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Circle cx={60} cy={60} r={42} fill={p.soft} />
      <Circle cx={60} cy={60} r={24} stroke={p.warning} strokeWidth={4} opacity={0.85} />
      <Line x1={60} y1={46} x2={60} y2={63} stroke={p.warning} strokeWidth={5} strokeLinecap="round" />
      <Circle cx={60} cy={73} r={3} fill={p.warning} />
    </Svg>
  );
}

function Medication({ size }: SceneProps) {
  const p = usePalette();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Circle cx={60} cy={60} r={42} fill={p.soft} />
      <G transform="rotate(-35 60 60)">
        <Rect x={38} y={48} width={44} height={24} rx={12} fill={p.accent} opacity={0.85} />
        <Rect x={38} y={48} width={22} height={24} rx={11} fill={p.neutral} opacity={0.45} />
      </G>
      <Circle cx={86} cy={36} r={4} fill={p.neutral} opacity={0.5} />
      <Circle cx={32} cy={86} r={3} fill={p.neutral} opacity={0.4} />
    </Svg>
  );
}

function Measurement({ size }: SceneProps) {
  const p = usePalette();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Circle cx={60} cy={60} r={42} fill={p.soft} />
      <Path d="M60 38c10 12 16 20 16 28a16 16 0 1 1-32 0c0-8 6-16 16-28Z" fill={p.accent} opacity={0.8} />
      <Circle cx={54} cy={64} r={4.5} fill={p.accent} opacity={0.5} />
      <Path d="M44 78a20 20 0 0 0 20 8" stroke={p.neutral} strokeWidth={3.5} strokeLinecap="round" opacity={0.5} />
    </Svg>
  );
}

function Progress({ size }: SceneProps) {
  const p = usePalette();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Rect x={24} y={34} width={72} height={56} rx={12} fill={p.soft} />
      <Path d="M36 76l14-14 10 8 18-20" stroke={p.accent} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={78} cy={50} r={5} fill={p.accent} />
      <Line x1={36} y1={84} x2={84} y2={84} stroke={p.neutral} strokeWidth={3.5} strokeLinecap="round" opacity={0.4} />
    </Svg>
  );
}

function Support({ size }: SceneProps) {
  const p = usePalette();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Circle cx={60} cy={60} r={42} fill={p.soft} />
      <Path
        d="M42 42h36a8 8 0 0 1 8 8v16a8 8 0 0 1-8 8H56l-12 10V42Z"
        fill={p.accent}
        opacity={0.85}
      />
      <Circle cx={52} cy={58} r={3.5} fill={p.accent} opacity={0.5} />
      <Circle cx={62} cy={58} r={3.5} fill={p.accent} opacity={0.5} />
      <Circle cx={72} cy={58} r={3.5} fill={p.accent} opacity={0.5} />
    </Svg>
  );
}

const SCENES: Record<IllustrationScene, React.ComponentType<SceneProps>> = {
  welcome: Welcome,
  reminder: Reminder,
  connect: Connect,
  planEmpty: PlanEmpty,
  history: History,
  allDone: AllDone,
  noData: NoData,
  offline: Offline,
  errorState: ErrorState,
  medication: Medication,
  measurement: Measurement,
  progress: Progress,
  support: Support,
};

export { SCENES };
