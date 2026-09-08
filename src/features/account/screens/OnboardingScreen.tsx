/**
 * OnboardingScreen — Phase 8 «Account Ready» welcome.
 *
 * Supersedes the Phase-2 role-routed welcome (patient → CreatePatient,
 * caregiver → CreateCaregiver). Per the Phase-8 product decision, the
 * initial onboarding NEVER asks for or branches on a role: the account
 * was created with phone + OTP, and from here the user either completes
 * the OPTIONAL personalization or enters the product immediately.
 *
 * Backend roles still exist and are used later (profile hub, caregiver
 * flows) — they are simply not an onboarding gate anymore.
 *
 * Both exits are store-driven: flipping `onboardingCompleted`/`isOnboarding`
 * makes RootNavigator re-key to the main phase (no manual navigation).
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";

import { useAccountStore } from "@/src/app/state/accountStore";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Spacer } from "@/src/components/ui/Spacer";
import { Screen } from "@/src/components/layout/Screen";
import { useCompleteOnboarding } from "../hooks/useCompleteOnboarding";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";
import type { AccountStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.Onboarding">;

export function OnboardingScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const setIsOnboarding = useAccountStore((s) => s.setIsOnboarding);
  const completeOnboarding = useCompleteOnboarding();

  useEffect(() => {
    setIsOnboarding(true);
  }, [setIsOnboarding]);

  return (
    <Screen>
      <View style={[styles.content]}>
        <View style={styles.heroContainer}>
          <View style={styles.heroCircle}>
            <AppIcon name="CheckCheck" size={40} color={theme.colors.status.taken} />
          </View>
          <Spacer size={32} />
          <AppText variant="displayMd" align="center">
            حساب شما ساخته شد
          </AppText>
          <Spacer size={12} />
          <AppText variant="bodyMd" color="secondary" align="center">
            {`می‌توانید همین حالا وارد «سلامت» شوید، یا اول چند مورد اختیاری پروفایل را تکمیل کنید.`}
          </AppText>
        </View>

        <Button
          title="تکمیل پروفایل (اختیاری)"
          onPress={() => navigation.navigate(Routes.Account.CreatePatient)}
          fullWidth
          size="lg"
        />
        <Spacer size={12} />
        <Button
          title="فعلاً نه"
          onPress={() => {
            void completeOnboarding();
          }}
          variant="ghost"
          fullWidth
          size="md"
        />
      </View>
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      flex: 1,
      paddingHorizontal: theme.spacing.xxl,
    },
    heroContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.md,
    },
    heroCircle: {
      width: 120,
      height: 120,
      borderRadius: theme.radius.xl,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.status.successSoft,
    },
  });
