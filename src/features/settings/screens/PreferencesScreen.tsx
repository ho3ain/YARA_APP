import { useNavigation } from "@react-navigation/native";
import React, { useEffect } from "react";
import { ScrollView, StyleSheet } from "react-native";

import { SettingsHeader } from "../components/SettingsHeader";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import {
  HEIGHT_UNIT_LABELS,
  WEIGHT_UNIT_LABELS,
} from "@/src/lib/settings/measurementUnits";
import {
  DEFAULT_MEDICATION_DATABASE,
  MEDICATION_DATABASES,
} from "@/src/config/support.config";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import {
  SettingsGroup,
  SettingsNote,
  SettingsSelectRow,
  SettingsSwitchRow,
  type Choice,
} from "@/src/components/ui/SettingsControls";
import { TIMEZONE_CHOICES, type ClockFormat, type HeightUnit, type RecordedTimePolicy, type WeightUnit } from "@/src/lib/settings/types";

/**
 * «تنظیمات برنامه» — the account-backed preferences.
 *
 * These are on the server because something other than this screen reads them:
 * the timezone and the recorded-time policy decide when a dose counts as on time,
 * the units decide how a stored weight is displayed, and the language decides
 * what the emailed messages say. Keeping them local would make the app's numbers
 * disagree with the backend's, which is exactly the kind of drift a settings
 * screen hides until it hurts.
 *
 * Every switch writes through `setServer`, which is optimistic and rolls back on
 * failure; a 409 from another device re-pulls the account values and says so, so
 * the last writer never silently wins.
 */
const CLOCK: Choice<ClockFormat>[] = [
  { value: "device", label: "همراه دستگاه" },
  { value: "24h", label: "۲۴ ساعته" },
  { value: "12h", label: "۱۲ ساعته" },
];

const WEIGHT: Choice<WeightUnit>[] = [
  { value: "kg", label: WEIGHT_UNIT_LABELS.kg },
  { value: "lb", label: WEIGHT_UNIT_LABELS.lb },
];

const HEIGHT: Choice<HeightUnit>[] = [
  { value: "cm", label: HEIGHT_UNIT_LABELS.cm },
  { value: "ft_in", label: HEIGHT_UNIT_LABELS.ft_in },
];

const POLICY: Choice<RecordedTimePolicy>[] = [
  {
    value: "scheduled",
    label: "زمان برنامه‌ریزی‌شده",
    hint: "رکورد در همان روزی ثبت می‌شود که قرار بوده انجام شود",
  },
  {
    value: "actual",
    label: "زمان واقعی ثبت",
    hint: "رکورد در لحظه‌ای ثبت می‌شود که واقعاً انجام شده است",
  },
];

export function PreferencesScreen() {
  const navigation = useNavigation();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const server = useSettingsStore((state) => state.server);
  const setServer = useSettingsStore((state) => state.setServer);
  const sync = useSettingsStore((state) => state.sync);
  const lastError = useSettingsStore((state) => state.lastError);
  const pull = useSettingsStore((state) => state.pull);
  const hydrated = useSettingsStore((state) => state.hydrated);

  useEffect(() => {
    if (hydrated) void pull();
  }, [hydrated, pull]);

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <SettingsHeader title="تنظیمات برنامه" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        {sync === "syncing" ? <SettingsNote>در حال همگام‌سازی…</SettingsNote> : null}
        {lastError === "settings_changed_elsewhere" ? (
          <SettingsNote tone="warn">
            این مقادیر روی دستگاه دیگری تغییر کرده بودند؛ نسخهٔ فعلی حساب نمایش داده
            می‌شود تا تغییر آن‌ها از بین نرود.
          </SettingsNote>
        ) : null}

        {lastError === "settings_save_failed" ? (
          <SettingsNote tone="warn">
            ذخیره نشد. اتصال شبکه را بررسی کنید؛ مقدار قبلی دست‌نخورده مانده است.
          </SettingsNote>
        ) : null}

        <SettingsGroup
          title="زمان"
          footer={
            <AppText variant="captionMd" color="tertiary" align="right">
              منطقهٔ زمانی حساب، زمان‌بندی یادآور‌ها و «امروز»ی که می‌بینید را تعیین
              می‌کند. انتخاب «همراه دستگاه» یعنی همین که الان روی گوشی تنظیم است.
            </AppText>
          }
        >
          <SettingsSelectRow
            label="منطقهٔ زمانی"
            value={server.timezone ?? "device"}
            options={TIMEZONE_CHOICES.map((choice) => ({
              value: choice.value,
              label: choice.label,
            }))}
            onChange={(value) =>
              void setServer({ timezone: value === "device" ? null : value })
            }
            hint={sync === "syncing" ? "در حال همگام‌سازی…" : undefined}
          />
          <SettingsSelectRow
            label="قالب ساعت"
            value={server.clock_format}
            options={CLOCK}
            onChange={(clock_format) => void setServer({ clock_format })}
          />
          <SettingsSelectRow
            label="مبنای زمان ثبت رکورد"
            value={server.recorded_time_policy}
            options={POLICY}
            onChange={(recorded_time_policy) => void setServer({ recorded_time_policy })}
            last
          />
        </SettingsGroup>

        <SettingsGroup title="یکاها">
          <SettingsSelectRow
            label="واحد وزن"
            value={server.weight_unit}
            options={WEIGHT}
            onChange={(weight_unit) => void setServer({ weight_unit })}
          />
          <SettingsSelectRow
            label="واحد قد"
            value={server.height_unit}
            options={HEIGHT}
            onChange={(height_unit) => void setServer({ height_unit })}
            last
          />
        </SettingsGroup>

        <SettingsGroup
          title="امروز"
          footer={
            <AppText variant="captionMd" color="tertiary" align="right">
              نمایش روند پیوسته یعنی همان نمودارهای کوچکی که در کارت‌های «امروز»
              دیده می‌شوند.
            </AppText>
          }
        >
          <SettingsSwitchRow
            label="نمایش روند پیوسته در «امروز»"
            value={server.show_continuous_trends}
            onValueChange={(show_continuous_trends) =>
              void setServer({ show_continuous_trends })
            }
            last
          />
        </SettingsGroup>

        <SettingsGroup
          title="پایگاه دادهٔ دارو"
          footer={
            <AppText variant="captionMd" color="tertiary" align="right">
              فهرست داروها از پایگاه دارویی سرور خوانده می‌شود. در این نسخه تنها
              پایگاه ایران وجود دارد، بنابراین گزینهٔ دیگری برای انتخاب نیست.
            </AppText>
          }
        >
          <SettingsSelectRow
            label="کشور"
            value={server.country_code ?? DEFAULT_MEDICATION_DATABASE}
            options={MEDICATION_DATABASES.map((database) => ({
              value: database.code,
              label: database.label,
            }))}
            onChange={(country_code) => void setServer({ country_code })}
            last
          />
        </SettingsGroup>

        <SettingsGroup
          title="زبان"
          footer={
            <AppText variant="captionMd" color="tertiary" align="right">
              زبان حساب، زبان پیام‌های ایمیلی (خروجی اطلاعات، کدهای بازیابی) را هم
              تعیین می‌کند. زبان رابط برنامه از همین نسخهٔ برنامه می‌آید.
            </AppText>
          }
        >
          <SettingsSelectRow
            label="زبان پیام‌ها"
            value={(server.preferred_language ?? "fa") as "fa" | "en"}
            options={[
              { value: "fa", label: "فارسی" },
              { value: "en", label: "English" },
            ]}
            onChange={(preferred_language) => void setServer({ preferred_language })}
            last
          />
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
