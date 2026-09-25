import React, { useState } from "react";
import { ScrollView, View } from "react-native";

import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import {
  Illustration,
  type IllustrationName,
} from "@/src/components/illustration";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { OfflineBanner } from "@/src/components/feedback/OfflineBanner";
import { SuccessState } from "@/src/components/feedback/SuccessState";
import { haptics } from "@/src/lib/haptics";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import { useAppTheme } from "@/src/theme/useAppTheme";

/**
 * P3 PRODUCT POLISH LAB — DEV ONLY. NOT ROUTED.
 *
 * The illustration language gallery + the P3 state surfaces (Today empties,
 * success, offline). Never referenced from `navigation/` — excluded from
 * production bundles (verified by export scan, P1/P2 convention).
 */
const ALL_SCENES: IllustrationName[] = [
  "welcome",
  "reminder",
  "connect",
  "planEmpty",
  "history",
  "allDone",
  "noData",
  "offline",
  "errorState",
  "medication",
  "measurement",
  "progress",
  "support",
];

export function P3ProductPolishLabScreen() {
  const theme = useAppTheme();
  const themeMode = useSettingsStore((s) => s.local.themeMode);
  const reduceMotion = useSettingsStore((s) => s.local.reduceMotion);
  const setLocal = useSettingsStore((s) => s.setLocal);
  const [labeled, setLabeled] = useState(false);

  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <View style={{ gap: theme.spacing.md }}>
      <AppText variant="headingMd">{title}</AppText>
      {children}
    </View>
  );

  return (
    <Screen scrollable>
      <Header title="آزمایشگاه پالش محصول P3" showBack onBackPress={() => undefined} />
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing[16],
          gap: theme.spacing["4xl"],
        }}
      >
        <Section title="کنترل‌ها">
          <Button
            title={themeMode === "dark" ? "تم: تاریک → روشن" : "تم: روشن → تاریک"}
            variant="secondary"
            onPress={() => void setLocal({ themeMode: themeMode === "dark" ? "light" : "dark" })}
          />
          <Button
            title={reduceMotion ? "کاهش حرکت: روشن → خاموش" : "کاهش حرکت: خاموش → روشن"}
            variant="outline"
            onPress={() => void setLocal({ reduceMotion: !reduceMotion })}
          />
        </Section>

        <Section title="ILLUSTRATIONS — زبان واحد">
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: theme.spacing.md,
            }}
          >
            {ALL_SCENES.map((name) => (
              <View
                key={name}
                style={{
                  alignItems: "center",
                  gap: theme.spacing.xs,
                  width: 150,
                }}
              >
                <Illustration
                  name={name}
                  size="sm"
                  accessibilityLabel={labeled ? `تصویر ${name}` : undefined}
                />
                <AppText variant="captionMd" color="secondary">
                  {name}
                </AppText>
              </View>
            ))}
          </View>
          <Button
            title={labeled ? "دسترس‌پذیری: همگی informative" : "دسترس‌پذیری: همگی decorative"}
            variant="ghost"
            onPress={() => setLabeled((v) => !v)}
          />
        </Section>

        <Section title="EMPTY — با تصویرسازی">
          <EmptyState
            illustration="planEmpty"
            title="برنامه‌ای برای امروز ندارید"
            message="روز خوبی داشته باشید."
          />
          <EmptyState
            illustration="allDone"
            title="همهٔ کارهای امروز انجام شد"
            message="۳ مورد انجام شد"
          />
          <EmptyState
            illustration="noData"
            title="داده‌ای در این بازه ثبت نشده است"
            message="با تغییر بازهٔ زمانی، نتایج دیگری را می‌بینید."
          />
        </Section>

        <Section title="FEEDBACK — سمانتیک">
          <SuccessState
            title="برنامهٔ دارویی ثبت شد"
            message="به فهرست درمان شما اضافه شد."
          />
          <OfflineBanner visible queuedCount={3} />
          <Button
            title="هپتیک success"
            variant="outline"
            onPress={haptics.success}
          />
          <Button
            title="هپتیک selection"
            variant="ghost"
            onPress={haptics.selection}
          />
        </Section>
      </ScrollView>
    </Screen>
  );
}
