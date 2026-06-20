import { useAppTheme } from "@/src/hooks/useAppTheme";
import React from "react";
import { Pressable } from "react-native";
import { AppIcon, IconName } from "./AppIcon";

interface Props {
  icon: IconName;
  onPress?: () => void;
  size?: number;
}

export function IconButton({ icon, onPress, size = 40 }: Props) {
  const theme = useAppTheme();

  return (
    <Pressable
      onPress={onPress}
      style={{
        width: size,
        height: size,
        borderRadius: theme.radius.full,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <AppIcon name={icon} />
    </Pressable>
  );
}
