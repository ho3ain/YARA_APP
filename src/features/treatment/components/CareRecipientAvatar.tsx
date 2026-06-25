import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { useAppTheme } from "@/src/theme/useAppTheme";

export type CareRecipientAvatarIconName = React.ComponentProps<
  typeof Ionicons
>["name"];

type CareRecipientAvatarProps = {
  iconName: CareRecipientAvatarIconName;
  backgroundColor: string;
  size?: number;
  editable?: boolean;
  onEditPress?: () => void;
};

export function CareRecipientAvatar({
  iconName,
  backgroundColor,
  size = 104,
  editable = false,
  onEditPress,
}: CareRecipientAvatarProps) {
  const theme = useAppTheme();

  const editButtonSize = Math.round(size * 0.32);
  const avatarIconSize = Math.round(size * 0.42);
  const editIconSize = Math.round(editButtonSize * 0.52);

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
        },
      ]}
    >
      <Ionicons name={iconName} size={avatarIconSize} color="#FFFFFF" />

      {editable && (
        <Pressable
          onPress={onEditPress}
          hitSlop={8}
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
          <Ionicons name="pencil" size={editIconSize} color="#FFFFFF" />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  editButton: {
    position: "absolute",
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
  },
});
