import { useAppTheme } from "@/src/hooks/useAppTheme";
import React from "react";
import { Pressable, StyleSheet } from "react-native";
import LinearGradient from "react-native-linear-gradient";
import { AppIcon } from "./AppIcon";

interface Props {
  onPress: () => void;
}

export function FloatingActionButton({ onPress }: Props) {
  const theme = useAppTheme();
  return (
    <Pressable style={styles.container} onPress={onPress}>
      <LinearGradient
        colors={[theme.colors.action.primary, theme.colors.action.primaryDark]}
        style={styles.gradient}
      >
        <AppIcon name="Plus" size={28} color="#fff" />
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    bottom: 88, // بالای BottomNav
    right: 24,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 4,
  },
  gradient: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
  },
});
