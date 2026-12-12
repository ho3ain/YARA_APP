/**
 * ConnectionVisual — the one replaceable visual slot of the connection flow.
 *
 * WHY THIS EXISTS (Prompt 11, "Custom connection animations"):
 * Each major connection scenario (caregiver / doctor / pharmacy / generic)
 * should be able to carry its own dedicated visual without the connection
 * screens ever being rewritten. Nothing here is coupled to business logic:
 * screens pass a connection type + a state and render whatever this returns.
 *
 * REPLACE CONTRACT
 * Today it renders a calm theme-token medallion (icon + optional state),
 * because no final animation assets exist yet — a decorative placeholder
 * animation would be noise, not information. Later, an asset (Lottie, image)
 * lands by either:
 *   1. passing `override` from a call site that owns the asset, or
 *   2. editing `TYPE_VISUALS` / the render body here — one file, no flow rewrites.
 *
 * Correctness never depends on this component: screens must remain fully
 * usable if it renders nothing.
 */

import React from "react";
import { StyleSheet, View } from "react-native";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { ConnectionType } from "../constants/connectionTypes";

/** The state a connection flow can be in. Only contract-real states map in. */
export type ConnectionVisualState =
  | "pending" // request created, awaiting the counterpart
  | "accepted" // request accepted → connection active
  | "connected" // established connection
  | "rejected"
  | "revoked"
  | "expired"
  | "failed"
  | "generic";

/**
 * Per-type iconography. Adding a future connection type = one registry entry
 * (plus the shared backend enum) — no screen changes.
 */
export const TYPE_VISUALS: Record<ConnectionType, { icon: IconName }> = {
  caregiver: { icon: "HeartHandshake" },
  doctor: { icon: "Stethoscope" },
  pharmacy: { icon: "Pill" },
  family_member: { icon: "UserRound" },
  clinic: { icon: "Building2" },
  treatment_team: { icon: "Users" },
};

type Props = {
  type: ConnectionType;
  state?: ConnectionVisualState;
  size?: "md" | "lg";
  /**
   * Asset override slot: when a scenario ships its final visual, it is passed
   * here and replaces the medallion entirely.
   */
  override?: React.ReactNode;
};

export function ConnectionVisual({ type, state = "generic", size = "lg", override }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme, size);

  if (override) {
    return <>{override}</>;
  }

  const visual = TYPE_VISUALS[type] ?? TYPE_VISUALS.caregiver;
  const stateColor =
    state === "accepted" || state === "connected"
      ? theme.colors.status.success
      : state === "rejected" || state === "revoked" || state === "failed" || state === "expired"
        ? theme.colors.status.error
        : theme.colors.action.primary;

  return (
    <View
      style={[styles.medallion, state !== "generic" && styles.ring, { borderColor: stateColor }]}
      accessibilityElementsHidden={true}
      importantForAccessibility="no-hide-descendants"
    >
      <AppIcon name={visual.icon} size={size === "lg" ? 40 : 26} color={theme.colors.action.primary} />
    </View>
  );
}

/** Persian caption for a connection state — the one place these words live. */
export function connectionStateLabel(state: ConnectionVisualState): string | null {
  switch (state) {
    case "pending":
      return "در انتظار تأیید";
    case "accepted":
    case "connected":
      return "دسترسی فعال است";
    case "rejected":
      return "رد شده";
    case "revoked":
      return "دسترسی لغو شده است";
    case "expired":
      return "مدت دسترسی به پایان رسیده است";
    case "failed":
      return "ناموفق";
    default:
      return null;
  }
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>, size: "md" | "lg") =>
  StyleSheet.create({
    medallion: {
      width: size === "lg" ? 96 : 64,
      height: size === "lg" ? 96 : 64,
      borderRadius: size === "lg" ? 48 : 32,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
      alignSelf: "center",
    },
    ring: {
      borderWidth: 2,
    },
  });
