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

type Fact = { label: string; value: string };

/**
 * The quiet page behind «جزئیات حساب»: the account's own facts, read from the
 * records the app already holds, plus the two things a hub should not carry —
 * the care network and signing out.
 *
 * Nothing here is editable and nothing is re-fetched: the identity hook and
 * `accountStore` already hold every value, and a field the account does not have
 * is simply not shown (no "—", no guess). Facts are grouped into two tables —
 * what the login is, and what the health record says — because a single list of
 * ten rows cannot be scanned.
 */
export function AccountDetailsScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();

  const selfPatient = useAccountStore((state) => state.selfPatient);
  const { identity } = useProfileIdentity();
  const handleLogout = useLogout();

  const accountFacts: Fact[] = [];
  if (identity.email) accountFacts.push({ label: "ایمیل", value: identity.email });
  accountFacts.push({ label: "نقش", value: identity.roleLabel });
  if (identity.memberSince) {
    accountFacts.push({ label: "عضو از", value: identity.memberSince });
  }

  const healthFacts: Fact[] = [];
  healthFacts.push({ label: "نام", value: identity.displayName });
  if (identity.nickname) {
    healthFacts.push({ label: "نام مستعار", value: identity.nickname });
  }
  if (selfPatient?.date_of_birth) {
    const birth = formatJalaliDayFa(String(selfPatient.date_of_birth));
    if (birth) healthFacts.push({ label: "تاریخ تولد", value: birth });
  }
  if (selfPatient?.gender) {
    healthFacts.push({ label: "جنسیت", value: selfPatient.gender });
  }
  if (selfPatient?.preferred_language) {
    const code = selfPatient.preferred_language;
    healthFacts.push({ label: "زبان", value: LANGUAGE_LABELS[code] ?? code });
  }
  if (selfPatient?.timezone) {
    healthFacts.push({ label: "منطقهٔ زمانی", value: selfPatient.timezone });
  }

  const onLogoutPress = useCallback(() => {
    // The consequence, not a generic "are you sure": the session ends on this
    // device, re-entry is the phone-OTP path (login has no password step), and
    // the server-side records are untouched — permanent erasure is the separate,
    // double-confirmed flow in «حساب و داده‌های من».
    Alert.alert(
      "خروج از حساب",
      "با خروج، نشست شما در این دستگاه پایان می‌یابد. داده‌های ثبت‌شدهٔ شما در «سلامت» باقی می‌ماند و ورود دوباره با کد تأیید شماره موبایل انجام می‌شود.",
      [
        { text: "انصراف", style: "cancel" },
        { text: "خروج", style: "destructive", onPress: handleLogout },
      ],
    );
  }, [handleLogout]);

  const openCareNetwork = useCallback(
    () =>
      navigationRef.navigate(Routes.Root.CareNetwork, {
        screen: Routes.CareNetwork.Home,
      }),
    [],
  );

  // Same-stack doors into the canonical privacy/data surfaces (no duplicate
  // screens — see the note above the card).
  const openConsents = useCallback(
    () => navigation.navigate(Routes.Settings.Consents),
    [navigation],
  );
  const openDataControl = useCallback(
    () => navigation.navigate(Routes.Settings.Data),
    [navigation],
  );

  const canReachCareNetwork =
    identity.role === "patient" || identity.role === "caregiver";

  return (
    <Screen scrollable contentPadding={0}>
      <Header
        title="اطلاعات حساب کاربری"
        showBack
        onBackPress={() => navigation.goBack()}
      />

      <View style={styles.body}>
        <FactTable caption="اطلاعات حساب" facts={accountFacts} />
        {(identity.editTarget || identity.createTarget) ? (
          <Card padding="none">
            <ProfileEntryRow icon="User" title="ویرایش اطلاعات شخصی" subtitle="نام و اطلاعات شخصی حساب" onPress={() => {
              const who = identity.editTarget ?? identity.createTarget;
              if (who === "patient") navigation.navigate(identity.editTarget ? Routes.Account.EditPatient : Routes.Account.CreatePatient);
              if (who === "caregiver") navigation.navigate(identity.editTarget ? Routes.Account.EditCaregiver : Routes.Account.CreateCaregiver);
            }} />
          </Card>
        ) : null}
        {healthFacts.length > 0 ? (
          <FactTable caption="اطلاعات شخصی" facts={healthFacts} />
        ) : null}

        {/*
          Privacy & data, as doors — not a second implementation: the canonical
          surfaces (consents, data list/CSV export/permanent erasure) live in
          the settings stack this screen is part of, so these rows only make
          them discoverable from the account page without moving or copying
          anything.
        */}
        <View style={styles.group}>
          <AppText variant="labelSm" color="tertiary" align="right">
            داده‌ها و حریم خصوصی
          </AppText>
          <Card padding="none" style={styles.table}>
            <ProfileEntryRow
              icon="ShieldCheck"
              title="حریم خصوصی و رضایت‌نامه‌ها"
              subtitle="مجوزهای استفاده از اطلاعات شما"
              onPress={openConsents}
            />
            <View style={styles.hairline} />
            <ProfileEntryRow
              icon="Database"
              title="حساب و داده‌های من"
              subtitle="خروجی گرفتن از داده‌ها و حذف دائمی"
              onPress={openDataControl}
            />
          </Card>
        </View>

        <Card padding="none">
          {canReachCareNetwork ? (
            <>
              <ProfileEntryRow
                icon="Users"
                title="شبکه مراقبت"
                subtitle="افرادی که می‌توانند وضعیت درمان را ببینند"
                onPress={openCareNetwork}
              />
              <View style={styles.hairline} />
            </>
          ) : null}

          <ProfileEntryRow
            icon="LogOut"
            title="خروج از حساب"
            subtitle="برای ورود دوباره، کد تأیید شماره موبایل لازم است"
            tone="destructive"
            onPress={onLogoutPress}
          />
        </Card>
      </View>
    </Screen>
  );
}

/** One label/value table: hairlines between rows, nothing else. */
function FactTable({ caption, facts }: { caption: string; facts: Fact[] }) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  if (!facts.length) return null;

  return (
    <View style={styles.group}>
      <AppText variant="labelSm" color="tertiary" align="right">
        {caption}
      </AppText>
      <Card style={styles.table}>
        {facts.map((fact, index) => (
          <View
            key={fact.label}
            style={[
              styles.factRow,
              index > 0 ? styles.factRowDivided : null,
            ]}
          >
            <AppText variant="captionMd" color="tertiary">
              {fact.label}
            </AppText>
            <AppText
              variant="bodySm"
              align="left"
              style={styles.factValue}
              numberOfLines={1}
            >
              {fact.value}
            </AppText>
          </View>
        ))}
      </Card>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    body: {
      padding: theme.spacing.lg,
      gap: theme.spacing.xl,
    },
    group: { gap: theme.spacing.xs },
    table: { gap: 0, paddingVertical: theme.spacing.xs },
    factRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
    },
    factRowDivided: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    // RTL table: the value column is left-aligned, so it reads as a column.
    factValue: { flex: 1, textAlign: "left" },
    hairline: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.secondary,
    },
  });
}
