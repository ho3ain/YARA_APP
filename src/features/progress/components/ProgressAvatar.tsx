import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Image, Pressable, StyleSheet, View } from "react-native";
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
 * Person avatar for the floating selector.
 *
 * `avatar_color` / `avatar_icon` come from the backend person record, so a
 * caregiver-managed subject is recognisable without inventing a local palette;
 * `User` is the fallback for the actor themself.
 */
export function ProgressAvatar({ person, size = 36, onPress, accessibilityLabel }: Props) {
  const theme = useAppTheme();

  const background = person?.avatar_color ?? theme.colors.background.secondary;
  const icon: IconName = (person?.avatar_icon as IconName) ?? (person?.is_self ? "User" : "Users");
  const label = person ? initials(person.display_name) : "؟";

  const body = (
    <View
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: background,
          borderColor: theme.colors.border.primary,
        },
      ]}
    >
      {person?.profile_picture_url ? (
        <Image
          source={{ uri: person.profile_picture_url }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          accessibilityLabel={accessibilityLabel ?? person.display_name}
        />
      ) : person?.avatar_icon ? (
        <AppIcon name={icon} size={Math.round(size / 2.2)} color="rgba(255,255,255,0.92)" />
      ) : (
        <AppText variant="labelMd" color={person?.avatar_color ? "inverse" : "secondary"}>
          {label}
        </AppText>
      )}
    </View>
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
