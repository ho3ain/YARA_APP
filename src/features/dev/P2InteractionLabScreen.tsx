import React, { useState } from "react";
import { ScrollView, View } from "react-native";

import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import { Sheet } from "@/src/components/ui/Sheet";
import { AnimatedPressable } from "@/src/components/motion/AnimatedPressable";
import { AnimatedView } from "@/src/components/motion/AnimatedView";
import { haptics } from "@/src/lib/haptics";
import { useMotion } from "@/src/lib/motion/accessibility";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import { useAppTheme } from "@/src/theme/useAppTheme";

/**
 * P2 INTERACTION LAB — DEV ONLY. NOT ROUTED.
 *
 * The visual/interaction laboratory for the P2 motion system: press
 * primitives, motion presets, the canonical Sheet (drag dismissal, keyboard,
 * scrollable body), semantic haptics — each against the live reduce-motion
 * and theme toggles. Never referenced from `navigation/` (excluded from
 * production bundles — verified by `expo export` bundle scan).
 */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useAppTheme();
  return (
    <View style={{ gap: theme.spacing.md }}>
      <AppText variant="headingMd">{title}</AppText>
      {children}
    </View>
  );
}

export function P2InteractionLabScreen() {
  const theme = useAppTheme();
  const motion = useMotion();
  const themeMode = useSettingsStore((s) => s.local.themeMode);
  const reduceMotion = useSettingsStore((s) => s.local.reduceMotion);
  const setLocal = useSettingsStore((s) => s.setLocal);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetTall, setSheetTall] = useState(false);
  const [showMotion, setShowMotion] = useState(true);



  return (
    <Screen scrollable>
      <Header title="آزمایشگاه تعامل P2" showBack onBackPress={() => undefined} />
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing[16],
          gap: theme.spacing["4xl"],
        }}
      >
        <Section title="کنترل‌ها">
          <View style={{ gap: theme.spacing.sm }}>
            <Button
              title={themeMode === "dark" ? "تم: تاریک → روشن" : "تم: روشن → تاریک"}
              variant="secondary"
              onPress={() => void setLocal({ themeMode: themeMode === "dark" ? "light" : "dark" })}
            />
            <Button
              title={
                reduceMotion
                  ? "کاهش حرکت: روشن → خاموش"
                  : "کاهش حرکت: خاموش → روشن"
              }
              variant="outline"
              onPress={() => void setLocal({ reduceMotion: !reduceMotion })}
            />
            <AppText variant="captionMd" color="secondary">
              reduced={String(motion.reduced)} — همهٔ انیمیشن‌های این صفحه از
              همین سوییچ پیروی می‌کنند.
            </AppText>
          </View>
        </Section>

        <Section title="PRESS — AnimatedPressable">
          <View style={{ gap: theme.spacing.md }}>
            <AnimatedPressable
              accessibilityRole="button"
              accessibilityLabel="فشار ساده"
              onPress={() => undefined}
              style={{
                backgroundColor: theme.colors.background.secondary,
                borderRadius: theme.radius.xl,
                paddingVertical: theme.spacing[16],
                alignItems: "center",
              }}
            >
              <AppText variant="bodyLg">فشار ساده (opacity توکن)</AppText>
            </AnimatedPressable>
            <AnimatedPressable
              accessibilityRole="button"
              accessibilityLabel="فشار با مقیاس"
              scaleOnPress
              onPress={() => undefined}
              style={{
                backgroundColor: theme.colors.action.primarySoft,
                borderRadius: theme.radius.xl,
                paddingVertical: theme.spacing[16],
                alignItems: "center",
              }}
            >
              <AppText variant="bodyLg">فشار + scale ظریف</AppText>
            </AnimatedPressable>
            <AnimatedPressable
              accessibilityRole="button"
              accessibilityLabel="فشار با هپتیک انتخاب"
              haptic="selection"
              onPress={() => undefined}
              style={{
                backgroundColor: theme.colors.background.secondary,
                borderRadius: theme.radius.xl,
                paddingVertical: theme.spacing[16],
                alignItems: "center",
              }}
            >
              <AppText variant="bodyLg">فشار + haptic=selection</AppText>
            </AnimatedPressable>
            <AppText variant="captionMd" color="secondary">
              دکمه‌های Button (ماتریس P1) عمداً هپتیک ندارند — P2 §38: هر ضربه
              لرزش ندارد.
            </AppText>
          </View>
        </Section>

        <Section title="MOTION — AnimatedView">
          <View style={{ gap: theme.spacing.md }}>
            <Button
              title={showMotion ? "پخش ورود fadeUp" : "نمایش دوباره"}
              onPress={() => setShowMotion((v) => !v)}
            />
            <AnimatedView enter="fadeUp" visible={showMotion}>
              <Card>
                <AppText variant="bodyMd">
                  ورود با پریستِ «fadeUp» — ۱۶dp بالا آمدن + fade، توکن normal.
                </AppText>
              </Card>
            </AnimatedView>
          </View>
        </Section>

        <Section title="SHEET — کانونیکال">
          <View style={{ gap: theme.spacing.md }}>
            <Button title="شیت معمولی (درگ برای بستن)" onPress={() => { setSheetTall(false); setSheetOpen(true); }} />
            <Button
              title="شیت بلند (maxHeight=expanded + اسکرول + TextInput)"
              variant="secondary"
              onPress={() => { setSheetTall(true); setSheetOpen(true); }}
            />
            <AppText variant="captionMd" color="secondary">
              بستن: درگ به پایین / دکمهٔ ✕ / بک‌دراپ / دکمهٔ بازگشت اندروید.
              در شیت بلند، درگ فقط از ناحیهٔ دستگیره است تا اسکرول محتوا
              مختل نشود (P2 §34).
            </AppText>
          </View>
        </Section>

        <Section title="HAPTICS — رخدادهای سمانتیک">
          <View style={{ gap: theme.spacing.sm }}>
            <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
              <Button title="selection" variant="outline" size="sm" onPress={haptics.selection} />
              <Button title="toggle" variant="outline" size="sm" onPress={haptics.toggle} />
              <Button title="sheetSnap" variant="outline" size="sm" onPress={haptics.sheetSnap} />
            </View>
            <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
              <Button title="success" variant="secondary" size="sm" onPress={haptics.success} />
              <Button title="error" variant="destructive" size="sm" onPress={haptics.error} />
            </View>
            <AppText variant="captionMd" color="secondary">
              سلسله‌مراتب شدت: selection/toggle/sheetSnap ظریف — success/error
              کوتاه ولی قوی‌تر. با سوییچ hapticsEnabled در تنظیمات، همه خاموش
              می‌شوند (P2 §40).
            </AppText>
          </View>
        </Section>
      </ScrollView>

      {sheetTall ? (
        <Sheet
          visible={sheetOpen}
          onClose={() => setSheetOpen(false)}
          title="شیت بلند"
          description="اسکرول + کیبورد + سقف expanded"
          maxHeight="expanded"
          scrollable
        >
          <View style={{ gap: theme.spacing.md }}>
            <Input label="نام" placeholder="کیبورد را باز کنید" />
            <Input label="ایمیل" placeholder="focus کنید و شیت را ببینید" />
            <AppText variant="bodyMd">
              محتوای اسکرول‌شونده — درگ از دستگیره، اسکرول از محتوا.
            </AppText>
            <AppText variant="bodyMd">
              آیتم ۱ · آیتم ۲ · آیتم ۳ · آیتم ۴ · آیتم ۵ · آیتم ۶
            </AppText>
          </View>
        </Sheet>
      ) : (
        <Sheet
          visible={sheetOpen}
          onClose={() => setSheetOpen(false)}
          title="شیت معمولی"
          description="در هر جای شیت به پایین بکشید"
        >
          <View style={{ gap: theme.spacing.md }}>
            <Button title="گزینهٔ اول" onPress={() => setSheetOpen(false)} />
            <Button title="بستن" variant="ghost" onPress={() => setSheetOpen(false)} />
          </View>
        </Sheet>
      )}
    </Screen>
  );
}
