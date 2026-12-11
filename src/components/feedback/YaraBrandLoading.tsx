/**
 * YaraBrandLoading — World-class pulsing brand logo loading state.
 *
 * Designed for high-end mobile experiences: smooth scale breathing animation,
 * glowing radial halo, and subtle opacity pulsing with brand typography.
 */

import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import { YaraLogo } from "@/src/components/brand/YaraLogo";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

type Props = {
  message?: string;
  subMessage?: string;
  size?: number;
  style?: ViewStyle;
  fullScreen?: boolean;
};

export function YaraBrandLoading({
  message = "در حال بارگذاری اطلاعات…",
  subMessage,
  size = 72,
  style,
  fullScreen = false,
}: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const opacityAnim = useRef(new Animated.Value(0.75)).current;
  const haloScaleAnim = useRef(new Animated.Value(0.85)).current;
  const haloOpacityAnim = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(scaleAnim, {
            toValue: 1.12,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(scaleAnim, {
            toValue: 0.92,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(opacityAnim, {
            toValue: 1,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(opacityAnim, {
            toValue: 0.75,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(haloScaleAnim, {
            toValue: 1.28,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(haloScaleAnim, {
            toValue: 0.85,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(haloOpacityAnim, {
            toValue: 0.65,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(haloOpacityAnim, {
            toValue: 0.2,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      ]),
    );

    pulseLoop.start();

    return () => {
      pulseLoop.stop();
    };
  }, [scaleAnim, opacityAnim, haloScaleAnim, haloOpacityAnim]);

  return (
    <View style={[styles.container, fullScreen && styles.fullScreen, style]}>
      <View style={styles.logoWrapper}>
        {/* Soft glowing halo */}
        <Animated.View
          style={[
            styles.halo,
            {
              width: size * 1.5,
              height: size * 1.5,
              borderRadius: (size * 1.5) / 2,
              transform: [{ scale: haloScaleAnim }],
              opacity: haloOpacityAnim,
            },
          ]}
        />

        {/* Pulsing Logo */}
        <Animated.View
          style={{
            transform: [{ scale: scaleAnim }],
            opacity: opacityAnim,
          }}
        >
          <YaraLogo variant="symbol-primary" width={size} />
        </Animated.View>
      </View>

      {message ? (
        <>
          <Spacer size={20} />
          <AppText variant="bodyMd" weight="bold" color="primary" align="center">
            {message}
          </AppText>
        </>
      ) : null}

      {subMessage ? (
        <>
          <Spacer size={6} />
          <AppText variant="captionSm" color="secondary" align="center">
            {subMessage}
          </AppText>
        </>
      ) : null}
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing["4xl"],
      paddingHorizontal: theme.spacing.xxl,
    },
    fullScreen: {
      flex: 1,
      minHeight: 380,
    },
    logoWrapper: {
      position: "relative",
      alignItems: "center",
      justifyContent: "center",
    },
    halo: {
      position: "absolute",
      backgroundColor: theme.colors.action.primarySoft,
    },
  });
}
