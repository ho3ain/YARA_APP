import { useAppTheme } from "@/src/theme/useAppTheme";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";
import { AppText } from "@/src/components/ui/AppText";
import { YaraLogo } from "@/src/components/brand/YaraLogo";
import { Button } from "@/src/components/ui/Button";
import { CodeInput } from "@/src/components/ui/CodeInput";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Input } from "@/src/components/ui/Input";
import { Screen } from "@/src/components/layout/Screen";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAuthStore } from "@/src/app/state/authStore";
import { useIntroStore } from "@/src/features/onboarding/state/introStore";
import { SalamatError } from "@/src/lib/api";
import { refreshTokenStorage } from "@/src/lib/storage/secure";
import { hydrateAccountFromUser } from "@/src/app/bootstrap/hydrateAccount";
import { Routes } from "@/src/navigation/routes";
import type { AuthStackParamList } from "@/src/navigation/types";
import type { LoginResponse } from "../types/auth.types";
import { useRequestOtp } from "../hooks/useRequestOtp";
import { useVerifyOtp } from "../hooks/useVerifyOtp";
import { useDevLogin } from "../hooks/useDevLogin";
import { AuthFooterLink } from "../components/AuthFooterLink";
import {
  authErrorToMessage,
  authFieldErrors,
  isConnectivityError,
} from "../utils/authErrors";

type Nav = NativeStackNavigationProp<AuthStackParamList, "Auth.Login">;

// Simple Iranian phone validator
const isValidPhone = (phone: string) => /^(\+98|0)?9\d{9}$/.test(phone);

const normalizePhone = (phone: string) => {
  let p = phone.trim();
  if (p.startsWith("09")) {
    p = "+98" + p.substring(1);
  } else if (p.startsWith("9")) {
    p = "+98" + p;
  }
  return p;
};

/** Masked destination for the OTP step: keep the edges, hide the middle. */
function maskPhone(phone: string): string {
  const p = normalizePhone(phone);
  if (p.length < 8) return p;
  return `${p.slice(0, 6)}••••${p.slice(-4)}`;
}

export function LoginScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<Nav>();
  const styles = makeStyles(theme);

  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpComplete, setOtpComplete] = useState(false);

  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [otpError, setOtpError] = useState<string | undefined>();
  const [topError, setTopError] = useState<string | null>(null);
  const [resentNotice, setResentNotice] = useState<string | null>(null);

  const setSession = useAuthStore((s) => s.setSession);

  /**
   * Single post-login success path for BOTH phone/OTP verify and dev-login:
   *   1. Persist the refresh token (secure storage) → session survives restarts
   *   2. Establish the in-memory session (access token + user)
   *   3. Hydrate the account store (role, onboarding status, self patient)
   *
   * No manual navigation happens here: the store-driven state change makes
   * RootNavigator switch to the Account (onboarding) or Main navigator itself.
   */
  const handleLoginSuccess = useCallback(
    async (data: LoginResponse) => {
      await refreshTokenStorage.set(data.refresh_token);
      setSession(data.user, data.access_token);
      // This device has now authenticated — the first-run intro is done with
      // forever (idempotent; matters for non-intro paths into this screen).
      void useIntroStore.getState().markSeen();
      await hydrateAccountFromUser(data.user);
    },
    [setSession],
  );

  const handleApiError = (err: unknown) => {
    if (err instanceof SalamatError) {
      // Server validation → per-field, when the field is one of ours.
      const { fields, rest } = authFieldErrors(err);
      for (const f of fields) {
        if (f.field === "phone") setPhoneError(f.message);
        else if (f.field === "code") setOtpError(f.message);
      }
      if (rest) {
        setTopError(rest);
        return;
      }
      if (fields.length > 0) return;

      if (err.isUnauthorized()) {
        setTopError("کد وارد شده نامعتبر یا منقضی است.");
      } else if (err.isRateLimited()) {
        setTopError("تعداد تلاش‌ها زیاد است. لطفاً چند دقیقه صبر کنید.");
      } else {
        // Canonical Persian per API code — never the raw server message.
        setTopError(authErrorToMessage(err) ?? "خطای غیرمنتظره. لطفاً دوباره تلاش کنید.");
      }
    } else if (isConnectivityError(err)) {
      // Offline copy stays in the canonical themed Toast (product reference).
      const timeout = err instanceof Error && err.name === "TimeoutError";
      Toast.show({
        type: "error",
        text1: timeout ? "خطای ارتباط" : "خطای شبکه",
        text2: timeout
          ? "ارتباط با سرور برقرار نشد (تایم‌اوت)."
          : "اتصال اینترنت خود را بررسی کنید یا مطمئن شوید سرور در حال اجراست.",
      });
    } else {
      setTopError("خطای غیرمنتظره. لطفاً دوباره تلاش کنید.");
    }
  };

  const requestOtpMut = useRequestOtp({
    onSuccess: () => {
      setTopError(null);
      if (step === "phone") {
        // First send: move to the code step with a clean slate.
        setStep("otp");
        setOtp("");
        setOtpComplete(false);
        setResentNotice(null);
      } else {
        // Resend of the same code — confirm it, stay in place.
        setResentNotice("کد تأیید دوباره ارسال شد.");
      }
    },
    onError: (err) => {
      handleApiError(err);
    }
  });

  const verifyOtpMut = useVerifyOtp({
    onSuccess: (data) => {
      void handleLoginSuccess(data);
    },
    onError: (err) => {
      handleApiError(err);
    }
  });

  const handleRequestOtp = useCallback(() => {
    setTopError(null);
    setResentNotice(null);
    if (!isValidPhone(phone)) {
      setPhoneError("شماره موبایل معتبر نیست.");
      return;
    }
    setPhoneError(undefined);
    requestOtpMut.mutate({ phone: normalizePhone(phone) });
  }, [phone, requestOtpMut]);

  /** Resend = the same request-otp contract; the backend owns pacing. */
  const handleResendOtp = useCallback(() => {
    setTopError(null);
    setResentNotice(null);
    if (!isValidPhone(phone)) {
      setPhoneError("شماره موبایل معتبر نیست.");
      return;
    }
    requestOtpMut.mutate({ phone: normalizePhone(phone) });
  }, [phone, requestOtpMut]);

  const handleVerifyOtp = useCallback(() => {
    setTopError(null);
    if (!otpComplete) {
      setOtpError("کد تأیید ۶ رقمی را کامل وارد کنید.");
      return;
    }
    setOtpError(undefined);
    verifyOtpMut.mutate({ phone: normalizePhone(phone), code: otp });
  }, [otp, otpComplete, phone, verifyOtpMut]);

  const devLoginMut = useDevLogin({
    onSuccess: (data) => {
      void handleLoginSuccess(data);
    },
    onError: (err) => {
      // __DEV__-only flow; the log must still stay free of payload contents.
      console.warn("DEV LOGIN FAILED");
      handleApiError(err);
    }
  });

  const handleDevSkip = useCallback(() => {
    devLoginMut.mutate();
  }, [devLoginMut]);

  const verifying = verifyOtpMut.isPending;
  const requesting = requestOtpMut.isPending;

  return (
    <Screen scrollable keyboardAvoiding>
      <View style={styles.header}>
        <YaraLogo
          variant="primary-horizontal"
          width={150}
          style={styles.logo}
        />
        <AppText variant="displayMd" color="primary" align="center">
          به یارا خوش آمدید
        </AppText>
        <Spacer size={8} />
        <AppText variant="bodyMd" color="secondary" align="center">
          {step === "phone" ? "برای ورود شماره موبایل خود را وارد کنید" : "کد تأیید ارسال‌شده را وارد کنید"}
        </AppText>
      </View>

      <Spacer size={24} />

      {topError ? (
        <>
          <ErrorBanner
            message={topError}
            onDismiss={() => setTopError(null)}
          />
          <Spacer size={16} />
        </>
      ) : null}

      {step === "phone" ? (
        <>
          <Input
            label="شماره موبایل"
            placeholder="09123456789"
            value={phone}
            onChangeText={(v) => {
              setPhone(v);
              if (phoneError) setPhoneError(undefined);
            }}
            error={phoneError}
            keyboardType="phone-pad"
            autoCapitalize="none"
            editable={!requesting}
          />
          <Spacer size={24} />
          <Button
            title="دریافت کد تأیید"
            onPress={handleRequestOtp}
            loading={requesting}
            disabled={requesting}
            fullWidth
            size="lg"
          />
          {__DEV__ && (
            <>
              <Spacer size={16} />
              <Button
                title="Skip for Development"
                onPress={handleDevSkip}
                variant="outline"
                loading={devLoginMut.isPending}
                fullWidth
                size="lg"
              />
            </>
          )}
          <Spacer size={24} />
          <AuthFooterLink
            prompt="حساب ندارید؟"
            actionLabel="ثبت‌نام"
            onPress={() => navigation.navigate(Routes.Auth.Register)}
          />
          <Spacer size={12} />
          <AuthFooterLink
            prompt="رمز عبور خود را فراموش کرده‌اید؟"
            actionLabel="ورود بدون رمز عبور"
            onPress={() => navigation.navigate(Routes.Auth.ForgotPassword)}
          />
        </>
      ) : (
        <>
          <AppText variant="bodySm" color="secondary" align="center">
            {`کد تأیید به شماره ${maskPhone(phone)} ارسال شد.`}
          </AppText>
          <Spacer size={16} />
          <CodeInput
            value={otp}
            onChange={(v) => {
              setOtp(v);
              setOtpComplete(/^\d{6}$/.test(v));
              if (otpError) setOtpError(undefined);
            }}
            error={otpError}
            disabled={verifying}
            accessibilityLabel="کد تأیید"
            otpAutofill
          />
          <Spacer size={24} />
          <Button
            title="تأیید و ورود"
            onPress={handleVerifyOtp}
            loading={verifying}
            disabled={verifying}
            fullWidth
            size="lg"
          />
          <Spacer size={16} />
          <Button
            title={requesting ? "در حال ارسال…" : "ارسال مجدد کد"}
            onPress={handleResendOtp}
            variant="ghost"
            fullWidth
            size="md"
            loading={requesting}
            disabled={requesting || verifying}
          />
          {resentNotice ? (
            <>
              <Spacer size={8} />
              <AppText variant="bodySm" color="success" align="center">
                {resentNotice}
              </AppText>
            </>
          ) : null}
          <Spacer size={16} />
          <Button
            title="ویرایش شماره"
            onPress={() => {
              setStep("phone");
              setResentNotice(null);
            }}
            variant="ghost"
            fullWidth
            size="md"
          />
        </>
      )}

    </Screen>
  );
}

function makeStyles(theme: ReturnType<typeof useAppTheme>) {
  return StyleSheet.create({
    header: {
      alignItems: "center",
      paddingTop: theme.spacing.xl,
    },
    logo: {
      marginBottom: theme.spacing.lg,
    },
  });
}
