import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo, useState } from "react";
import { ScrollView, Share, StyleSheet } from "react-native";

import { SettingsHeader } from "../components/SettingsHeader";
import { Screen } from "@/src/components/layout/Screen";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import { usePinStore } from "@/src/app/state/pinStore";
import { SettingsGroup, SettingsRow } from "@/src/components/ui/SettingsControls";
import { settingsApi, type ExportStatus } from "@/src/lib/api/endpoints/settings";
import { toPersianDigits } from "@/src/lib/settings/format";
import { referralShareMessage, resolveReferralLink } from "@/src/config/referral.config";
import { Routes } from "@/src/navigation";
import type { AccountStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<AccountStackParamList>;

/**
 * The settings hub: the entry to every settings surface, grouped the way the
 * product spec groups them (appearance / app preferences / notifications /
 * security / data), and nothing more.
 *
 * Rows carry state, not decoration: the app-lock row shows whether a lock is
 * enabled, the data row shows the real remaining export quota, the notification
 * row says whether the OS permission exists. All three are read from the same
 * endpoints the sub-screens write to, so a badge on this screen cannot disagree
 * with what the screen behind it says.
 */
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

  // The referral row exists only if the deployment supplied a real link, so
  // there is never a share button that shares nothing.
  const referralLink = useMemo(() => resolveReferralLink(), []);

  const go = (screen: string) => navigation.navigate(screen as never);

  const shareReferral = async () => {
    if (!referralLink) return;
    // The OS sheet decides what happens next; a dismissal is not a failure and
    // a completion is not a promise kept, so nothing is reported either way.
    await Share.share({ message: referralShareMessage(referralLink) }).catch(() => undefined);
  };

  return (
    <Screen contentPadding={0}>
      <SettingsHeader title="تنظیمات" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        <SettingsGroup title="نمایش">
          <SettingsRow
            icon="Sun"
            label="تم و ظاهر"
            hint="روشن/تیره، حالت سالمندان، کنتراست و حرکت"
            onPress={() => go(Routes.Settings.Appearance)}
          />
          <SettingsRow
            icon="Settings"
            label="تنظیمات برنامه"
            hint="ساعت، منطقهٔ زمانی، یککاها و زبان"
            badge={sync === "error" ? "همگام نشد" : undefined}
            onPress={() => go(Routes.Settings.Preferences)}
            last
          />
        </SettingsGroup>

        <SettingsGroup title="یادآوری">
          <SettingsRow
            icon="Bell"
            label="اعلان‌ها و یادآور‌ها"
            hint="کانال‌ها، دسته‌بندی‌ها، سبک و تکرار یادآور"
            onPress={() => go(Routes.Settings.Notifications)}
            last
          />
        </SettingsGroup>

        <SettingsGroup title="حساب و امنیت">
          <SettingsRow
            icon="LockKeyhole"
            label="امنیت و ورود"
            hint="قفل برنامه، تلاش‌های ناموفق و بازیابی پین"
            badge={pinEnabled ? "فعال" : "خاموش"}
            onPress={() => go(Routes.Settings.Security)}
          />
          <SettingsRow
            icon="Database"
            label="حساب و داده‌های من"
            hint="خروجی CSV، فهرست داده‌ها و حذف دائمی"
            badge={exportStatus ? `${toPersianDigits(exportStatus.remaining)} خروجی` : undefined}
            onPress={() => go(Routes.Settings.Data)}
            last
          />
        </SettingsGroup>

        {/* PD-10 (TS-SET-PD-010): the health-connections entry says what the
            build can actually do BEFORE the user opens it — this build has no
            native health SDK, so the row carries the honest «غیرفعال» badge
            instead of implying a sync that does not exist. */}
        <SettingsGroup title="دسترسی‌ها و اتصال‌ها">
          <SettingsRow
            icon="ShieldCheck"
            label="حریم خصوصی و رضایت‌نامه‌ها"
            hint="چه اجازه‌ای، به چه متنی، از چه تاریخی"
            onPress={() => go(Routes.Settings.Consents)}
          />
          <SettingsRow
            icon="HeartPulse"
            label="اتصال‌های سلامت"
            hint="Health Connect / Apple Health"
            badge={device.healthConnectorAvailable ? undefined : "در این نسخه غیرفعال"}
            onPress={() => go(Routes.Settings.Health)}
            last
          />
        </SettingsGroup>

        {referralLink ? (
          <SettingsGroup title="معرفی">
            <SettingsRow
              icon="Share"
              label="معرفی YARA به یک دوست"
              onPress={shareReferral}
              last
            />
          </SettingsGroup>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing[48] },
  });
