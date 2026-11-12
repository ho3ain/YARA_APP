import React, { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, View } from "react-native";

import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { AnimatedView } from "@/src/components/motion/AnimatedView";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Dialog } from "@/src/components/ui/Dialog";
import { Sheet } from "@/src/components/ui/Sheet";
import { SuccessState } from "@/src/components/feedback/SuccessState";
import { ProgressChartCard } from "@/src/features/progress/components/charts/ProgressChartCard";
import { celebrate } from "@/src/lib/celebration";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { ProgressChart } from "@/src/lib/api/endpoints/progress";

/**
 * P5 PREMIUM LAB — DEV ONLY. NOT ROUTED.
 *
 * The P5 axis gallery: visualization states (§31), the celebration hierarchy
 * (§32), transition presets (§33) and a long-list stress row (§34). Never
 * referenced from `navigation/` — excluded from production bundles
 * (P1–P4 convention, verified by export scan).
 */

const FIXED_DAYS = ["2026-05-09", "2026-05-10", "2026-05-11", "2026-05-12", "2026-05-13"];

function fixtureLineChart(): ProgressChart {
  return {
    id: "lab-bp",
    section_id: "vitals",
    title: "فشار خون (فیکسچر لَب)",
    type: "line",
    summary: { label: "آخرین", value: 128, unit: "mmhg" },
    axis: { unit: "mmhg", min: 60, max: 180 },
    series: [
      {
        id: "systolic",
        label: "سیستولیک",
        color_key: "primary",
        points: FIXED_DAYS.map((day, i) => ({
          day_key: day,
          value: [132, null, 129, 131, 128][i],
        })),
      },
    ],
    empty: false,
  };
}

function fixtureBarChart(): ProgressChart {
  return {
    ...fixtureLineChart(),
    id: "lab-steps",
    title: "گام‌ها (فیکسچر لَب)",
    type: "bar",
    summary: { label: "میانگین", value: 5400, unit: "step" },
    series: [
      {
        id: "steps",
        label: "گام",
        color_key: "accent",
        points: FIXED_DAYS.map((day, i) => ({ day_key: day, value: 3000 + i * 900 })),
      },
    ],
  };
}

const STRESS_ROWS = Array.from({ length: 500 }, (_, i) => `ردیف ${i + 1} — داده پایدار لَب`);

export function P5PremiumLabScreen() {
  const theme = useAppTheme();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [revealKey, setRevealKey] = useState(0);

  const chart = useMemo(() => fixtureLineChart(), []);
  const barChart = useMemo(() => fixtureBarChart(), []);
  const renderStressRow = useCallback(
    ({ item }: { item: string }) => (
      <View style={{ paddingVertical: theme.spacing[8], borderBottomWidth: 1, borderBottomColor: theme.colors.border.secondary }}>
        <AppText variant="bodySm">{item}</AppText>
      </View>
    ),
    [theme],
  );

  return (
    <Screen scrollable>
      <Header title="آزمایشگاه P5" />

      <Card style={{ marginTop: theme.spacing[16] }}>
        <AppText variant="headingSm">§31 — حالت‌های نمودار (فیکسچر ثابت)</AppText>
        <ProgressChartCard
          chart={chart}
          range="last_7_days"
          direction="rtl"
          onRequestHide={() => undefined}
          onRequestRangeChange={() => undefined}
          openMenu={false}
          onMenuOpened={() => undefined}
          onMenuClosed={() => undefined}
        />
        <ProgressChartCard
          chart={barChart}
          range="last_7_days"
          direction="rtl"
          onRequestHide={() => undefined}
          onRequestRangeChange={() => undefined}
          openMenu={false}
          onMenuOpened={() => undefined}
          onMenuClosed={() => undefined}
        />
        <AppText variant="captionMd" color="tertiary">
          کنتراست سری‌ها با گیت خودکار visual/contrast.test.ts قفل شده است.
        </AppText>
      </Card>

      <Card style={{ marginTop: theme.spacing[16] }}>
        <AppText variant="headingSm">§32 — سطوح جشن</AppText>
        <View style={{ flexDirection: "row", gap: theme.spacing[8], flexWrap: "wrap" }}>
          <Button title="سطح ۰ — micro" variant="outline" onPress={() => celebrate("treatmentMilestone" as never)} />
          <Button title="سطح ۱ — ذخیره" onPress={() => celebrate("measurementSaved")} />
        </View>
        <AppText variant="captionMd" color="tertiary">
          Level 2 فقط برای مایلستون واقعی محصول رزرو است — فیک فایر ممنوع (§5.3).
        </AppText>
        {showSuccess ? (
          <AnimatedView enter="fadeUp">
            <SuccessState title="ذخیره شد" message="تأیید معنایی + liveRegion، بدون کانفتی." />
          </AnimatedView>
        ) : null}
        <Button
          title={showSuccess ? "پنهان" : "نمایش SuccessState"}
          variant="ghost"
          onPress={() => setShowSuccess((v) => !v)}
        />
      </Card>

      <Card style={{ marginTop: theme.spacing[16] }}>
        <AppText variant="headingSm">§33 — ترنزیشن‌ها (توکن‌های P2)</AppText>
        <View style={{ flexDirection: "row", gap: theme.spacing[8], flexWrap: "wrap" }}>
          <Button title="شیت" variant="outline" onPress={() => setSheetOpen(true)} />
          <Button title="دیالوگ" variant="outline" onPress={() => setDialogOpen(true)} />
          <Button
            title="fadeUp دوباره"
            variant="ghost"
            onPress={() => setRevealKey((k) => k + 1)}
          />
        </View>
        <AnimatedView key={revealKey} enter="fadeUp">
          <AppText variant="bodySm">ورود کلیدی — همان پریست Intro (P3).</AppText>
        </AnimatedView>
      </Card>

      <Card style={{ marginTop: theme.spacing[16] }}>
        <AppText variant="headingSm">§34 — استرس لیست (۵۰۰ ردیف)</AppText>
        <FlatList
          data={STRESS_ROWS}
          keyExtractor={(item) => item}
          renderItem={renderStressRow}
          scrollEnabled={false}
          initialNumToRender={12}
        />
      </Card>

      <Sheet visible={sheetOpen} onClose={() => setSheetOpen(false)} title="شیت لَب">
        <AppText variant="bodyMd">
          شیت کانونی P2 با سقف عرض تبلتی P4 (۶۴۰) — روی موبایل تمام‌عرض.
        </AppText>
      </Sheet>
      <Dialog
        visible={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="دیالوگ لَب"
      >
        <AppText variant="bodyMd">سمانتیک dialog از P1 — بدون سیستم موازی.</AppText>
      </Dialog>
      <Pressable onPress={() => undefined} accessibilityRole="button" accessibilityLabel="فضای لمسی پایانی لَب">
        <AppText variant="captionSm" color="tertiary" align="center">
          فقط توسعه — مسیردهی نشده
        </AppText>
      </Pressable>
    </Screen>
  );
}
