import { Avatar } from "@/src/components/avatar/Avatar";
import { isAvatarIconName } from "@/src/lib/avatar/avatarValidation";
import type { AvatarIconName } from "@/src/lib/avatar/avatar.types";
import { AppIcon } from "@/src/components/ui/AppIcon";
import type { IconName } from "@/src/components/ui/AppIcon";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { useAppTheme } from "@/src/theme/useAppTheme";

export type CareRecipientAvatarIconName = IconName;

type CareRecipientAvatarProps = {
  iconName: CareRecipientAvatarIconName;
  backgroundColor: string;
  size?: number;
  editable?: boolean;
  onEditPress?: () => void;
};

/**
 * Care-recipient avatar WITH its inline edit badge — a thin product wrapper
 * over the canonical `Avatar` (P6 §35): the circle/icon/fallback rendering
 * lives in one place now; this component owns only the badge overlay and its
 * legacy prop shape (number `size`, separate icon/color).
 */
export function CareRecipientAvatar({
  iconName,
  backgroundColor,
  size = 104,
  editable = false,
  onEditPress,
}: CareRecipientAvatarProps) {
  const theme = useAppTheme();

  const editButtonSize = Math.round(size * 0.32);
  const editIconSize = Math.round(editButtonSize * 0.52);

  return (
    <View>
      <Avatar
        value={{
          color: backgroundColor,
          icon: isAvatarIconName(iconName) ? (iconName as AvatarIconName) : "User",
        }}
        size="xl"
        // The canonical sizes are token steps; the legacy 104 pixel maps to
        // the same "xl" step, so existing layouts are visually unchanged.
      />
      {editable && (
        <Pressable
          onPress={onEditPress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="ویرایش عکس پروفایل"
          style={[
            styles.editButton,
            {
              width: editButtonSize,
              height: editButtonSize,
              borderRadius: editButtonSize / 2,
              backgroundColor: theme.colors.action.primary,
              borderColor: theme.colors.background.primary,
            },
          ]}
        >
          <AppIcon name="Pencil" size={editIconSize} color={theme.colors.raw.white} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  editButton: {
    position: "absolute",
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
  },
});
