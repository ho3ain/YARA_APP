import { useAppTheme } from "@/src/theme/useAppTheme";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Input } from "@/src/components/ui/Input";
import { Screen } from "@/src/components/layout/Screen";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAuthStore } from "@/src/app/state/authStore";
import { SalamatError } from "@/src/lib/api";
import { refreshTokenStorage } from "@/src/lib/storage/secure";
import { hydrateAccountFromUser } from "@/src/app/bootstrap/hydrateAccount";
import type { AuthStackParamList } from "@/src/navigation/types";
import type { LoginResponse } from "../types/auth.types";
import { useRequestOtp } from "../hooks/useRequestOtp";
import { useVerifyOtp } from "../hooks/useVerifyOtp";
import { useDevLogin } from "../hooks/useDevLogin";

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

export function LoginScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<Nav>();
  const styles = makeStyles(theme);

  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [otpError, setOtpError] = useState<string | undefined>();
  const [topError, setTopError] = useState<string | null>(null);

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
      await hydrateAccountFromUser(data.user);
    },
    [setSession],
  );

  const requestOtpMut = useRequestOtp({
    onSuccess: () => {
      setStep("otp");
      setTopError(null);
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

  const handleApiError = (err: unknown) => {
    if (err instanceof SalamatError) {
      if (err.isUnauthorized()) {
        setTopError("کد وارد شده نامعتبر یا منقضی است.");
      } else if (err.isRateLimited()) {
        setTopError("تعداد تلاش‌ها زیاد است. لطفاً چند دقیقه صبر کنید.");
      } else if (err.isValidationError()) {
        const v = err.validationErrors();
        v.forEach(({ field, message }) => {
          if (field.includes("phone")) setPhoneError(message);
          else if (field.includes("code")) setOtpError(message);
          else setTopError(message);
        });
      } else {
        setTopError(err.message);
      }
    } else if (err instanceof Error && (err.name === "NetworkError" || err.name === "TimeoutError")) {
      Toast.show({
        type: "error",
        text1: err.name === "TimeoutError" ? "خطای ارتباط" : "خطای شبکه",
        text2: err.name === "TimeoutError" ? "ارتباط با سرور برقرار نشد (تایم‌اوت)." : "اتصال اینترنت خود را بررسی کنید یا مطمئن شوید سرور در حال اجراست.",
      });
    } else {
      setTopError("خطای غیرمنتظره. لطفاً دوباره تلاش کنید.");
    }
  };

  const handleRequestOtp = useCallback(() => {
    setTopError(null);
    if (!isValidPhone(phone)) {
      setPhoneError("شماره موبایل معتبر نیست.");
      return;
    }
    setPhoneError(undefined);
    requestOtpMut.mutate({ phone: normalizePhone(phone) });
  }, [phone, requestOtpMut]);

  const handleVerifyOtp = useCallback(() => {
    setTopError(null);
    if (otp.length !== 6) {
      setOtpError("کد تأیید باید ۶ رقم باشد.");
      return;
    }
    setOtpError(undefined);
    verifyOtpMut.mutate({ phone: normalizePhone(phone), code: otp });
  }, [otp, phone, verifyOtpMut]);

  const devLoginMut = useDevLogin({
    onSuccess: (data) => {
      void handleLoginSuccess(data);
    },
    onError: (err) => {
      console.warn("DEV LOGIN FAILED:", err);
      handleApiError(err);
    }
  });

  const handleDevSkip = useCallback(() => {
    devLoginMut.mutate();
  }, [devLoginMut]);

  return (
    <Screen scrollable keyboardAvoiding>
      <View style={styles.header}>
        <AppText variant="displayMd" color="primary" align="center">
          به سلامت خوش آمدید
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
            editable={!requestOtpMut.isPending}
          />
          <Spacer size={24} />
          <Button
            title="دریافت کد تأیید"
            onPress={handleRequestOtp}
            loading={requestOtpMut.isPending}
            disabled={requestOtpMut.isPending}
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
        </>
      ) : (
        <>
          <Input
            label="کد تأیید"
            placeholder="_ _ _ _ _ _"
            value={otp}
            onChangeText={(v) => {
              setOtp(v);
              if (otpError) setOtpError(undefined);
            }}
            error={otpError}
            keyboardType="number-pad"
            maxLength={6}
            editable={!verifyOtpMut.isPending}
            textAlign="center"
          />
          <Spacer size={24} />
          <Button
            title="تأیید و ورود"
            onPress={handleVerifyOtp}
            loading={verifyOtpMut.isPending}
            disabled={verifyOtpMut.isPending}
            fullWidth
            size="lg"
          />
          <Spacer size={16} />
          <Button
            title="ویرایش شماره"
            onPress={() => setStep("phone")}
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
  });
}
