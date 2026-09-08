import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { ActivityIndicator } from "react-native";

/**
 * Spinner — the canonical inline loading indicator (Phase 2).
 *
 * The themed wrapper around RN `ActivityIndicator`: application screens use
 * this instead of instantiating `ActivityIndicator` directly so size and color
 * come from the design tokens (action.primary) in one place. Page-level
 * loading belongs to `LoadingState`; button loading is built into `Button`;
 * skeleton loading is the per-feature static-ghost convention.
 *
 * Raw `ActivityIndicator` is allowed only inside canonical loading
 * primitives (`Spinner`, `LoadingState`, `Button`) — enforced by the UI
 * guardrail script.
 */
export function Spinner({
  size = "small",
  color,
}: {
  /** `small` for inline/row loading, `large` for page-section loading. */
  size?: "small" | "large";
  /** Token override (e.g. `theme.colors.text.inverse` on tinted surfaces). */
  color?: string;
}) {
  const theme = useAppTheme();

  return (
    <ActivityIndicator
      size={size}
      color={color ?? theme.colors.action.primary}
    />
  );
}
