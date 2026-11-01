import {
  LEGAL_DOCUMENT_LABELS,
  resolveLegalDocumentUrl,
  type LegalDocumentKey,
} from "@/src/config/support.config";
import { env } from "@/src/config/env";
import { toPersianDigits } from "@/src/lib/settings/format";
import { AppIcon } from "@/src/components/ui/AppIcon";

import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import {
  Linking, ScrollView, StyleSheet, View,
  Pressable,
} from "react-native";

import { SettingsHeader } from "../components/SettingsHeader";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";
import {
  SettingsGroup,
  SettingsNote,
  SettingsSwitchRow,
} from "@/src/components/ui/SettingsControls";
import { settingsApi, type ConsentEntry } from "@/src/lib/api/endpoints/settings";

const LEGAL_DOCUMENT_KEYS = Object.keys(LEGAL_DOCUMENT_LABELS) as LegalDocumentKey[];

/**
 * «حریم خصوصی و رضایت‌نامه‌ها» — the consent matrix, read from the server.
 *
 * Why this screen is not local state with a toggle: a consent is a record about
 * what was agreed, against which text, on what date — so it has to be stored
 * where the data is, and it has to be readable when someone asks "what did this
 * account agree to?". Two consequences the UI has to show rather than hide:
 *
 *   - a row with no stored grant is **off**, not "on by default" — the app must
 *     not act as if silence was agreement;
 *   - `essential` is not a switch. The treatment features need that permission;
 *     presenting a toggle that cannot turn it off is a fake control, so it is
 *     rendered as a locked row with its reason.
 *
 * When the policy text is revised, `needs_reask` comes back from the server and
 * the screen says "this answer was given to an older text" and asks again, instead
 * of quietly treating an old yes as a new yes.
 */
export function ConsentSettingsScreen() {
  const navigation = useNavigation();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const [entries, setEntries] = useState<ConsentEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setEntries(await settingsApi.consents());
      setError(null);
    } catch {
      setError("دریافت وضعیت رضایت‌نامه‌ها ممکن نشد. اتصال و نسخهٔ برنامه را بررسی و دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const write = async (entry: ConsentEntry, granted: boolean) => {
    setSaving(entry.purpose);
    try {
      const next = await settingsApi.updateConsents([
        {
          purpose: entry.purpose,
          granted,
          policy_version: CURRENT_POLICY_VERSION,
        },
      ]);
      setEntries(next);
      setError(null);
    } catch {
      setError("نتیجهٔ ذخیره مشخص نیست؛ برای دیدن وضعیت فعلی دوباره بارگذاری کنید.");
    } finally {
      setSaving(null);
    }
  };

  const reask = entries.some((entry) => entry.needs_reask);
  const controlled = entries.filter((entry) => entry.user_controlled);
  const locked = entries.filter((entry) => !entry.user_controlled);

  return (
    <Screen contentPadding={0}>
      <SettingsHeader title="حریم خصوصی و رضایت‌نامه‌ها" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        {reask ? (
          <SettingsNote tone="warn">
            متن رضایت‌نامه تغییر کرده است. پاسخ‌هایی که به متن قبلی داده شده‌اند
            معتبر شمرده نمی‌شوند؛ لطفاً دوباره تصمیم بگیرید.
          </SettingsNote>
        ) : null}

        {error ? (
          <>
            <SettingsNote tone="warn">{error}</SettingsNote>
            <Button title="بارگذاری دوباره" variant="outline" onPress={() => void load()} disabled={loading || saving !== null} />
          </>
        ) : null}
        {loading && entries.length === 0 ? (
          <AppText variant="bodyMd" color="secondary" align="right">
            در حال بارگذاری…
          </AppText>
        ) : null}

        <SettingsGroup title="دربارهٔ برنامه و متون حقوقی">
          <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md, paddingVertical: theme.spacing.md }}>
            <AppIcon name="ShieldCheck" size={34} color={theme.colors.text.primary} />
            <View style={{ flex: 1 }}>
              <AppText variant="labelLg" align="right">{env.appName}</AppText>
              <AppText variant="captionMd" color="tertiary" align="right">
                {`نسخه ${toPersianDigits(env.appVersion)}`}
              </AppText>
            </View>
          </View>
          {LEGAL_DOCUMENT_KEYS.map((key) => {
            const url = resolveLegalDocumentUrl(key);
            if (!url) return null;
            return (
              <Pressable
                key={key}
                accessibilityRole="link"
                accessibilityLabel={LEGAL_DOCUMENT_LABELS[key]}
                onPress={() => void Linking.openURL(url).catch(() => undefined)}
                style={{ paddingVertical: 14 }}
              >
                <AppText variant="bodyMd" align="right">{LEGAL_DOCUMENT_LABELS[key]}</AppText>
              </Pressable>
            );
          })}
        </SettingsGroup>

        <SettingsGroup
          title="رضایت‌های قابل انتخاب"
          footer={
            <AppText variant="captionMd" color="tertiary" align="right">
              خاموش‌کردن هر مورد، همان چیزی را که برای آن رضایت گرفته شده متوقف
              می‌کند: «پرسش‌نامه‌ها و پیام‌های سفارشی» ارسال‌های تبلیغاتی را می‌بندد،
              «دادهٔ سلامت» ساخت کد اشتراک و اتصال همگام‌سازی را.
            </AppText>
          }
        >
          {controlled.map((entry, index) => (
            <SettingsSwitchRow
              key={entry.purpose}
              label={entry.title}
              hint={entry.granted && !entry.needs_reask ? "فعال است" : entry.description}
              value={entry.granted}
              onValueChange={(next) => void write(entry, next)}
              testId={`switch-consent-${entry.purpose}`}
              disabled={saving !== null || loading}
              last={index === controlled.length - 1}
            />
          ))}
        </SettingsGroup>

        {locked.length > 0 ? (
          <SettingsGroup title="موارد لازم برای عملکرد برنامه">
            {locked.map((entry, index) => (
              <View key={entry.purpose}>
                <View style={styles.lockedRow}>
                  <AppText variant="bodyMd" align="right" style={{ flex: 1 }}>
                    {entry.title}
                  </AppText>
                  <AppText variant="captionMd" color="tertiary" align="left">
                    همیشه لازم
                  </AppText>
                </View>
                <AppText
                  variant="captionMd"
                  color="tertiary"
                  style={{ marginBottom: theme.spacing[12] }}
                  align="right"
                >
                  {entry.description}
                </AppText>
                {index < locked.length - 1 ? (
                  <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: theme.colors.border.secondary }} />
                ) : null}
              </View>
            ))}
          </SettingsGroup>
        ) : null}

        {entries.some((entry) => entry.document) ? (
          <Button
            title="متن کامل رضایت‌نامه"
            variant="outline"
            onPress={() => {
              const doc = entries.find((entry) => entry.document?.url)?.document?.url;
              if (doc) void Linking.openURL(doc);
            }}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

/**
 * The version the client is showing text for. The server rejects a write whose
 * version does not match this client's reviewed copy, the response adapter
 * refuses to enable consent controls. The server should also enforce this on
 * writes to protect against a policy change between loading and submission.
 */
const CURRENT_POLICY_VERSION = "v1.1";

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing[48] },
    lockedRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingTop: theme.spacing[12],
      paddingHorizontal: theme.spacing[16],
    },
  });
