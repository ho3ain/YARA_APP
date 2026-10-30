import React from "react";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useAppTheme } from "@/src/theme/useAppTheme";

/** A single quiet mint circle, clipped by the top of the scrollable page. */
export function ProfileHalo() {
  const theme = useAppTheme();
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="profile-halo"
      style={{ position: "absolute", top: 0, left: 0, right: 0, height: 240 }}>
      <Svg width="100%" height="100%" viewBox="0 0 390 240" preserveAspectRatio="xMidYMin slice">
        <Circle cx="195" cy="-175" r="370" fill={theme.colors.action.primarySoft} />
      </Svg>
    </View>
  );
}
