import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import React from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";

import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { normalizeAvatarValue } from "@/src/lib/avatar/avatarValidation";
import type { AvatarSize, AvatarValue } from "@/src/lib/avatar/avatar.types";

/**
 * Avatar — the ONE canonical avatar component (P6 §13/§14/§37/§38).
 *
 * Rendering order: photo (legacy `profile_picture_url`) → curated icon on its
 * curated color → initials → the theme's quiet default. Every layer is
 * deterministic and offline; nothing here ever hits the network for rendering.
 *
 * Contracts it composes (never re-implements):
 *  - tokens only: sizes/radius/borders/colors from the theme (P0) — the
 *    senior preset scales type and touch targets automatically;
 *  - accessibility: decorative by default (P4 §10); give `label` to make it
 *    announce itself, `onPress` to make it a real button with the 44 target;
 *  - fallback: a malformed/unknown value degrades through
 *    `normalizeAvatarValue` — a bad server record can never crash a screen.
 */

const SIZE_TOKEN: Record<AvatarSize, number> = {
  xs: 24,
  sm: 32,
  md: 40,
  lg: 64,
  xl: 104,
};

type AvatarProps = {
  /** The canonical value; `null` = no avatar chosen (deterministic default). */
  value: AvatarValue | null;
  /** Display name — feeds the initials fallback and the default a11y label. */
  fallbackName?: string;
  /** Legacy photo (already supported by the backend person records). */
  photoUrl?: string | null;
  /** `true` for the account owner: the icon-only fallback becomes `User`. */
  isSelf?: boolean;
  size?: AvatarSize;
  /**
   * Informative avatar: passes an accessibility label («آواتار علی»).
   * Omitted → decorative and silent to screen readers.
   */
  label?: string;
  onPress?: () => void;
  /** Picker/selection state — an action-colored ring, never color-only
   * (the ring sits on a neutral outline, and the picker cell also sets
   * accessibilitySelected). */
  selected?: boolean;
  disabled?: boolean;
  testID?: string;
};

export function initialsOf(name: string | undefined): string {
  const trimmed = (name ?? "").trim();
  if (!trimmed) return "؟";
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]}${parts[1][0]}`;
}

function useStyles(theme: AppTheme) {
  return StyleSheet.create({
    base: {
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      overflow: "hidden",
      backgroundColor: theme.colors.background.secondary,
    },
    selected: {
      borderColor: theme.colors.action.primary,
      borderWidth: 2,
    },
    photo: { width: "100%", height: "100%" },
  });
}

export function Avatar({
  value,
  fallbackName,
  photoUrl,
  isSelf = false,
  size = "md",
  label,
  onPress,
  selected = false,
  disabled = false,
  testID,
}: AvatarProps) {
  const theme = useAppTheme();
  const styles = useStyles(theme);

  const pixel = SIZE_TOKEN[size];
  // Safe read: unknown server icon/color degrade to null → theme fallback.
  const safe = normalizeAvatarValue(value);

  const background = safe?.color ?? theme.colors.background.secondary;
  // An icon renders only when the value HAS one — the "no avatar" state is
  // initials on the quiet surface (the hub's pinned visual contract), never
  // a surprise glyph. `isSelf` remains part of the API for callers that want
  // to special-case the account owner, and for the future deterministic
  // default, but it does not silently inject an icon here.
  const icon: IconName | null = safe?.icon ?? null;
  const iconColor = safe?.color ? theme.colors.text.inverse : theme.colors.text.secondary;
  const iconSize = Math.round(pixel / 2.2);

  const body = (
    <View
      style={[
        styles.base,
        {
          width: pixel,
          height: pixel,
          backgroundColor: background,
        },
        selected ? styles.selected : null,
      ]}
      testID={testID}
    >
      {photoUrl ? (
        <Image source={{ uri: photoUrl }} style={styles.photo} />
      ) : icon ? (
        <AppIcon name={icon} size={iconSize} color={iconColor} />
      ) : (
        <AppText
          variant={size === "xs" || size === "sm" ? "labelSm" : "labelMd"}
          color={safe?.color ? "inverse" : "secondary"}
          numberOfLines={1}
        >
          {initialsOf(fallbackName)}
        </AppText>
      )}
    </View>
  );

  if (!onPress) {
    // Decorative by default; informative only when the caller names it.
    return label ? (
      <View accessibilityLabel={label} accessible>
        {body}
      </View>
    ) : (
      body
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label ?? "آواتار"}
      accessibilityState={{ disabled: disabled || undefined, selected: selected || undefined }}
      // §29 — the visible cell may be compact; the target never is.
      style={{
        minWidth: theme.accessibility.touchTarget,
        minHeight: theme.accessibility.touchTarget,
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.5 : 1,
      }}
      hitSlop={4}
    >
      {body}
    </Pressable>
  );
}
