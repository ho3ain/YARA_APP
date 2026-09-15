import { useAppTheme } from "@/src/theme/useAppTheme";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { Spacer } from "@/src/components/ui/Spacer";
import { Routes } from "@/src/navigation/routes";
import type { AuthStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<
  AuthStackParamList,
  "Auth.ForgotPassword"
>;

/**
 * FORGOT-PASSWORD (RV-B021, P1) — truthful "capability not available" screen.
 *
 * WHAT THIS SCREEN USED TO DO
 * ---------------------------
 * It collected an email address, called `POST /auth/forgot-password` and, on
 * success, showed «لینک بازیابی ارسال شد» ("recovery link sent"). The backend
 * has never exposed that route:
 *
 *   POST /auth/forgot-password -> 404 {"code":"NOT_FOUND",
 *                                      "message":"Cannot POST /auth/forgot-password"}
 *
 * and it is absent from the live OpenAPI document (272 paths / 334 operations,
 * none matching). There is no password-reset token, no reset endpoint and no
 * recovery-link email anywhere in the backend, so the request could only ever
 * fail: the user pressed «ارسال لینک بازیابی» and received «خطای غیرمنتظره.
 * لطفاً دوباره تلاش کنید.» forever. The screen's unit tests mocked
 * `authApi.forgotPassword` to RESOLVE, which is why this dead end stayed green.
 *
 * WHY THIS IS THE FIX (and not a new endpoint)
 * --------------------------------------------
 * Building an email recovery flow would mean adding a product feature — token
 * issuance, storage, expiry, a reset route and a real delivery provider — which
 * is outside a release-verification scope and would risk a provider that claims
 * delivery it cannot prove. The verification brief instead requires a runtime
 * fake to be "removed, replaced with real behavior, or made explicitly and
 * truthfully unavailable".
 *
 * The real, working way back into an account already exists: login in this app
 * is OTP-based (`POST /auth/phone/request-otp` + `/auth/phone/verify-otp`, both
 * live routes, both used by LoginScreen), so a forgotten password does not lock
 * anyone out. This screen now says exactly that and routes the user there.
 *
 * The route and the screen are KEPT — no navigation entry point is removed and
 * the link on LoginScreen still resolves. Nothing here is silently hidden: the
 * unavailable capability is named as unavailable.
 */
export function ForgotPasswordScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<Nav>();
  const styles = makeStyles(theme);

  return (
    <Screen>
      <Header
        title="بازیابی رمز عبور"
        showBack
        onBackPress={() => navigation.navigate(Routes.Auth.Login)}
      />
      <View style={styles.content}>
        <AppText variant="headingMd" color="primary">
          ارسال لینک بازیابی فعال نیست
        </AppText>

        <Spacer size={12} />

        <AppText variant="bodyMd" color="secondary">
          در این نسخه امکان ارسال لینک بازیابی رمز عبور از طریق ایمیل وجود ندارد.
        </AppText>

        <Spacer size={24} />

        <AppText variant="bodyMd" color="primary">
          برای ورود به حساب خود نیازی به رمز عبور ندارید: با کد یک‌بار مصرفی که
          به شمارهٔ موبایل ثبت‌شدهٔ شما ارسال می‌شود وارد شوید.
        </AppText>

        <Spacer size={24} />

        <Button
          title="ورود با کد یک‌بار مصرف"
          onPress={() => navigation.navigate(Routes.Auth.Login)}
          fullWidth
          size="lg"
        />

        <Spacer size={16} />

        <AppText variant="bodySm" color="secondary" align="center">
          اگر به شمارهٔ موبایل ثبت‌شدهٔ خود دسترسی ندارید، از طریق پشتیبانی
          درخواست کمک کنید.
        </AppText>
      </View>
    </Screen>
  );
}

function makeStyles(theme: ReturnType<typeof useAppTheme>) {
  return StyleSheet.create({
    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
    },
  });
}
