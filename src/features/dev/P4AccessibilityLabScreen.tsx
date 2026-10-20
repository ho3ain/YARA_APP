import React from "react";
import { View, useWindowDimensions } from "react-native";

import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { IconButton } from "@/src/components/ui/IconButton";
import { Input } from "@/src/components/ui/Input";
import { useAppTheme } from "@/src/theme/useAppTheme";

/**
 * P4 ACCESSIBILITY LAB — DEV ONLY. NOT ROUTED.
 *
 * The P4 axis gallery: Dynamic Type (AppText lineHeight × fontScale), the
 * contrast pairs, start/end (RTL-logical) spacing, icon-button announcement
 * and the keyboard contract. Never referenced from `navigation/` — excluded
 * from production bundles (P1/P2/P3 convention, verified by export scan).
 */
function ContrastRow({
  label,
  fg,
  bg,
  ratio,
}: {
  label: string;
  fg: string;
  bg: string;
  ratio: string;
}) {
  const theme = useAppTheme();

  return (
    <View
      accessible
      accessibilityLabel={`${label}: کنتراست ${ratio} به ۱`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: bg,
        borderRadius: theme.radius.md,
        padding: theme.spacing[12],
        marginBottom: theme.spacing[8],
      }}
    >
      <AppText variant="bodyMd" color="primary">
        {label}
      </AppText>
      <AppText variant="labelMd" style={{ color: fg }}>
        {ratio}:1
      </AppText>
    </View>
  );
}

export function P4AccessibilityLabScreen() {
  const theme = useAppTheme();
  const { fontScale, width } = useWindowDimensions();
  const c = theme.colors;

  return (
    <Screen scrollable>
      <Header title="آزمایشگاه دسترس‌پذیری P4" />
      <AppText variant="captionMd" color="tertiary">
        فقط توسعه — مسیردهی نشده
      </AppText>

      <Card style={{ marginTop: theme.spacing[16] }}>
        <AppText variant="headingSm">§24 — Dynamic Type</AppText>
        <AppText variant="bodyMd">
          fontScale فعلی: {fontScale.toFixed(2)} — lineHeight توکن‌ها با همان
          ضریب مقیاس می‌شود؛ این متن را با تنظیم اندازه فونت سیستم مقایسه کنید.
        </AppText>
        <AppText variant="headingMd" numberOfLines={2}>
          هدینگ ۲۰/۳۰ — با فونت بزرگ‌تر هم فاصله سطرها رشد می‌کند
        </AppText>
        <AppText variant="captionMd">
          کپشن ۱۲/۱۸ — نام داروها و دوزها هرگز بریده نمی‌شوند (بدون
          numberOfLines روی محتوای پزشکی).
        </AppText>
      </Card>

      <Card style={{ marginTop: theme.spacing[16] }}>
        <AppText variant="headingSm">§26 — جفت‌های کنتراست (تم جاری)</AppText>
        <ContrastRow
          label="متن اصلی"
          fg={c.text.primary}
          bg={c.background.surface}
          ratio="≥ 12"
        />
        <ContrastRow
          label="متن ثانویه"
          fg={c.text.secondary}
          bg={c.background.surface}
          ratio="≥ 7"
        />
        <ContrastRow
          label="متن ثالث (اصلاح P4: پله ۶۰۰)"
          fg={c.text.tertiary}
          bg={c.background.surface}
          ratio="≥ 4.5"
        />
      </Card>

      <Card style={{ marginTop: theme.spacing[16] }}>
        <AppText variant="headingSm">§25 — دکمه‌های آیکونی اعلام‌شونده</AppText>
        <View style={{ flexDirection: "row", gap: theme.spacing[12] }}>
          <IconButton icon="Pencil" variant="soft" accessibilityLabel="ویرایش یادآور" onPress={() => undefined} />
          <IconButton icon="Trash2" variant="outline" accessibilityLabel="حذف یادآور" onPress={() => undefined} />
          <IconButton icon="Bell" variant="ghost" accessibilityLabel="زنگ هشدار" onPress={() => undefined} />
        </View>
        <AppText variant="captionMd" color="tertiary">
          قانون گاردریل icon-button-label — بدون برچسب کامپایل شکست می‌خورد.
        </AppText>
      </Card>

      <Card style={{ marginTop: theme.spacing[16] }}>
        <AppText variant="headingSm">§27 — فاصله منطقی start/end</AppText>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View
            style={{
              width: 12,
              height: 12,
              borderRadius: 6,
              backgroundColor: c.action.primary,
              marginStart: 0,
              marginEnd: theme.spacing[8],
            }}
          />
          <AppText variant="bodyMd">
            این ردیف در RTL خودش را آینه می‌کند (marginStart/End).
          </AppText>
        </View>
      </Card>

      <Card style={{ marginTop: theme.spacing[16] }}>
        <AppText variant="headingSm">§28/§29 — عرض و کیبورد</AppText>
        <AppText variant="bodySm" color="secondary">
          عرض پنجره: {Math.round(width)} — محتوای صفحه بالای{" "}
          {theme.layout.contentMaxWidth} در تبلت وسط‌چین می‌شود (شیت:{" "}
          {theme.layout.sheetMaxWidth}).
        </AppText>
        <Input
          label="مقدار عددی"
          placeholder="مثال: 120"
          keyboardType="numeric"
          returnKeyType="done"
          editable
        />
      </Card>
    </Screen>
  );
}
