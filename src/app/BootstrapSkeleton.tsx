import React, { useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  StyleSheet,
  View,
} from "react-native";

import { Screen } from "@/src/components/layout/Screen";
import { WaveHeader } from "@/src/components/ui/WaveHeader";
import { AppText } from "@/src/components/ui/AppText";
import { YaraLogo } from "@/src/components/brand/YaraLogo";
import { useAppTheme } from "@/src/theme/useAppTheme";

export function BootstrapSkeleton() {
  const theme = useAppTheme();

  const pulse = useRef(new Animated.Value(1)).current;
  const glow = useRef(new Animated.Value(0.2)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pulse, {
            toValue: 1.08,
            duration: 1400,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulse, {
            toValue: 1,
            duration: 1400,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(glow, {
            toValue: 0.45,
            duration: 1400,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(glow, {
            toValue: 0.2,
            duration: 1400,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      ]),
    );

    animation.start();

    return () => {
      animation.stop();
      pulse.stopAnimation();
      glow.stopAnimation();
    };
  }, [pulse, glow]);

  const styles = createStyles(theme);

  return (
    <Screen edges={["top"]}>
      <View
        style={styles.container}
        accessibilityRole="progressbar"
        accessibilityLabel="یارا در حال آماده‌سازی است"
        testID="bootstrap-skeleton"
      >
        <WaveHeader tone="secondary" variant="flat" corners="flare">
          <View style={styles.header}>
            <View style={styles.brandMarkContainer}>
              <Animated.View
                style={[
                  styles.brandGlow,
                  {
                    transform: [{ scale: pulse }],
                    opacity: glow,
                  },
                ]}
              />
              <Animated.View
                style={[
                  styles.brandMarkInner,
                  { transform: [{ scale: pulse }] },
                ]}
              >
                <YaraLogo
                  variant="symbol-primary"
                  width={52}
                  height={44}
                  accessibilityLabel="نماد یارا"
                />
              </Animated.View>
            </View>

            <AppText
              variant="headingSm"
              weight="bold"
              color="primary"
              align="center"
              style={styles.brandTitle}
            >
              یارا
            </AppText>
          </View>
        </WaveHeader>

        <View style={styles.content}>
          <View style={styles.loadingIndicator}>
            <ActivityIndicator
              size="large"
              color={theme.colors.action.primary}
            />
          </View>

          <AppText
            variant="bodyMd"
            weight="medium"
            color="primary"
            align="center"
          >
            در حال آماده‌سازی یارا...
          </AppText>

          <AppText
            variant="captionMd"
            color="secondary"
            align="center"
          >
            لطفاً چند لحظه صبر کنید
          </AppText>
        </View>

        <View style={styles.footer}>
          <View style={styles.footerLine} />
          <AppText
            variant="captionSm"
            weight="medium"
            color="tertiary"
            align="center"
          >
            همراه در مسیر سلامت
          </AppText>
        </View>
      </View>
    </Screen>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    header: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing["3xl"],
      gap: theme.spacing.sm,
    },
    brandMarkContainer: {
      width: 88,
      height: 88,
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
    },
    brandGlow: {
      position: "absolute",
      width: 84,
      height: 84,
      borderRadius: 42,
      backgroundColor: theme.colors.action.primary,
    },
    brandMarkInner: {
      width: 76,
      height: 76,
      borderRadius: 38,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#FFFFFF",
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 10,
      elevation: 3,
    },
    brandTitle: {
      letterSpacing: 0.5,
    },
    content: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.xxl,
      gap: theme.spacing.sm,
    },
    loadingIndicator: {
      marginBottom: theme.spacing.md,
    },
    footer: {
      alignItems: "center",
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing["3xl"],
      gap: theme.spacing.md,
    },
    footerLine: {
      width: 32,
      height: 3,
      borderRadius: 2,
      backgroundColor: theme.colors.action.primary,
      opacity: 0.25,
    },
  });
