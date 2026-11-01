import { useNavigation } from "@react-navigation/native";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { SettingsHeader } from "../components/SettingsHeader";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import {
  SettingsGroup,
  SettingsNote,
  SettingsSelectRow,
  SettingsSwitchRow,
  type Choice,
} from "@/src/components/ui/SettingsControls";
import type { ThemeMode, YaraTheme } from "@/src/lib/settings/types";

/**
 * «تم و ظاهر» — everything here is device-local by design.
 *
 * Theme mode, contrast, motion and touch targets change how *this* screen draws,
 * and the server has no business storing them: they must work signed-out, offline
 * and before the first network response. They are also the settings that were
 * previously broken in the app (mode kept in `useState`, so a restart reset it),
 * and the preview below is not decorative — it renders with the live theme object,
 * so what the preview shows is exactly what the rest of the app will show.
 */
const THEME_MODES: Choice<ThemeMode>[] = [
  { value: "system", label: "همراه سیستم", hint: "بر اساس تنظیمات دستگاه" },
  { value: "light", label: "روشن" },
  { value: "dark", label: "تیره" },
];

const YARA_THEMES: Choice<YaraTheme>[] = [
  { value: "classic", label: "کلاسیک", hint: "اندازهٔ معمول متن و آیکون‌ها" },
  {
    value: "senior",
    label: "سالمندان",
    hint: "متن درشت‌تر، هدف لمسی بزرگ‌تر، حرکت کمتر",
  },
];

export function AppearanceScreen() {
  const navigation = useNavigation();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const local = useSettingsStore((state) => state.local);
  const setLocal = useSettingsStore((state) => state.setLocal);

  const senior = local.yaraTheme === "senior";

  return (
    <Screen contentPadding={0}>
      <SettingsHeader title="تم و ظاهر" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        <SettingsNote>
          این تنظیمات فقط روی همین دستگاه ذخیره می‌شوند و به سرور فرستاده نمی‌شوند؛
          با همین دلیل بدون اینترنت و پیش از ورود به حساب هم کار می‌کنند.
        </SettingsNote>

        <SettingsGroup title="حالت نمایش">
          <SettingsSelectRow
            label="تم برنامه"
            value={local.themeMode}
            options={THEME_MODES}
            onChange={(mode) => void setLocal({ themeMode: mode })}
          />
          <SettingsSelectRow
            label="نوع نمایش (YARA)"
            hint={senior ? "متن درشت‌تر و فاصلهٔ بیشتر در سراسر برنامه" : undefined}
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

        <SettingsGroup
          title="دسترس‌پذیری"
          footer={
            <AppText variant="captionMd" color="tertiary" align="right">
              این گزینه‌ها روی کل برنامه اثر می‌گذارند، نه فقط روی همین صفحه.
            </AppText>
          }
        >
          <SettingsSwitchRow
            label="کاهش حرکت‌های انیمیشنی"
            hint="جلوها از انیمیشن‌ها و جابه‌جایی‌های نرم"
            value={local.reduceMotion}
            onValueChange={(reduceMotion) => void setLocal({ reduceMotion })}
          />
          <SettingsSwitchRow
            label="کنتراست بالا"
            hint="متن‌های کم‌رنگ و خط‌های جداکننده پررنگ‌تر می‌شوند"
            value={local.highContrast}
            onValueChange={(highContrast) => void setLocal({ highContrast })}
          />
          <SettingsSwitchRow
            label="هدف لمسی بزرگ‌تر"
            hint="ارتفاع ردیف‌ها و دکمه‌ها بیشتر می‌شود"
            value={local.largeTouchTargets}
            onValueChange={(largeTouchTargets) => void setLocal({ largeTouchTargets })}
          />
          <SettingsSwitchRow
            label="لرزش (هپتیک)"
            hint="بازخورد لمسی هنگام ثبت یادآور و تأیید کارها"
            value={local.hapticsEnabled}
            onValueChange={(hapticsEnabled) => void setLocal({ hapticsEnabled })}
            last
          />
        </SettingsGroup>

        <SettingsGroup title="پیش‌نمایش">
          <View style={styles.preview}>
            <AppText variant="headingMd" align="right">
              یادآور دارو — ساعت ۰۹:۰۰
            </AppText>
            <AppText variant="bodyMd" color="secondary" style={{ marginTop: theme.spacing.xs }} align="right">
              متن، آیکون و اندازهٔ لمس با همین تنظیمات تغییر می‌کند.
            </AppText>
            <View style={{ marginTop: theme.spacing[16] }}>
              <Button title="انجام شد" variant="primary" onPress={() => undefined} />
            </View>
          </View>
        </SettingsGroup>
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing[48] },
    preview: {
      padding: theme.spacing[16],
    },
  });
