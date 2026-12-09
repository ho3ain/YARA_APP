import { useAppTheme } from "@/src/theme/useAppTheme";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import Toast from "react-native-toast-message";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { CodeInput } from "@/src/components/ui/CodeInput";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Screen } from "@/src/components/layout/Screen";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAuthStore } from "@/src/app/state/authStore";
import { useIntroStore } from "@/src/features/onboarding/state/introStore";
import { SalamatError } from "@/src/lib/api";
import { refreshTokenStorage } from "@/src/lib/storage/secure";
import { hydrateAccountFromUser } from "@/src/app/bootstrap/hydrateAccount";
import { Routes } from "@/src/navigation/routes";
import type { AuthStackParamList } from "@/src/navigation/types";
import { toPersianDigits } from "@/src/utils/digits";
import type { LoginResponse } from "../types/auth.types";
import { useRequestOtp } from "../hooks/useRequestOtp";
import { useVerifyOtp } from "../hooks/useVerifyOtp";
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
  const [countdown, setCountdown] = useState(30);

  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [otpError, setOtpError] = useState<string | undefined>();
  const [topError, setTopError] = useState<string | null>(null);
  const [resentNotice, setResentNotice] = useState<string | null>(null);

  const setSession = useAuthStore((s) => s.setSession);

  useEffect(() => {
    if (step !== "otp") return;
    setCountdown(30);
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [step]);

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
    setCountdown(30);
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

  const verifying = verifyOtpMut.isPending;
  const requesting = requestOtpMut.isPending;

  return (
    <Screen scrollable keyboardAvoiding>
      <View style={styles.container}>
        {step === "phone" ? (
          <>
            <View style={styles.topIconCircle}>
              <AppIcon name="Phone" size={28} color={theme.colors.action.primary} />
            </View>

            <Spacer size={20} />

            <AppText variant="headingXl" weight="bold" color="primary" align="center">
              شماره موبایل خود را وارد کنید
            </AppText>
            <Spacer size={8} />
            <AppText variant="bodyMd" color="secondary" align="center">
              کد تأیید برای شما پیامک خواهد شد
            </AppText>

            <Spacer size={32} />

            {topError ? (
              <>
                <ErrorBanner
                  message={topError}
                  onDismiss={() => setTopError(null)}
                />
                <Spacer size={16} />
              </>
            ) : null}

            <View style={styles.inputSection}>
              <AppText variant="labelMd" weight="bold" color="primary" style={styles.inputLabel}>
                شماره موبایل
              </AppText>
              <View style={[styles.phonePillContainer, phoneError ? styles.phonePillError : null]}>
                <View style={styles.countryCodeBadge}>
                  <AppText variant="labelMd" weight="bold" color="primary">
                    +۹۸
                  </AppText>
                </View>
                <TextInput
                  style={styles.phoneInput}
                  placeholder="09123456789"
                  placeholderTextColor={theme.colors.text.tertiary}
                  value={phone}
                  onChangeText={(v) => {
                    setPhone(v);
                    if (phoneError) setPhoneError(undefined);
                  }}
                  keyboardType="phone-pad"
                  autoCapitalize="none"
                  editable={!requesting}
                  textAlign="right"
                  accessibilityLabel="شماره موبایل"
                />
              </View>
              {phoneError ? (
                <AppText variant="captionMd" color="error" style={styles.fieldError}>
                  {phoneError}
                </AppText>
              ) : null}
            </View>

            <Spacer size={28} />

            <Button
              title="دریافت کد تأیید"
              onPress={handleRequestOtp}
              loading={requesting}
              disabled={requesting}
              fullWidth
              size="lg"
              style={styles.primaryPillBtn}
            />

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
            <View style={styles.topIconCircle}>
              <AppIcon name="ShieldCheck" size={34} color={theme.colors.action.primary} />
            </View>

            <Spacer size={20} />

            <AppText variant="headingXl" weight="bold" color="primary" align="center">
              تأیید شماره موبایل
            </AppText>
            <Spacer size={8} />
            <AppText variant="bodyMd" color="secondary" align="center">
              {`کد تأیید به شماره ${toPersianDigits(maskPhone(phone))} ارسال شد.`}
            </AppText>

            <Spacer size={16} />

            <View style={styles.smsAutoReadBadge}>
              <AppIcon name="CheckCircle2" size={16} color={theme.colors.action.primary} />
              <AppText variant="captionMd" weight="medium" color="secondary">
                تشخیص خودکار پیامک فعال است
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

            <View style={styles.inputSection}>
              <AppText variant="labelMd" weight="bold" color="primary" style={styles.inputLabel}>
                کد تأیید
              </AppText>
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
            </View>

            <Spacer size={16} />

            <View style={styles.stepDots}>
              <View style={styles.stepDotInactive} />
              <View style={styles.stepDotActive} />
            </View>

            <Spacer size={24} />

            <Button
              title="تأیید و ورود"
              onPress={handleVerifyOtp}
              loading={verifying}
              disabled={verifying}
              fullWidth
              size="lg"
              style={styles.primaryPillBtn}
            />

            <Spacer size={16} />

            {countdown > 0 ? (
              <AppText variant="captionMd" color="tertiary" align="center" style={styles.timerText}>
                {`ارسال مجدد کد تا ${toPersianDigits(countdown)} ثانیه دیگر`}
              </AppText>
            ) : null}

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

            <Spacer size={8} />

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
      </View>
    </Screen>
  );
}

function makeStyles(theme: ReturnType<typeof useAppTheme>) {
  return StyleSheet.create({
    container: {
      flex: 1,
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.xl,
      paddingBottom: theme.spacing.xxxl,
    },
    topIconCircle: {
      width: 76,
      height: 76,
      borderRadius: 38,
      backgroundColor: theme.isDark ? theme.colors.background.surface : "#FFFFFF",
      borderWidth: 1.5,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
      alignSelf: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 10,
      elevation: 2,
    },
    inputSection: {
      width: "100%",
    },
    inputLabel: {
      textAlign: "right",
      marginBottom: theme.spacing.sm,
    },
    phonePillContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      height: 56,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.isDark ? theme.colors.background.tinted : "#F4F6F8",
      borderWidth: 1.5,
      borderColor: theme.colors.border.secondary,
      paddingHorizontal: theme.spacing.sm,
    },
    phonePillError: {
      borderColor: theme.colors.border.error,
    },
    countryCodeBadge: {
      height: 38,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.isDark ? theme.colors.background.surface : "#E8ECEF",
      alignItems: "center",
      justifyContent: "center",
      marginLeft: theme.spacing.xs,
    },
    phoneInput: {
      flex: 1,
      height: "100%",
      fontSize: 17,
      fontFamily: theme.typography.fontFamily.persian,
      color: theme.colors.text.primary,
      paddingHorizontal: theme.spacing.md,
    },
    fieldError: {
      textAlign: "right",
      marginTop: theme.spacing.xs,
      marginRight: theme.spacing.sm,
    },
    smsAutoReadBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.lg,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.isDark ? theme.colors.background.tinted : "#F4F6F8",
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      alignSelf: "center",
    },
    stepDots: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 12,
    },
    stepDotInactive: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: theme.colors.border.secondary,
    },
    stepDotActive: {
      width: 18,
      height: 6,
      borderRadius: 3,
      backgroundColor: theme.colors.action.primary,
    },
    primaryPillBtn: {
      borderRadius: theme.radius.pill,
      height: 54,
    },
    timerText: {
      marginBottom: theme.spacing.xs,
    },
  });
}
