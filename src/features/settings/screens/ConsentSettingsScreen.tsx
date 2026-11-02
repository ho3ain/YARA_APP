import {
  LEGAL_DOCUMENT_LABELS,
  resolveLegalDocumentUrl,
  type LegalDocumentKey,
} from "@/src/config/support.config";
import { env } from "@/src/config/env";
import { toPersianDigits } from "@/src/lib/settings/format";

import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import {
  Linking, ScrollView, StyleSheet, View,
} from "react-native";

import { SettingsHeader } from "../components/SettingsHeader";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";
import {
  SettingsGroup,
  SettingsNote,
  SettingsRow,
  SettingsStateRow,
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
  const legalDocuments = LEGAL_DOCUMENT_KEYS.map((key) => ({ key, url: resolveLegalDocumentUrl(key) }))
    .filter((document): document is { key: LegalDocumentKey; url: string } => !!document.url);

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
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
          <SettingsRow
            icon="ShieldCheck"
            label={env.appName}
            value={`نسخه ${toPersianDigits(env.appVersion)}`}
            last={legalDocuments.length === 0}
          />
          {legalDocuments.map(({ key, url }, index) => (
            <SettingsRow
              key={key}
              icon="FileText"
              label={LEGAL_DOCUMENT_LABELS[key]}
              accessibilityRole="link"
              onPress={() => void Linking.openURL(url).catch(() => undefined)}
              last={index === legalDocuments.length - 1}
            />
          ))}
        </SettingsGroup>

        <SettingsGroup
          title="رضایت‌های قابل انتخاب"
          footer={
            <View style={{ gap: theme.spacing.sm }}>
              <AppText variant="captionMd" color="tertiary" align="right">
                خاموش‌کردن هر مورد، همان چیزی را که برای آن رضایت گرفته شده متوقف
                می‌کند: «پرسش‌نامه‌ها و پیام‌های سفارشی» ارسال‌های تبلیغاتی را می‌بندد،
                «دادهٔ سلامت» ساخت کد اشتراک و اتصال همگام‌سازی را.
              </AppText>
              {controlled.map((entry) => (
                <AppText key={entry.purpose} variant="captionMd" color="tertiary" align="right">
                  {`${entry.title}: ${entry.description}`}
                </AppText>
              ))}
            </View>
          }
        >
          {controlled.map((entry, index) => (
            <SettingsSwitchRow
              key={entry.purpose}
              label={entry.title}
              hint={entry.description}
              value={entry.granted}
              onValueChange={(next) => void write(entry, next)}
              testId={`switch-consent-${entry.purpose}`}
              disabled={saving !== null || loading}
              last={index === controlled.length - 1}
            />
          ))}
        </SettingsGroup>

        {locked.length > 0 ? (
          <SettingsGroup
            title="موارد لازم برای عملکرد برنامه"
            footer={
              <View style={{ gap: theme.spacing.sm }}>
                {locked.map((entry) => (
                  <AppText key={entry.purpose} variant="captionMd" color="tertiary" align="right">
                    {`${entry.title}: ${entry.description}`}
                  </AppText>
                ))}
              </View>
            }
          >
            {locked.map((entry, index) => (
              <SettingsStateRow
                key={entry.purpose}
                label={entry.title}
                state="همیشه لازم"
                last={index === locked.length - 1}
              />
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
    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing[48],
    },
  });
