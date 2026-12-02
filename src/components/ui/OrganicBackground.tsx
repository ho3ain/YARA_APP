import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path, Defs, RadialGradient, Stop } from "react-native-svg";
import { useAppTheme } from "@/src/theme/useAppTheme";

interface OrganicBackgroundProps {
  children?: React.ReactNode;
}

/**
 * OrganicBackground:
 * Renders the minimalist organic green patterned background with soft curved wave shapes,
 * perfectly matching the YARA Green Minimalism aesthetic.
 */
export function OrganicBackground({ children }: OrganicBackgroundProps) {
  const theme = useAppTheme();

  return (
    <View style={styles.container}>
      <Svg
        style={StyleSheet.absoluteFillObject}
        viewBox="0 0 400 800"
        preserveAspectRatio="none"
        pointerEvents="none"
      >
        <Defs>
          <RadialGradient id="topBlob" cx="90%" cy="10%" r="60%">
            <Stop offset="0%" stopColor="#D9ECE4" stopOpacity="0.8" />
            <Stop offset="50%" stopColor="#E6F4EE" stopOpacity="0.5" />
            <Stop offset="100%" stopColor="#F7FAF9" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="bottomBlob" cx="95%" cy="85%" r="55%">
            <Stop offset="0%" stopColor="#DDF0E8" stopOpacity="0.85" />
            <Stop offset="60%" stopColor="#E9F6F0" stopOpacity="0.4" />
            <Stop offset="100%" stopColor="#F7FAF9" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="leftBottomBlob" cx="5%" cy="92%" r="45%">
            <Stop offset="0%" stopColor="#E2F2EB" stopOpacity="0.7" />
            <Stop offset="100%" stopColor="#F7FAF9" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* Top-right organic curved waves */}
        <Path
          d="M160 0 C240 20, 310 70, 370 140 C395 170, 400 210, 400 240 L400 0 Z"
          fill="url(#topBlob)"
        />
        <Path
          d="M220 0 C290 35, 350 95, 400 170 L400 0 Z"
          fill="#D6EDE4"
          opacity="0.45"
        />

        {/* Bottom-right organic curve behind floating button */}
        <Path
          d="M180 800 C240 730, 310 680, 400 660 L400 800 Z"
          fill="url(#bottomBlob)"
        />

        {/* Bottom-left soft organic curve */}
        <Path
          d="M0 680 C80 710, 110 760, 130 800 L0 800 Z"
          fill="url(#leftBottomBlob)"
        />
      </Svg>

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7FAF9",
  },
});
