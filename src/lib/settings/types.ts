/**
 * The settings model, and the answer to the question every settings screen has
 * to decide honestly: where does this value live?
 *
 * Three scopes, and the distinction matters because it is what makes a setting
 * survive the thing the user expects it to survive:
 *
 *   `local`  — only meaningful on this device (haptics, motion, contrast, touch
 *              targets, the reminder style the *device* renders). Persisted in
 *              AsyncStorage; deliberately never uploaded.
 *   `server` — account-level facts that change what the server computes or sends
 *              (timezone, clock format, units, recorded-time policy, language,
 *              notification channels/categories, hide-medication-name). Cached
 *              locally so the UI is right on a cold start offline, and pushed back.
 *   `device` — not a preference at all: a reading of OS state (notification
 *              permission, exact-alarm, battery optimisation, connector
 *              availability). Always re-read, never written to the server, and
 *              never editable — a switch that pretends to grant a permission the
 *              OS refused is worse than no switch.
 */

export type SettingScope = "local" | "server" | "device";

export type ThemeMode = "light" | "dark" | "system";
export type YaraTheme = "classic" | "senior";
export type ClockFormat = "device" | "12h" | "24h";
export type WeightUnit = "kg" | "lb";
export type HeightUnit = "cm" | "ft_in";
export type RecordedTimePolicy = "scheduled" | "actual";
export type ReminderStyle = "large" | "standard" | "fullscreen";
export type BroadcastCategory = "product_news" | "health_tips" | "rewards" | "offers";

export type LocalSettings = {
  themeMode: ThemeMode;
  yaraTheme: YaraTheme;
  hapticsEnabled: boolean;
  reduceMotion: boolean;
  highContrast: boolean;
  largeTouchTargets: boolean;
  /** Which notification the device should use for treatment reminders. */
  reminder_sound: string;
};

export type ServerSettings = {
  timezone: string | null;
  clock_format: ClockFormat;
  weight_unit: WeightUnit;
  height_unit: HeightUnit;
  recorded_time_policy: RecordedTimePolicy;
  show_continuous_trends: boolean;
  country_code?: string;
  preferred_language?: string | null;
  /** `updated_at` from the last read, echoed back as `if_updated_after`. */
  updatedAt: number;
};

export type NotificationSettings = {
  email_enabled: boolean;
  push_enabled: boolean;
  sms_enabled: boolean;
  category_product_news: boolean;
  category_health_tips: boolean;
  category_rewards: boolean;
  category_offers: boolean;
  hide_medication_name: boolean;
  reminder_style: ReminderStyle;
  repeat_interval_minutes: number | null;
};

export type DeviceSettings = {
  notificationsGranted: boolean | null;
  /** Android-only; `null` where the OS gives no readable answer. */
  exactAlarmsAllowed: boolean | null;
  batteryOptimisationIgnored: boolean | null;
  healthConnectorAvailable: boolean;
  biometricAvailable: boolean;
};

export const DEFAULT_LOCAL_SETTINGS: LocalSettings = {
  themeMode: "system",
  yaraTheme: "classic",
  hapticsEnabled: true,
  reduceMotion: false,
  highContrast: false,
  largeTouchTargets: false,
  reminder_sound: "default",
};

export const DEFAULT_SERVER_SETTINGS: ServerSettings = {
  timezone: null,
  clock_format: "device",
  weight_unit: "kg",
  height_unit: "cm",
  recorded_time_policy: "scheduled",
  show_continuous_trends: false,
  country_code: "IR",
  preferred_language: "fa",
  updatedAt: 0,
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  email_enabled: true,
  push_enabled: true,
  sms_enabled: false,
  category_product_news: true,
  category_health_tips: true,
  category_rewards: true,
  category_offers: true,
  hide_medication_name: false,
  reminder_style: "standard",
  repeat_interval_minutes: null,
};

export const DEFAULT_DEVICE_SETTINGS: DeviceSettings = {
  notificationsGranted: null,
  exactAlarmsAllowed: null,
  batteryOptimisationIgnored: null,
  healthConnectorAvailable: false,
  biometricAvailable: false,
};

/** Where each setting lives — the single place this is written down. */
export const SETTING_SCOPE: Record<string, SettingScope> = {
  themeMode: "local",
  yaraTheme: "local",
  hapticsEnabled: "local",
  reduceMotion: "local",
  highContrast: "local",
  largeTouchTargets: "local",
  reminder_sound: "local",
  timezone: "server",
  clock_format: "server",
  weight_unit: "server",
  height_unit: "server",
  recorded_time_policy: "server",
  show_continuous_trends: "server",
  country_code: "server",
  preferred_language: "server",
  notification_channels: "server",
  notification_categories: "server",
  hide_medication_name: "server",
  reminder_style: "server",
  repeat_interval_minutes: "server",
  notificationsGranted: "device",
  exactAlarmsAllowed: "device",
  batteryOptimisationIgnored: "device",
  healthConnectorAvailable: "device",
  biometricAvailable: "device",
};

export const TIMEZONE_CHOICES: { value: string; label: string }[] = [
  { value: "device", label: "منطقهٔ زمانی دستگاه" },
  { value: "Asia/Tehran", label: "تهران (UTC+3:30)" },
  { value: "Asia/Kabul", label: "کابل (UTC+4:30)" },
  { value: "Asia/Dubai", label: "دبی (UTC+4)" },
  { value: "Europe/Berlin", label: "برلین (UTC+1/+2)" },
  { value: "UTC", label: "UTC" },
];
