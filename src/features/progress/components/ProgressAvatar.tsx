import { Avatar } from "@/src/components/avatar/Avatar";
import { normalizeAvatarValue } from "@/src/lib/avatar/avatarValidation";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import type { ProgressPerson } from "@/src/lib/api/endpoints/progress";

type Props = {
  person: Pick<
    ProgressPerson,
    "display_name" | "profile_picture_url" | "avatar_color" | "avatar_icon" | "is_self"
  > | null;
  size?: number;
  onPress?: () => void;
  accessibilityLabel?: string;
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "؛";
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]}${parts[1][0]}`;
}

/**
 * Person avatar for the floating selector — now a mapping over the canonical
 * `Avatar` (P6 §35): person record → AvatarValue, with the same fallbacks the
 * hub relies on (`is_self` → User icon, else initials on the theme surface).
 * The pixel `size` prop is preserved for existing callers; it maps to the
 * closest canonical token step so every avatar shares one visual scale.
 */
export function ProgressAvatar({ person, size = 36, onPress, accessibilityLabel }: Props) {
  const label = person ? initials(person.display_name) : "؟";

  // Untrusted record → canonical value; an unknown persisted icon degrades to
  // the component fallback exactly like the hub does (P6 §38). Legacy visual
  // contract preserved: the icon renders only when the record HAS one —
  // otherwise initials (the old `is_self` User default was never reachable
  // through the render branch, and the hub's RTL test pins the initials).
  const value = person
    ? normalizeAvatarValue({
        color: person.avatar_color,
        icon: person.avatar_icon,
      })
    : null;

  const body = (
    <Avatar
      value={value}
      photoUrl={person?.profile_picture_url ?? null}
      fallbackName={person?.display_name}
      size={size <= 28 ? "xs" : size <= 36 ? "sm" : size <= 44 ? "md" : size <= 72 ? "lg" : "xl"}
      label={accessibilityLabel ?? person?.display_name}
    />
  );

  if (!onPress) return body;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? "انتخاب فرد"}
      hitSlop={8}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    overflow: "hidden",
  },
});
