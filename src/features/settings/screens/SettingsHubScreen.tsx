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
  const go = (screen: string) => navigation.navigate(screen as never);

  const shareReferral = async () => {
    if (!referralLink) return;
    await Share.share({ message: referralShareMessage(referralLink) }).catch(() => undefined);
  };

  return (
    <Screen contentPadding={0}>
      <SettingsHeader title="تنظیمات" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        <ProfileGroup title="نمایش" testID="settings-group-display">
          <ProfileEntryRow compact compactIconOnRight icon="Sun" title="تم و ظاهر" onPress={() => go(Routes.Settings.Appearance)} />
          <ProfileEntryRow
            compact
            compactIconOnRight
            icon="Settings"
            title="تنظیمات برنامه"
            accessibilityHint={sync === "error" ? "تنظیمات همگام نشد" : undefined}
            onPress={() => go(Routes.Settings.Preferences)}
          />
        </ProfileGroup>

        <ProfileGroup title="یادآوری" testID="settings-group-reminders">
          <ProfileEntryRow compact compactIconOnRight icon="Bell" title="اعلان‌ها و یادآور‌ها" onPress={() => go(Routes.Settings.Notifications)} />
        </ProfileGroup>

        <ProfileGroup title="حساب و امنیت" testID="settings-group-account">
          <ProfileEntryRow
            compact
            compactIconOnRight
            icon="LockKeyhole"
            title="امنیت و ورود"
            accessibilityHint={pinEnabled ? "قفل برنامه فعال است" : "قفل برنامه خاموش است"}
            onPress={() => go(Routes.Settings.Security)}
          />
          <ProfileEntryRow
            compact
            compactIconOnRight
            icon="Database"
            title="حساب و داده‌های من"
            accessibilityHint={exportStatus ? `${toPersianDigits(exportStatus.remaining)} خروجی باقی مانده است` : undefined}
            onPress={() => go(Routes.Settings.Data)}
          />
        </ProfileGroup>

        <ProfileGroup title="دسترسی‌ها و اتصال‌ها" testID="settings-group-access">
          <ProfileEntryRow compact compactIconOnRight icon="ShieldCheck" title="حریم خصوصی و رضایت‌نامه‌ها" onPress={() => go(Routes.Settings.Consents)} />
          <ProfileEntryRow
            compact
            compactIconOnRight
            icon="HeartPulse"
            title="اتصال‌های سلامت"
            accessibilityHint={device.healthConnectorAvailable ? undefined : "در این نسخه غیرفعال است"}
            onPress={() => go(Routes.Settings.Health)}
          />
        </ProfileGroup>

        {referralLink ? (
          <ProfileGroup title="معرفی" testID="settings-group-referral">
            <ProfileEntryRow compact compactIconOnRight icon="Share" title="معرفی YARA به یک دوست" onPress={shareReferral} />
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
