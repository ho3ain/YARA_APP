/**
 * Honest, visible list of the prerequisites that CANNOT be fixed in the APP.
 *
 * These are backend / external gaps verified during the audit. Rendering them
 * here prevents anyone from concluding «the app is finished» while a server
 * capability is still missing. Nothing here is a button or a promise.
 */

import React from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

export const BACKEND_PRECONDITIONS: readonly string[] = [
  "هیچ GETـای برای «اشتراک فعلی»، «تاریخچهٔ کیف پول» و «فهرست سفارشها» وجود ندارد",
  "هیچ GETـای برای فهرست رضایتها و فهرست فایلهای یک پرونده وجود ندارد",
  "هیچ مسیر فایلی با نقش «داروساز» تعریف نشده است (مربوط به پنل)",
  "مجوز consultation.commerce.manage در Migrationـها seed نشده است (مربوط به پنل)",
  "مدت اعتبار نمایشگر امن (viewer_ttl_seconds) همچنان تعیین نشده است",
  "درگاه پرداخت، اسکنر فایل و متون حقوقی نیازمند تأمین/تأیید خارجیاند",
];

export function BackendPreconditionsNotice() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <Card variant="flat" padding="md" style={styles.card} testID="backend-preconditions-notice">
      <View style={styles.head}>
        <AppIcon name="ShieldAlert" size={theme.icons.sm} color={theme.colors.text.secondary} />
        <AppText variant="labelLg" weight="semibold" style={styles.title}>
          پیشنیازهای بکاند (خارج از اپ)
        </AppText>
        <Chip label="اطلاعرسانی" variant="neutral" size="sm" />
      </View>
      {BACKEND_PRECONDITIONS.map((item) => (
        <AppText key={item} variant="captionMd" color="secondary" style={styles.line}>
          {`• ${item}`}
        </AppText>
      ))}
    </Card>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    card: { gap: theme.spacing.xs },
    head: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.sm },
    title: { flex: 1, textAlign: "right" },
    line: { textAlign: "right" },
  });
