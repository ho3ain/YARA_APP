import React, { useState } from "react";
import { View } from "react-native";

import { SuccessCheck } from "@/src/components/animation/SuccessCheck";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";

/**
 * P7 ANIMATION LAB — DEV ONLY. NOT ROUTED.
 *
 * The B13 animation gallery: the base SuccessCheck, the reduced-motion
 * contract, and the invalid-asset honesty rule. The canonical "how to add a
 * future YARA animation" recipe lives in `docs/ANIMATIONS.md` — this screen
 * is its living proof. Never referenced from `navigation/`.
 */
export function P7AnimationLabScreen() {
  const theme = useAppTheme();
  const [runs, setRuns] = useState(1);

  return (
    <Screen scrollable>
      <Header title="آزمایشگاه انیمیشن P7" />

      <Card style={{ marginTop: theme.spacing[16] }}>
        <AppText variant="headingSm">انیمیشن پایه — موفقیت آرام</AppText>
        <AppText variant="bodySm" style={{ marginTop: theme.spacing[8], color: theme.colors.text.secondary }}>
          حلقه ترسیم می‌شود، سپس تیک — بدون کانفتی و بدون بازی‌سازی. حدود ۶۰۰ میلی‌ثانیه.
        </AppText>
        <View style={{ alignItems: "center", marginTop: theme.spacing[16], gap: theme.spacing[8] }}>
          <SuccessCheck key={runs} size={96} />
          <AppText variant="bodyMd">آیتم با موفقیت ثبت شد</AppText>
        </View>
        <Button
          title="پخش دوباره"
          onPress={() => setRuns((n) => n + 1)}
          style={{ marginTop: theme.spacing[16] }}
        />
      </Card>

      <Card style={{ marginTop: theme.spacing[16] }}>
        <AppText variant="headingSm">قرارداد حرکت کاهش‌یافته</AppText>
        <AppText variant="bodySm" style={{ marginTop: theme.spacing[8], color: theme.colors.text.secondary }}>
          با «کاهش حرکت» فعال در سامانه، همین مؤلفه به‌جای پخش، فریم پایانی را ثابت نشان می‌دهد —
          معنا حفظ می‌شود، حرکت حذف.
        </AppText>
      </Card>

      <Card style={{ marginTop: theme.spacing[16], marginBottom: theme.spacing[24] }}>
        <AppText variant="headingSm">قاعدهٔ صداقت دارایی</AppText>
        <AppText variant="bodySm" style={{ marginTop: theme.spacing[8], color: theme.colors.text.secondary }}>
          دارایی نامعتبر یا نیامده → هیچ. هیچ‌گاه صفحه نمی‌شکند و حالت ساختگی نمایش داده نمی‌شود.
          متنِ همیشه‌همراه، حاملِ معناست؛ انیمیشن تزئین است.
        </AppText>
      </Card>
    </Screen>
  );
}
