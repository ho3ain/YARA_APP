import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo, useState } from "react";
import { ScrollView, Share, StyleSheet } from "react-native";

import { SettingsHeader } from "../components/SettingsHeader";
import { Screen } from "@/src/components/layout/Screen";
import { ProfileEntryRow } from "@/src/features/account/components/ProfileEntryRow";
import { ProfileGroup } from "@/src/features/account/components/ProfileGroup";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import { usePinStore } from "@/src/app/state/pinStore";
import { settingsApi, type ExportStatus } from "@/src/lib/api/endpoints/settings";
import { toPersianDigits } from "@/src/lib/settings/format";
import { referralShareMessage, resolveReferralLink } from "@/src/config/referral.config";
import { Routes } from "@/src/navigation";
import type { AccountStackParamList } from "@/src/navigation/types";
import type { SettingsDetailRoute } from "@/src/navigation/settingsTabVisibility";

type Nav = NativeStackNavigationProp<AccountStackParamList>;

/** The same compact grouped destinations used by the profile hub. */
export function SettingsHubScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const sync = useSettingsStore((state) => state.sync);
  const pull = useSettingsStore((state) => state.pull);
  const refreshDeviceState = useSettingsStore((state) => state.refreshDeviceState);
  const device = useSettingsStore((state) => state.device);
  const pinEnabled = usePinStore((state) => state.isPinEnabled);

  const [exportStatus, setExportStatus] = useState<ExportStatus | null>(null);

  useFocusEffect(
    useCallback(() => {
      void pull();
      void refreshDeviceState();
      settingsApi
        .exportStatus()
        .then(setExportStatus)
        .catch(() => setExportStatus(null));
    }, [pull, refreshDeviceState]),
  );

  // Do not expose a share action unless the deployment supplied a real link.
  const referralLink = useMemo(() => resolveReferralLink(), []);
  const go = (screen: SettingsDetailRoute) => navigation.navigate(screen);

  const shareReferral = async () => {
    if (!referralLink) return;
    await Share.share({ message: referralShareMessage(referralLink) }).catch(() => undefined);
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <SettingsHeader title="تنظیمات" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        <ProfileGroup fixedDirection title="نمایش" testID="settings-group-display">
          <ProfileEntryRow compact compactFixedDirection icon="Sun" title="تم و ظاهر" onPress={() => go(Routes.Settings.Appearance)} />
          <ProfileEntryRow
            compact
            compactFixedDirection
            icon="Settings"
            title="تنظیمات برنامه"
            accessibilityHint={sync === "error" ? "تنظیمات همگام نشد" : undefined}
            onPress={() => go(Routes.Settings.Preferences)}
          />
        </ProfileGroup>

        <ProfileGroup fixedDirection title="یادآوری" testID="settings-group-reminders">
          <ProfileEntryRow compact compactFixedDirection icon="Bell" title="اعلان‌ها و یادآور‌ها" onPress={() => go(Routes.Settings.Notifications)} />
        </ProfileGroup>

        <ProfileGroup fixedDirection title="حساب و امنیت" testID="settings-group-account">
          <ProfileEntryRow
            compact
            compactFixedDirection
            icon="LockKeyhole"
            title="امنیت و ورود"
            accessibilityHint={pinEnabled ? "قفل برنامه فعال است" : "قفل برنامه خاموش است"}
            onPress={() => go(Routes.Settings.Security)}
          />
          <ProfileEntryRow
            compact
            compactFixedDirection
            icon="Database"
            title="حساب و داده‌های من"
            accessibilityHint={exportStatus ? `${toPersianDigits(exportStatus.remaining)} خروجی باقی مانده است` : undefined}
            onPress={() => go(Routes.Settings.Data)}
          />
        </ProfileGroup>

        <ProfileGroup fixedDirection title="دسترسی‌ها و اتصال‌ها" testID="settings-group-access">
          <ProfileEntryRow compact compactFixedDirection icon="ShieldCheck" title="حریم خصوصی و رضایت‌نامه‌ها" onPress={() => go(Routes.Settings.Consents)} />
          <ProfileEntryRow
            compact
            compactFixedDirection
            icon="HeartPulse"
            title="اتصال‌های سلامت"
            accessibilityHint={device.healthConnectorAvailable ? undefined : "در این نسخه غیرفعال است"}
            onPress={() => go(Routes.Settings.Health)}
          />
        </ProfileGroup>

        {referralLink ? (
          <ProfileGroup fixedDirection title="معرفی" testID="settings-group-referral">
            <ProfileEntryRow compact compactFixedDirection icon="Share" title="معرفی YARA به یک دوست" onPress={shareReferral} />
          </ProfileGroup>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing[48],
      gap: theme.spacing.xl,
    },
  });
