/**
 * OnboardingScreen — Phase 2 v3.
 *
 * Welcome screen shown after first login if onboarding_completed = false.
 * Decides whether to show CreatePatient or CreateCaregiver based on role.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useEffect } from "react";
import { useAccountStore } from "@/src/app/state/accountStore";
import { Button } from "@/src/components/ui/Button";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { Screen } from "@/src/components/layout/Screen";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";
import type { AccountStackParamList } from "@/src/navigation/types";
import { ScrollView, View, StyleSheet } from "react-native";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.Onboarding">;

export function OnboardingScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const accountInfo = useAccountStore((s) => s.accountInfo);
  const setIsOnboarding = useAccountStore((s) => s.setIsOnboarding);

  useEffect(() => {
    setIsOnboarding(true);
  }, [setIsOnboarding]);

  const role = accountInfo?.role;
  const isPatient = role === "patient";
  const isCaregiver = role === "caregiver";

  const handleStart = () => {
    if (isPatient) {
      navigation.navigate(Routes.Account.CreatePatient);
    } else if (isCaregiver) {
      navigation.navigate(Routes.Account.CreateCaregiver);
    } else {
      // Other roles — go to home (e.g. pharmacist)
      navigation.navigate(Routes.Account.Home);
    }
  };

  return (
    <Screen scrollable>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.iconContainer}>
          <AppIcon
            name="User"
            size={64}
            color={theme.colors.action.primary}
          />
        </View>

        <Spacer size={32} />

        <AppText variant="displayMd" align="center">
          به سلامت خوش آمدید
        </AppText>

        <Spacer size={12} />

        <AppText variant="bodyLg" color="secondary" align="center">
          بیایید پروفایل شما را کامل کنیم تا بتوانیم خدمات بهتری ارائه دهیم.
        </AppText>

        <Spacer size={48} />

        <Button title="شروع" onPress={handleStart} fullWidth size="lg" />
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      flexGrow: 1,
      justifyContent: "center",
      paddingHorizontal: theme.spacing.xxl,
      paddingVertical: theme.spacing.xxxl,
    },
    iconContainer: {
      alignItems: "center",
    },
  });
