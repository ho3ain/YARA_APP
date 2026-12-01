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
import { useAppTheme } from "@/src/theme/useAppTheme";

export function BootstrapSkeleton() {
  const theme = useAppTheme();

  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.07,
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
    );

    animation.start();

    return () => {
      animation.stop();
      pulse.stopAnimation();
    };
  }, [pulse]);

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
            <View style={styles.brandMark}>
              <Animated.View
                style={[
                  styles.brandMarkInner,
                  { transform: [{ scale: pulse }] },
                ]}
              >
                <View style={styles.brandMarkCore} />
              </Animated.View>
            </View>

            <AppText
              variant="bodyMd"
              color="secondary"
              align="center"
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
            color="secondary"
            align="center"
          >
            در حال آماده‌سازی یارا...
          </AppText>

          <AppText
            variant="bodyMd"
            color="secondary"
            align="center"
          >
            لطفاً چند لحظه صبر کنید
          </AppText>
        </View>

        <View style={styles.footer}>
          <View style={styles.footerLine} />
          <AppText
            variant="bodyMd"
            color="secondary"
            align="center"
          >
            همراه شما، برای زندگی سالم‌تر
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
      paddingVertical: theme.spacing["5xl"],
      gap: theme.spacing.md,
    },
    brandMark: {
      width: 76,
      height: 76,
      borderRadius: 38,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.colors.action.primary,
    },
    brandMarkInner: {
      width: 54,
      height: 54,
      borderRadius: 27,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.action.primary,
      opacity: 0.18,
    },
    brandMarkCore: {
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: theme.colors.action.primary,
      opacity: 1,
    },
    content: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.xxl,
      gap: theme.spacing.md,
    },
    loadingIndicator: {
      marginBottom: theme.spacing.lg,
    },
    footer: {
      alignItems: "center",
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing["5xl"],
      gap: theme.spacing.lg,
    },
    footerLine: {
      width: 36,
      height: 3,
      borderRadius: 2,
      backgroundColor: theme.colors.action.primary,
      opacity: 0.35,
    },
  });
