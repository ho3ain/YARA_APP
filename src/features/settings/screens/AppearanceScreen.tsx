import { useNavigation } from "@react-navigation/native";
import React from "react";
import { ScrollView, StyleSheet } from "react-native";

import { SettingsHeader } from "../components/SettingsHeader";
import { Screen } from "@/src/components/layout/Screen";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import {
  SettingsGroup,
  SettingsRow,
  SettingsSelectRow,
  SettingsSwitchRow,
  type Choice,
} from "@/src/components/ui/SettingsControls";
import type { ThemeMode, YaraTheme } from "@/src/lib/settings/types";

/** Appearance is device-local, so it works offline and before sign-in too. */
const THEME_MODES: Choice<ThemeMode>[] = [
  { value: "system", label: "همراه سیستم" },
  { value: "light", label: "روشن" },
  { value: "dark", label: "تیره" },
];

const YARA_THEMES: Choice<YaraTheme>[] = [
  { value: "classic", label: "کلاسیک" },
  { value: "senior", label: "سالمندان" },
];

export function AppearanceScreen() {
  const navigation = useNavigation();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const local = useSettingsStore((state) => state.local);
  const setLocal = useSettingsStore((state) => state.setLocal);

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <SettingsHeader title="تم و ظاهر" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        <SettingsGroup title="حالت نمایش">
          <SettingsSelectRow
            icon="Sun"
            label="تم برنامه"
            value={local.themeMode}
            options={THEME_MODES}
            onChange={(mode) => void setLocal({ themeMode: mode })}
          />
          <SettingsSelectRow
            icon="Accessibility"
            label="نوع نمایش (YARA)"
            value={local.yaraTheme}
            options={YARA_THEMES}
            onChange={(yaraTheme) =>
              void setLocal(
                yaraTheme === "senior"
                  ? { yaraTheme, reduceMotion: true, largeTouchTargets: true }
                  : { yaraTheme },
              )
            }
            last
          />
        </SettingsGroup>

        <SettingsGroup title="دسترس‌پذیری">
          <SettingsSwitchRow
            label="کاهش حرکت‌های انیمیشنی"
            value={local.reduceMotion}
            onValueChange={(reduceMotion) => void setLocal({ reduceMotion })}
          />
          <SettingsSwitchRow
            label="کنتراست بالا"
            value={local.highContrast}
            onValueChange={(highContrast) => void setLocal({ highContrast })}
          />
          <SettingsSwitchRow
            label="هدف لمسی بزرگ‌تر"
            value={local.largeTouchTargets}
            onValueChange={(largeTouchTargets) => void setLocal({ largeTouchTargets })}
          />
          <SettingsSwitchRow
            label="لرزش (هپتیک)"
            value={local.hapticsEnabled}
            onValueChange={(hapticsEnabled) => void setLocal({ hapticsEnabled })}
            last
          />
        </SettingsGroup>

        {/* A live, non-interactive sample; it is not a button that does nothing. */}
        <SettingsGroup title="پیش‌نمایش">
          <SettingsRow icon="Bell" label="یادآور دارو — ساعت ۰۹:۰۰" last />
        </SettingsGroup>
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
