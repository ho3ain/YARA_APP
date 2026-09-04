/**
 * AccountHomeScreen — Phase 2 v3.
 *
 * Account info + actions: Edit Profile, Settings, Logout.
 * For Patient role, also shows a Care Network entry point.
 */

import { useAccountStore } from "@/src/app/state/accountStore";
import { useAuthStore } from "@/src/app/state/authStore";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon, IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { Spacer } from "@/src/components/ui/Spacer";
import { Routes } from "@/src/navigation";
import { navigationRef } from "@/src/navigation/navigationRef";
import type { AccountStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { useLogout } from "../hooks";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.Home">;

interface ActionItem {
  id: string;
  icon: IconName;
  label: string;
  onPress: () => void;
}

export function AccountHomeScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const accountInfo = useAccountStore((s) => s.accountInfo);
  const selfPatient = useAccountStore((s) => s.selfPatient);
  const user = useAuthStore((s) => s.user);

  const handleLogout = useLogout();

  const onLogoutPress = () => {
    Alert.alert("خروج", "آیا مطمئن هستید که می‌خواهید خارج شوید؟", [
      { text: "انصراف", style: "cancel" },
      { text: "خروج", style: "destructive", onPress: handleLogout },
    ]);
  };

  const isPatient = accountInfo?.role === "patient";
  const displayName = isPatient
    ? selfPatient
      ? `${selfPatient.first_name} ${selfPatient.last_name}`.trim() || "کاربر"
      : user?.email || "کاربر"
    : user?.email || "کاربر";

  const actions: ActionItem[] = [
    ...(isPatient && selfPatient
      ? [
          {
            id: "edit-profile",
            icon: "User" as IconName,
            label: "ویرایش پروفایل",
            onPress: () => navigation.navigate(Routes.Account.EditPatient),
          },
        ]
      : []),
    // Patient skipped onboarding ("بعدن ثبت میکنم") → complete the profile now
    ...(isPatient && !selfPatient
      ? [
          {
            id: "complete-profile",
            icon: "User" as IconName,
            label: "تکمیل پروفایل",
            onPress: () => navigation.navigate(Routes.Account.CreatePatient),
          },
        ]
      : []),
    ...(accountInfo?.role === "caregiver"
      ? [
          {
            id: "edit-caregiver",
            icon: "User" as IconName,
            label: "ویرایش پروفایل مراقب",
            onPress: () => navigation.navigate(Routes.Account.EditCaregiver),
          },
        ]
      : []),
    {
      id: "settings",
      icon: "Settings" as IconName,
      label: "تنظیمات",
      onPress: () => navigation.navigate(Routes.Account.Settings),
    },
    ...(isPatient
      ? [
          {
            id: "care-network",
            icon: "UserPlus" as IconName,
            label: "شبکه مراقبت",
            onPress: () =>
              navigationRef.navigate(Routes.Root.CareNetwork, {
                screen: Routes.CareNetwork.Home,
              }),
          },
        ]
      : []),
    ...(accountInfo?.role === "caregiver"
      ? [
          {
            id: "connect",
            icon: "UserPlus" as IconName,
            label: "اتصال به بیمار",
            onPress: () =>
              navigationRef.navigate(Routes.Root.CareNetwork, {
                screen: Routes.CareNetwork.Home,
              }),
          },
        ]
      : []),
  ];

  return (
    <Screen scrollable>
      <Header
        title="حساب کاربری"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Card>
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <AppIcon
                name="User"
                size={48}
                color={theme.colors.text.primary}
              />
            </View>
            <View style={styles.profileInfo}>
              <AppText variant="headingMd">{displayName}</AppText>
              <Spacer size={4} />
              <AppText variant="bodySm" color="secondary">
                {accountInfo?.email}
              </AppText>
              {accountInfo?.role ? (
                <>
                  <Spacer size={4} />
                  <AppText variant="captionMd" color="tertiary">
                    {roleLabel(accountInfo.role)}
                  </AppText>
                </>
              ) : null}
            </View>
          </View>
        </Card>

        <Spacer size={24} />

        <Card>
          {actions.map((action, idx) => (
            <View key={action.id}>
              <View style={styles.actionRow}>
                <AppIcon
                  name={action.icon}
                  size={theme.icons.md}
                  color={theme.colors.text.primary}
                />
                <AppText
                  variant="bodyMd"
                  style={{ flex: 1, marginHorizontal: 12 }}
                  onPress={action.onPress}
                >
                  {action.label}
                </AppText>
                <AppIcon
                  name="ChevronLeft"
                  size={theme.icons.sm}
                  color={theme.colors.text.tertiary}
                  onPress={action.onPress}
                />
              </View>
              {idx < actions.length - 1 ? (
                <View style={styles.divider} />
              ) : null}
            </View>
          ))}
        </Card>

        <Spacer size={24} />

        <View style={styles.actionRow} onTouchEnd={onLogoutPress}>
          <AppIcon
            name="X"
            size={theme.icons.md}
            color={theme.colors.status.error}
          />
          <AppText
            variant="bodyMd"
            color="error"
            style={{ flex: 1, marginHorizontal: 12 }}
            onPress={onLogoutPress}
          >
            خروج
          </AppText>
          ```tsx
          <Spacer size={24} />
          <Card>
            <View
              style={styles.actionRow}
              onTouchEnd={() => {
                // این route باید با route واقعی صفحه اصلی اپ جایگزین شود.
                navigationRef.navigate(Routes.Root.Home);
              }}
            >
              <AppIcon
                name="Home"
                size={theme.icons.md}
                color={theme.colors.text.primary}
              />

              <AppText
                variant="bodyMd"
                style={{ flex: 1, marginHorizontal: 12 }}
                onPress={() => {
                  navigationRef.navigate(Routes.Root.Home);
                }}
              >
                رفتن به صفحه اصلی
              </AppText>

              <AppIcon
                name="ChevronLeft"
                size={theme.icons.sm}
                color={theme.colors.text.tertiary}
                onPress={() => {
                  navigationRef.navigate(Routes.Root.Home);
                }}
              />
            </View>
          </Card>
          <Spacer size={24} />
          <View style={styles.actionRow} onTouchEnd={onLogoutPress}>
            <AppIcon
              name="X"
              size={theme.icons.md}
              color={theme.colors.status.error}
            />

            <AppText
              variant="bodyMd"
              color="error"
              style={{ flex: 1, marginHorizontal: 12 }}
              onPress={onLogoutPress}
            >
              خروج
            </AppText>
          </View>
          ```
        </View>
      </ScrollView>
    </Screen>
  );
}

function roleLabel(role: string): string {
  switch (role) {
    case "patient":
      return "بیمار";
    case "caregiver":
      return "مراقب";
    case "pharmacist":
      return "داروساز";
    case "doctor":
      return "پزشک";
    case "admin":
      return "مدیر";
    default:
      return role;
  }
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      padding: theme.spacing.lg,
    },
    profileRow: {
      flexDirection: "row",
      alignItems: "center",
    },
    avatar: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    profileInfo: {
      flex: 1,
      marginLeft: theme.spacing[16],
    },
    actionRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: theme.spacing[12],
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.border.secondary,
    },
  });
