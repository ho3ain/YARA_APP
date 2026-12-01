import React from "react";
import {
  Image,
  ImageStyle,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";

export type YaraLogoVariant =
  | "primary-horizontal"
  | "symbol-primary"
  | "symbol-white"
  | "symbol-monochrome-black"
  | "symbol-monochrome-white"
  | "monochrome-black"
  | "monochrome-white"
  | "app-icon";

type Props = {
  /** Logo variant to display */
  variant?: YaraLogoVariant;
  /** Width or uniform dimension */
  width?: number;
  /** Height dimension (aspect ratio preserved if omitted) */
  height?: number;
  /** Overall container style */
  style?: StyleProp<ViewStyle>;
  /** Image style */
  imageStyle?: StyleProp<ImageStyle>;
  /** Accessibility label */
  accessibilityLabel?: string;
};

const LOGO_SOURCES: Record<YaraLogoVariant, any> = {
  "primary-horizontal": require("@/assets/logo/png/yara-logo-primary-horizontal.png"),
  "symbol-primary": require("@/assets/logo/png/yara-symbol-primary.png"),
  "symbol-white": require("@/assets/logo/png/yara-symbol-white.png"),
  "symbol-monochrome-black": require("@/assets/logo/png/yara-symbol-monochrome-black.png"),
  "symbol-monochrome-white": require("@/assets/logo/png/yara-symbol-monochrome-white.png"),
  "monochrome-black": require("@/assets/logo/png/yara-logo-monochrome-black.png"),
  "monochrome-white": require("@/assets/logo/png/yara-logo-monochrome-white.png"),
  "app-icon": require("@/assets/logo/app-icon/yara-app-icon-512.png"),
};

// Default Aspect Ratios (width / height)
const ASPECT_RATIOS: Record<YaraLogoVariant, number> = {
  "primary-horizontal": 1140 / 490,
  "symbol-primary": 580 / 490,
  "symbol-white": 580 / 490,
  "symbol-monochrome-black": 330 / 280,
  "symbol-monochrome-white": 330 / 280,
  "monochrome-black": 640 / 280,
  "monochrome-white": 640 / 280,
  "app-icon": 1,
};

export function YaraLogo({
  variant = "primary-horizontal",
  width,
  height,
  style,
  imageStyle,
  accessibilityLabel = "لوگوی یارا",
}: Props) {
  const source = LOGO_SOURCES[variant];
  const aspectRatio = ASPECT_RATIOS[variant];

  let calculatedWidth = width;
  let calculatedHeight = height;

  if (width !== undefined && height === undefined) {
    calculatedHeight = width / aspectRatio;
  } else if (height !== undefined && width === undefined) {
    calculatedWidth = height * aspectRatio;
  } else if (width === undefined && height === undefined) {
    // Standard default sizes
    if (variant === "primary-horizontal" || variant === "monochrome-black" || variant === "monochrome-white") {
      calculatedWidth = 140;
      calculatedHeight = 140 / aspectRatio;
    } else if (variant === "app-icon") {
      calculatedWidth = 64;
      calculatedHeight = 64;
    } else {
      calculatedWidth = 56;
      calculatedHeight = 56 / aspectRatio;
    }
  }

  return (
    <View
      style={[styles.container, style]}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      <Image
        source={source}
        style={[
          {
            width: calculatedWidth,
            height: calculatedHeight,
          },
          imageStyle,
        ]}
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
});
