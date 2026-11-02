import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { SettingsHeader } from "../components/SettingsHeader";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { buildConnectorReport } from "@/src/lib/settings/healthAdapter";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import {
  SettingsGroup,
  SettingsNote,
  SettingsStateRow,
} from "@/src/components/ui/SettingsControls";
import { settingsApi, type HealthConnectorState } from "@/src/lib/api/endpoints/settings";

/**
 * «اتصال‌های سلامت» — Health Connect / Apple Health, stated honestly.
 *
 * The server can never know whether the OS granted a permission, so it stores
 * what *this device* reports; and this build has no native health SDK compiled
 * in, so the only true report is `unavailable_on_build` with
 * `SDK_NOT_INSTALLED`. That is written to the account rather than left blank,
 * because "the app never told us" and "the app told us it cannot" are different
 * facts — the second one is what makes the connector card in the settings screen
 * explain itself instead of showing a dead «اتصال» button.
 *
 * A user who later installs a build that does contain the SDK sees this row change
 * by itself: the status is whatever the new build reports, not a flag this screen
 * remembers.
 */
const STATUS_LABEL: Record<HealthConnectorState["status"], string> = {
  disconnected: "متصل نیست",
  needs_permission: "نیاز به اجازه",
  connected: "وصل است",
  syncing: "در حال همگام‌سازی",
  error: "خطا",
  unavailable_on_build: "در این نسخهٔ برنامه پشتیبانی نمی‌شود",
};

export function HealthConnectScreen() {
  const navigation = useNavigation();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const device = useSettingsStore((state) => state.device);

  const [connectors, setConnectors] = useState<HealthConnectorState[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const data = await settingsApi.healthConnectors();
      setConnectors(data.connectors);
    } catch {
      setConnectors([]);
      setNotice("وضعیت اتصال‌ها خوانده نشد (ورود به حساب لازم است).");
    } finally {
      setBusy(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const reportUnavailable = async (provider: HealthConnectorState["provider"]) => {
    setBusy(true);
    try {
      // Built by the adapter seam, so the same call reports `connected` the
      // moment a native SDK is compiled in — the screen never claims a state the
      // device did not give it.
      await settingsApi.reportHealthConnector(await buildConnectorReport(provider));
      setNotice(`وضعیت «در این نسخه پشتیبانی نمی‌شود» روی حساب ثبت شد.`);
      await load();
    } catch {
      setNotice("ثبت وضعیت ممکن نشد.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <SettingsHeader title="اتصال‌های سلامت" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        <SettingsNote>
          {device.healthConnectorAvailable
            ? "وضعیت از سیستم‌عامل خوانده می‌شود و همین‌جا گزارش می‌گردد."
            : "این نسخهٔ برنامه ماژول Health Connect را ندارد؛ هیچ داده‌ای همگام نمی‌شود. می‌توانید همین وضعیت را روی حساب ثبت کنید تا در دستگاه دیگر هم درست نمایش داده شود."}
        </SettingsNote>

        {notice ? <SettingsNote tone="warn">{notice}</SettingsNote> : null}

        {connectors.length === 0 && !busy ? (
          <SettingsGroup title="اتصال‌ها">
            <SettingsStateRow
              label="Health Connect (اندروید)"
              state="هرگز گزارش نشده"
              tone="neutral"
            />
            <SettingsStateRow
              label="Apple Health (آیفون)"
              state="هرگز گزارش نشده"
              tone="neutral"
              last
            />
          </SettingsGroup>
        ) : null}

        {connectors.map((connector, index) => (
          <SettingsGroup
            key={connector.provider}
            title={connector.provider === "health_connect" ? "Health Connect" : "Apple Health"}
            footer={
              connector.status === "unavailable_on_build" ? (
                <AppText variant="captionMd" color="tertiary" align="right">
                  برای فعال شدن، ماژول native سلامت باید در نسخهٔ برنامه باشد. پس از
                  نصب نسخهٔ پشتیبانی‌شده، این خودکار تغییر می‌کند.
                </AppText>
              ) : null
            }
          >
            <SettingsStateRow
              label="وضعیت"
              state={STATUS_LABEL[connector.status]}
              tone={
                connector.status === "connected"
                  ? "ok"
                  : connector.status === "error"
                    ? "bad"
                    : connector.status === "unavailable_on_build"
                      ? "warn"
                      : "neutral"
              }
            />
            <SettingsStateRow
              label="داده‌های همگام‌شده"
              state={`${connector.observation_count} رکورد`}
              tone="neutral"
            />
            <SettingsStateRow
              label="آخرین همگام‌سازی"
              state={connector.last_sync_at ?? "—"}
              tone="neutral"
              last
            />

            <View style={{ padding: theme.spacing[16], gap: theme.spacing[8] }}>
              {connector.status !== "unavailable_on_build" ? (
                <Button
                  title="ثبت وضعیت: در این نسخه پشتیبانی نمی‌شود"
                  variant="outline"
                  disabled={busy}
                  onPress={() => void reportUnavailable(connector.provider)}
                />
              ) : null}
              {connector.reported && connector.observation_count > 0 ? (
                <Button
                  title="قطع اتصال و حذف داده‌های همگام‌شده"
                  variant="destructive"
                  disabled={busy}
                  onPress={async () => {
                    setBusy(true);
                    try {
                      const result = await settingsApi.disconnectHealthConnector(connector.provider);
                      setNotice(
                        `اتصال قطع شد و ${result.observations_removed ?? 0} رکورد حذف گردید.`,
                      );
                      await load();
                    } catch {
                      setNotice("قطع اتصال ممکن نشد.");
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              ) : null}
            </View>
          </SettingsGroup>
        ))}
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
    },
  });
