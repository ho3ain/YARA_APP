import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React, { useCallback, useEffect, useState } from "react";
import { Linking, ScrollView, StyleSheet } from "react-native";

import { SettingsHeader } from "../components/SettingsHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import {
  SettingsGroup,
  SettingsSurface,
  SettingsNote,
  SettingsSelectRow,
  SettingsStateRow,
  SettingsSwitchRow,
  type Choice,
} from "@/src/components/ui/SettingsControls";
import {
  readNotificationPermission,
  REMINDER_CHANNEL_ID,
  sendTestNotification,
  syncReminderChannel,
} from "@/src/lib/settings/notificationChannel";
import { loadNotificationsModule } from "@/src/lib/settings/notificationsRuntime";
import { describeDeviceLimitation } from "@/src/lib/settings/deviceState";
import type {
  BroadcastCategory,
  NotificationSettings,
  ReminderStyle,
} from "@/src/lib/settings/types";

/**
 * «اعلان‌ها و یادآور‌ها».
 *
 * Three kinds of rows, and they are separated on purpose:
 *   - account-backed switches the server obeys (channels, categories,
 *     hide-medication-name, style, repeat interval) — these change what is sent,
 *     so they are written to `notification.preferences`;
 *   - device facts (OS permission) that the app can read but never grant, shown
 *     as state with an action that opens the system settings;
 *   - and the Android-specific limits (exact alarm, battery optimisation) that
 *     this build cannot read at all, shown as "not readable here" with the same
 *     escape hatch, rather than as a switch whose state is a guess.
 *
 * Turning the four categories off must never silence a treatment reminder. That
 * rule is enforced server-side by type (`REMINDER`/`ESCALATION` skip the category
 * layer) and re-stated in this UI so the user knows what they are switching off.
 */
/**
 * The four switches map onto the four *columns* on the server, and the field
 * names are shared on purpose (`category_health_tips` is both the API key and
 * the DB column) so a screen cannot drift away from what dispatch actually reads.
 */
const CATEGORIES: {
  field: `category_${BroadcastCategory}`;
  label: string;
  hint: string;
}[] = [
  { field: "category_product_news", label: "اخبار و قابلیت‌های جدید", hint: "تغییرهای مهم برنامه" },
  { field: "category_health_tips", label: "نکات سلامت", hint: "محتوای آموزشی عمومی" },
  { field: "category_rewards", label: "دربارهٔ امتیازها", hint: "طرح امتیاز و سطح شما" },
  { field: "category_offers", label: "پیشنهادها و تخفیف‌ها", hint: "همکاری‌ها و تعرفه‌ها" },
];

const STYLES: Choice<ReminderStyle>[] = [
  { value: "standard", label: "معمولی", hint: "اعلان عادی با اولویت بالا" },
  { value: "large", label: "درشت", hint: "متن بزرگ‌تر و اولویت حداکثری" },
  {
    value: "fullscreen",
    label: "تمام‌صفحه",
    hint: "حداکثر اولویت؛ بازکردن خودکار صفحه در این نسخه ممکن نیست",
  },
];

const REPEAT: Choice<number | -1>[] = [
  { value: -1, label: "بدون تکرار" },
  { value: 5, label: "هر ۵ دقیقه" },
  { value: 10, label: "هر ۱۰ دقیقه" },
  { value: 15, label: "هر ۱۵ دقیقه" },
  { value: 20, label: "هر ۲۰ دقیقه" },
  { value: 25, label: "هر ۲۵ دقیقه" },
];

export function NotificationSettingsScreen() {
  const navigation = useNavigation();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const notifications = useSettingsStore((state) => state.notifications);
  const setNotifications = useSettingsStore((state) => state.setNotifications);
  const localSound = useSettingsStore((state) => state.local.reminder_sound);
  const setLocal = useSettingsStore((state) => state.setLocal);
  const pull = useSettingsStore((state) => state.pull);
  const hydrated = useSettingsStore((state) => state.hydrated);

  const [permission, setPermission] = useState<{
    granted: boolean;
    canAsk: boolean;
    readable: boolean;
  } | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);

  const readPermission = useCallback(async () => {
    setPermission(await readNotificationPermission());
  }, []);

  useEffect(() => {
    if (hydrated) void pull();
  }, [hydrated, pull]);

  useFocusEffect(
    useCallback(() => {
      void readPermission();
    }, [readPermission]),
  );

  const toggle = (key: keyof NotificationSettings, next: boolean) => {
    void setNotifications({ [key]: next } as never).then(() =>
      // The channel carries the sound and the lock-screen rule, so any change
      // that touches them has to re-sync the channel, not just the row.
      syncReminderChannel(useSettingsStore.getState().notifications, localSound),
    );
  };

  return (
    <Screen contentPadding={0}>
      <SettingsHeader title="اعلان‌ها و یادآور‌ها" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        <SettingsGroup
          title="دسترسی دستگاه"
          footer={
            permission && !permission.granted ? (
              <Button
                title={permission.canAsk ? "اجازهٔ اعلان را بده" : "باز کردن تنظیمات برنامه"}
                variant="secondary"
                onPress={async () => {
                  if (permission.canAsk) {
                    // Only reachable in a Development Build (in Expo Go the
                    // gate makes `canAsk` false), so the shared lazy loader is
                    // safe here.
                    const { requestPermissionsAsync } = loadNotificationsModule();
                    await requestPermissionsAsync({
                      ios: { allowAlert: true, allowBadge: true, allowSound: true },
                    });
                  } else {
                    await Linking.openSettings();
                  }
                  await readPermission();
                }}
              />
            ) : null
          }
        >
          <SettingsStateRow
            label="مجوز اعلان‌ها"
            state={
              permission === null
                ? "در حال بررسی…"
                : permission.readable
                  ? permission.granted
                    ? "فعال است"
                    : "داده نشده"
                  : "در این پلتفرم قابل خواندن نیست"
            }
            tone={
              permission?.granted ? "ok" : permission?.readable ? "warn" : "neutral"
            }
          />
          <SettingsStateRow
            label="کانال اعلان درمان"
            state={`ساخته می‌شود: ${REMINDER_CHANNEL_ID}`}
            tone="neutral"
          />
          <SettingsStateRow
            label="هشدار دقیق (Exact alarms)"
            state="در این نسخه قابل خواندن نیست"
            tone="neutral"
            actionLabel="تنظیمات دستگاه"
            onAction={() => void Linking.openSettings()}
          />
          <SettingsStateRow
            label="بهینه‌سازی باتری"
            state="در این نسخه قابل خواندن نیست"
            tone="neutral"
            actionLabel="تنظیمات دستگاه"
            onAction={() => void Linking.openSettings()}
            last
          />
        </SettingsGroup>

        {permission && !permission.readable ? (
          <SettingsNote>{describeDeviceLimitation("notificationsGranted")}</SettingsNote>
        ) : null}

        <SettingsGroup
          title="کانال‌ها"
          footer={
            <AppText variant="captionMd" color="tertiary" align="right">
              بستن همهٔ کانال‌ها یادآورهای درمان را هم خاموش می‌کند؛ دسته‌بندی‌های
              پایین چنین اثری ندارند.
            </AppText>
          }
        >
          <SettingsSwitchRow
            label="اعلان روی گوشی (Push)"
            value={notifications.push_enabled}
            onValueChange={(value) => toggle("push_enabled", value)}
          />
          <SettingsSwitchRow
            label="ایمیل"
            value={notifications.email_enabled}
            onValueChange={(value) => toggle("email_enabled", value)}
          />
          <SettingsSwitchRow
            label="پیامک (SMS)"
            hint="در این نسخه فرستندهٔ پیامک پیکربندی نشده است"
            value={notifications.sms_enabled}
            onValueChange={(value) => toggle("sms_enabled", value)}
            last
          />
        </SettingsGroup>

        <SettingsGroup
          title="دسته‌بندی اعلان‌ها"
          footer={
            <AppText variant="captionMd" color="tertiary" align="right">
              این سوییچ‌ها فقط پیام‌های خبری/تبلیغاتی را فیلتر می‌کنند. یادآورِ دارو
              با خاموش‌کردن آن‌ها حذف نمی‌شود — این قانون در سرور اعمال می‌شود، نه
              فقط در این صفحه.
            </AppText>
          }
        >
          {CATEGORIES.map((category, index) => (
            <SettingsSwitchRow
              key={category.field}
              label={category.label}
              hint={category.hint}
              value={notifications[category.field]}
              onValueChange={(value) => toggle(category.field, value)}
              testId={`switch-${category.field}`}
              last={index === CATEGORIES.length - 1}
            />
          ))}
        </SettingsGroup>

        <SettingsGroup
          title="نحوهٔ نمایش یادآور"
          footer={
            <AppText variant="captionMd" color="tertiary" align="right">
              «مخفی کردن نام دارو» هم عنوان و متن اعلان را بی‌نام می‌کند و هم نمایش
              آن را در صفحهٔ قفل محدود می‌کند.
            </AppText>
          }
        >
          <SettingsSwitchRow
            label="مخفی کردن نام دارو"
            hint="عنوان و متن اعلان بی‌نام می‌شود"
            value={notifications.hide_medication_name}
            onValueChange={(value) => toggle("hide_medication_name", value)}
            testId="switch-hide_medication_name"
            disabledReason={undefined}
          />
          <SettingsSelectRow
            label="سبک اعلان"
            value={notifications.reminder_style}
            options={STYLES}
            onChange={(reminder_style) =>
              void setNotifications({ reminder_style }).then(() =>
                syncReminderChannel(
                  { ...notifications, reminder_style },
                  localSound,
                ),
              )
            }
          />
          <SettingsSelectRow
            label="صدای اعلان"
            hint="در این نسخه فقط صدای پیش‌فرض و بی‌صدا در دسترس‌اند (فایل صدای اختصاصی بسته‌بندی نشده است)"
            value={localSound as "default" | "none"}
            options={[
              { value: "default", label: "پیش‌فرض سیستم" },
              { value: "none", label: "بی‌صدا" },
            ]}
            onChange={(value) =>
              void setLocal({ reminder_sound: value }).then(() =>
                syncReminderChannel(notifications, value),
              )
            }
          />
          <SettingsSelectRow
            label="تکرار یادآور تا زمانی که انجام نشود"
            hint="فاصلهٔ بین یادآوری مجدد یک دوزِ انجام‌نشده"
            value={(notifications.repeat_interval_minutes ?? -1) as number}
            options={REPEAT}
            onChange={(value) =>
              void setNotifications({
                repeat_interval_minutes: value === -1 ? null : value,
              })
            }
            last
          />
        </SettingsGroup>

        <SettingsSurface style={{ padding: theme.spacing.lg }}>
          <AppText variant="bodyMd" align="right">
            یک ازمون برای اطمینان از رسیدن اعلان‌ها
          </AppText>
          <AppText variant="captionMd" color="tertiary" style={{ marginTop: theme.spacing.xs }} align="right">
            این پیام واقعی است و از همان کانال و با همان تنظیمات صدا و سبک شما
            ارسال می‌شود.
          </AppText>
          {testResult ? (
            <AppText
              variant="captionMd"
              style={{ marginTop: theme.spacing.sm, color: theme.colors.status.info }}
              align="right"
            >
              {testResult}
            </AppText>
          ) : null}
          <Button
            title="ارسال اعلان آزمایشی"
            variant="secondary"
            style={{ marginTop: theme.spacing[12] }}
            onPress={async () => {
              const result = await sendTestNotification(notifications);
              setTestResult(
                result.ok
                  ? "اعلان آزمایشی زمان‌بندی شد؛ چند لحظهٔ دیگر نمایش داده می‌شود."
                  : result.reason === "no_permission"
                    ? "مجوز اعلان داده نشده است، پس پیامی ارسال نمی‌شود."
                    : "اعلان محلی روی این پلتفرم پشتیبانی نمی‌شود.",
              );
            }}
          />
        </SettingsSurface>
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing[48] },
  });
