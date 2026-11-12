import React, { useState } from "react";
import { ScrollView, View } from "react-native";

import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { IconButton } from "@/src/components/ui/IconButton";
import { Input } from "@/src/components/ui/Input";
import { TextButton } from "@/src/components/ui/TextButton";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
  Skeleton,
  SkeletonAvatar,
  SkeletonCard,
  SkeletonText,
  SuccessState,
} from "@/src/components/feedback";
import { useAppTheme } from "@/src/theme/useAppTheme";

/**
 * P1 QUALITY LAB — DEV ONLY. NOT ROUTED.
 *
 * This screen is the visual regression laboratory for the P1 state matrices
 * (buttons / inputs / cards / skeletons / feedback / offline). It is never
 * referenced from `navigation/`, so it is tree-shaken out of production
 * bundles — to use it, mount `<P1QualityLabScreen />` temporarily from any
 * screen (or add a __DEV__-gated route) and walk the matrix in
 * Light / Dark / RTL / Senior / High-Contrast / Reduced-Motion.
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

export function P1QualityLabScreen() {
  const theme = useAppTheme();
  const [loadingPrimary, setLoadingPrimary] = useState(false);
  const [successPrimary, setSuccessPrimary] = useState(false);
  const [offline, setOffline] = useState(true);



  return (
    <Screen scrollable>
      <Header title="آزمایشگاه کیفیت P1" showBack onBackPress={() => undefined} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing[16], gap: theme.spacing["4xl"] }}>
        <Section title="BUTTONS — Primary">
          <View style={{ gap: theme.spacing.md }}>
            <Button title="پیش‌فرض" onPress={() => undefined} />
            <Button title="غیرفعال" disabled onPress={() => undefined} />
            <Button
              title={loadingPrimary ? "در حال ثبت" : "ثبت"}
              loading={loadingPrimary}
              onPress={() => {
                setLoadingPrimary(true);
                setTimeout(() => {
                  setLoadingPrimary(false);
                  setSuccessPrimary(true);
                }, 1500);
              }}
            />
            <Button title="موفق" success={successPrimary} onPress={() => setSuccessPrimary(false)} />
            <Button title="با آیکون" leftIcon="Plus" rightIcon="ChevronLeft" onPress={() => undefined} />
            <Button title="کوچک" size="sm" onPress={() => undefined} />
            <Button title="بزرگ" size="lg" onPress={() => undefined} />
          </View>
        </Section>

        <Section title="BUTTONS — سایر واریانت‌ها">
          <View style={{ gap: theme.spacing.md }}>
            <Button title="ثانویه" variant="secondary" onPress={() => undefined} />
            <Button title="خط‌دار" variant="outline" onPress={() => undefined} />
            <Button title="شفاف" variant="ghost" onPress={() => undefined} />
            <Button title="حذف" variant="destructive" onPress={() => undefined} />
            <Button title="ثانویه/لودینگ" variant="secondary" loading onPress={() => undefined} />
            <Button title="حذف/غیرفعال" variant="destructive" disabled onPress={() => undefined} />
            <View style={{ flexDirection: "row-reverse", gap: theme.spacing.md, alignItems: "center" }}>
              <TextButton label="دکمهٔ متنی" onPress={() => undefined} />
              <IconButton icon="Pencil" variant="soft" accessibilityLabel="ویرایش" onPress={() => undefined} />
              <IconButton icon="Trash2" variant="outline" disabled accessibilityLabel="حذف" onPress={() => undefined} />
              <Chip label="نوع ۱" variant="info" />
              <Chip label="خطا" variant="error" />
            </View>
          </View>
        </Section>

        <Section title="INPUTS">
          <View style={{ gap: theme.spacing.sm }}>
            <Input label="پیش‌فرض" placeholder="مثلاً فشار خون" />
            <Input label="پر شده" value="۱۲۵ / ۸۰" />
            <Input label="موفق" value="info@salamat.ir" success />
            <Input label="خطا" value="نشانی" error="نشانی ایمیل معتبر نیست" />
            <Input label="فوکوس" placeholder="روی من تپ نگه دار…" />
            <Input label="غیرفعال" value="قابل ویرایش نیست" editable={false} />
            <Input label="فقط‌خواندنی" value="شناسهٔ ۲۴۵۱" readOnly />
            <Input label="جست‌وجو" placeholder="جست‌وجوی دارو…" leftIcon="Search" />
          </View>
        </Section>

        <Section title="CARDS">
          <View style={{ gap: theme.spacing.md }}>
            <Card>
              <AppText variant="bodyMd">استاتیک — بدون نقش دکمه</AppText>
            </Card>
            <Card interactive onPress={() => undefined}>
              <AppText variant="bodyMd">تعاملی — نقش button + pressed</AppText>
            </Card>
            <Card interactive onPress={() => undefined} selected>
              <AppText variant="bodyMd">انتخاب‌شده</AppText>
            </Card>
            <Card interactive onPress={() => undefined} disabled>
              <AppText variant="bodyMd">غیرفعال</AppText>
            </Card>
          </View>
        </Section>

        <Section title="SKELETONS">
          <View style={{ gap: theme.spacing.md }}>
            <SkeletonCard />
            <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
              <SkeletonAvatar size={44} />
              <SkeletonText lines={2} style={{ flex: 1 }} />
            </View>
            <Skeleton width="60%" height={14} />
          </View>
        </Section>

        <Section title="FEEDBACK">
          <View style={{ gap: theme.spacing.lg }}>
            <OfflineBanner visible={offline} queuedCount={2} />
            <Button
              title={offline ? "بنر آفلاین: روشن" : "بنر آفلاین: خاموش"}
              variant="outline"
              size="sm"
              onPress={() => setOffline((v) => !v)}
            />
            <LoadingState message="در حال بارگذاری…" />
            <EmptyState
              title="هنوز موردی ثبت نشده"
              message="اولین یادآور داروی خود را اضافه کنید."
              actionLabel="افزودن یادآور"
              onAction={() => undefined}
            />
            <ErrorState message="خطا در بارگذاری اطلاعات" onRetry={() => undefined} />
            <SuccessState
              title="درخواست شما ثبت شد"
              message="نتیجه به‌زودی در همین صفحه نمایش داده می‌شود."
            />
          </View>
        </Section>
      </ScrollView>
    </Screen>
  );
}
