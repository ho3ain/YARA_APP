import React, { useState } from "react";
import { View } from "react-native";

import { Avatar } from "@/src/components/avatar/Avatar";
import { AvatarPickerSheet } from "@/src/components/avatar/AvatarPickerSheet";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { avatarForSeed } from "@/src/lib/avatar/avatar.presets";
import { normalizeAvatarValue } from "@/src/lib/avatar/avatarValidation";
import type { AvatarValue } from "@/src/lib/avatar/avatar.types";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";

/**
 * P6 AVATAR LAB — DEV ONLY. NOT ROUTED.
 *
 * The avatar system gallery (P6 §57): every size, the fallback ladder,
 * malformed-value safety, deterministic presets and the canonical picker.
 * Never referenced from `navigation/` — excluded from production bundles
 * (P1–P5 convention, verified by export scan).
 */
const SIZES = ["xs", "sm", "md", "lg", "xl"] as const;

export function P6AvatarLabScreen() {
  const theme = useAppTheme();
  const fallbacks: Array<{
    title: string;
    value: AvatarValue | null;
    name?: string;
  }> = [
    {
      title: "کامل (رنگ + نماد)",
      value: { color: theme.colors.action.primary, icon: "Heart" },
      name: "علی کریمی",
    },
    { title: "بدون آواتار → حرف اول نام", value: null, name: "مریم رضایی" },
    { title: "بدون نام → پیش‌فرض ساکت", value: null },
    {
      title: "مقدار مخرب سرور → fallback امن",
      value: { color: "url(https://evil)", icon: "Bomb" as never },
      name: "سارا",
    },
    {
      title: "صورت‌حساب (is_self) → نماد کاربر",
      value: { color: null, icon: null },
      name: "خودم",
    },
  ];
  const [pickerOpen, setPickerOpen] = useState(false);
  const [picked, setPicked] = useState<AvatarValue | null>(null);
  const [seed] = useState("yara-lab-seed");

  return (
    <Screen scrollable>
      <Header title="آزمایشگاه آواتار P6" />

      <Card style={{ marginTop: theme.spacing[16] }}>
        <AppText variant="headingSm">اندازه‌ها (توکن‌های P6)</AppText>
        <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing[12] }}>
          {SIZES.map((size) => (
            <Avatar key={size} value={{ color: theme.colors.action.primary, icon: "Heart" }} size={size} />
          ))}
        </View>
      </Card>

      <Card style={{ marginTop: theme.spacing[16] }}>
        <AppText variant="headingSm">نردبان fallback</AppText>
        {fallbacks.map((row) => (
          <View
            key={row.title}
            style={{
              flexDirection: "row-reverse",
              alignItems: "center",
              gap: theme.spacing[12],
              marginBottom: theme.spacing[8],
            }}
          >
            <Avatar value={row.value} fallbackName={row.name} isSelf={row.title.includes("is_self")} size="md" />
            <AppText variant="captionMd" color="secondary" style={{ flex: 1 }}>
              {row.title}
            </AppText>
          </View>
        ))}
      </Card>

      <Card style={{ marginTop: theme.spacing[16] }}>
        <AppText variant="headingSm">پریست قطعی (seed ثابت)</AppText>
        <View style={{ flexDirection: "row", gap: theme.spacing[8], flexWrap: "wrap" }}>
          {["seed-a", "seed-b", "seed-c", "seed-d", "seed-e"].map((s) => (
            <Avatar key={s} value={avatarForSeed(s, theme)} size="lg" />
          ))}
        </View>
        <AppText variant="captionSm" color="tertiary">
          هوم seed → همان آواتار؛ برای لیست مراقبین و رندر آفلاین (§18).
        </AppText>
      </Card>

      <Card style={{ marginTop: theme.spacing[16] }}>
        <AppText variant="headingSm">انتخابگر کانونی (Sheet)</AppText>
        <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing[12] }}>
          <Avatar
            value={normalizeAvatarValue(picked)}
            fallbackName="علی کریمی"
            size="lg"
            label="آواتار من"
          />
          <Button title="انتخاب آواتار" onPress={() => setPickerOpen(true)} />
        </View>
      </Card>

      <AvatarPickerSheet
        visible={pickerOpen}
        value={picked}
        fallbackName="علی کریمی"
        onConfirm={(next) => {
          setPicked(next);
          setPickerOpen(false);
        }}
        onClose={() => setPickerOpen(false)}
      />
    </Screen>
  );
}
