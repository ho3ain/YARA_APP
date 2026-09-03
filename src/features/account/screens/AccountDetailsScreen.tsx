import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { useAccountStore } from "@/src/app/state/accountStore";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/utils/digits";
import { navigationRef, Routes } from "@/src/navigation";
import type { AccountStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { ProfileEntryRow } from "../components/ProfileEntryRow";
import { useLogout } from "../hooks";
import { useProfileIdentity } from "../hooks/useProfileIdentity";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.Details">;

const LANGUAGE_LABELS: Record<string, string> = {
  fa: "فارسی",
  en: "انگلیسی",
  ar: "عربی",
};

/**
 * The quiet page behind «جزئیات حساب»: the account's own facts, read from the
 * records the app already holds, plus the two things a hub should not carry —
 * the care network and signing out.
 *
 * Nothing here is editable; every value is what the profile endpoint returned,
 * and a field the account does not have is simply not shown (no "—", no guess).
 */
export function AccountDetailsScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();

  const selfPatient = useAccountStore((state) => state.selfPatient);
  const { identity } = useProfileIdentity();
  const handleLogout = useLogout();

  const facts: { label: string; value: string }[] = [];
  if (identity.email) facts.push({ label: "ایمیل", value: identity.email });
  facts.push({ label: "نقش", value: identity.roleLabel });
  facts.push({ label: "نام", value: identity.displayName });
  if (identity.nickname) facts.push({ label: "نام مستعار", value: identity.nickname });
  if (selfPatient?.date_of_birth) {
    const birth = formatJalaliDayFa(String(selfPatient.date_of_birth));
    if (birth) facts.push({ label: "تاریخ تولد", value: birth });
  }
  if (selfPatient?.gender) facts.push({ label: "جنسیت", value: selfPatient.gender });
  if (selfPatient?.timezone) {
    facts.push({ label: "منطقهٔ زمانی", value: selfPatient.timezone });
  }
  if (selfPatient?.preferred_language) {
    const code = selfPatient.preferred_language;
    facts.push({
      label: "زبان",
      value: LANGUAGE_LABELS[code] ?? code,
    });
  }
  if (identity.completion) {
    facts.push({
      label: "تکمیل پروفایل",
      value: `${toPersianDigits(identity.completion.percentage)}٪`,
    });
  }
  if (identity.memberSince) {
    facts.push({ label: "عضو از", value: identity.memberSince });
  }

  const onLogoutPress = useCallback(() => {
    Alert.alert("خروج", "آیا مطمئن هستید که می‌خواهید خارج شوید؟", [
      { text: "انصراف", style: "cancel" },
      { text: "خروج", style: "destructive", onPress: handleLogout },
    ]);
  }, [handleLogout]);

  const openCareNetwork = useCallback(
    () =>
      navigationRef.navigate(Routes.Root.CareNetwork, {
        screen: Routes.CareNetwork.Home,
      }),
    [],
  );

  const canReachCareNetwork = identity.role === "patient" || identity.role === "caregiver";

  return (
    <Screen scrollable contentPadding={0}>
      <Header
        title="جزئیات حساب"
        showBack
        onBackPress={() => navigation.goBack()}
      />

      <View style={styles.body}>
        <Card style={styles.facts}>
          {facts.map((fact) => (
            <View key={fact.label} style={styles.factRow}>
              <AppText variant="captionMd" color="tertiary">
                {fact.label}
              </AppText>
              <AppText variant="bodySm" style={styles.factValue} numberOfLines={1}>
                {fact.value}
              </AppText>
            </View>
          ))}
        </Card>

        <Card padding="none">
          {canReachCareNetwork ? (
            <ProfileEntryRow
              icon="Users"
              title="شبکه مراقبت"
              subtitle="افرادی که می‌توانند وضعیت درمان را ببینند"
              onPress={openCareNetwork}
            />
          ) : null}

          <ProfileEntryRow
            icon="LogOut"
            title="خروج از حساب"
            subtitle="برای ورود دوباره به رمز خود نیاز دارید"
            tone="destructive"
            onPress={onLogoutPress}
          />
        </Card>
      </View>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    body: {
      padding: theme.spacing.lg,
      gap: theme.spacing.lg,
    },
    facts: { gap: theme.spacing.sm },
    factRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },
    factValue: { flex: 1, textAlign: "left" },
  });
}
