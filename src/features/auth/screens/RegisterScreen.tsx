import { useAppTheme } from "@/src/theme/useAppTheme";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import Toast from "react-native-toast-message";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Header } from "@/src/components/layout/Header";
import { Input } from "@/src/components/ui/Input";
import { Screen } from "@/src/components/layout/Screen";
import { Spacer } from "@/src/components/ui/Spacer";
import { SalamatError } from "@/src/lib/api";
import {
  authErrorToMessage,
  authFieldErrors,
  isConnectivityError,
} from "../utils/authErrors";
import { Routes } from "@/src/navigation/routes";
import type { AuthStackParamList } from "@/src/navigation/types";
import { useRegister } from "../hooks/useRegister";
import { AuthFooterLink } from "../components/AuthFooterLink";
import {
  isValidEmail,
  isValidPassword,
  isValidPhone,
  PASSWORD_RULES,
  passwordRuleStatus,
} from "../constants/validation";

type Nav = NativeStackNavigationProp<AuthStackParamList, "Auth.Register">;

export function RegisterScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<Nav>();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const netInfo = useNetInfo();

  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [emailError, setEmailError] = useState<string | undefined>();
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [confirmError, setConfirmError] = useState<string | undefined>();
  const [topError, setTopError] = useState<string | null>(null);

  const register = useRegister({
    onSuccess: () => {
      // Backend /register returns User only (no tokens), and the client has no
      // password-login endpoint (`authApi.login` did not exist — the previous
      // auto-login call here always threw and fell into the same catch below).
      // The stabilization pass removed the doomed call. Success is now an
      // explicit, truthful Toast (not error-styled), and the navigation to
      // Login is deterministic — no timer race.
      Toast.show({
        type: "success",
        text1: "ثبت‌نام انجام شد",
        text2: "برای ورود، کد تأیید شماره موبایل خود را دریافت کنید.",
      });
      navigation.navigate(Routes.Auth.Login);
    },
    onError: (err) => {
      if (err instanceof SalamatError) {
        if (err.isConflict()) {
          // The account key can be the email OR the phone — copy stays true
          // for both instead of guessing which one collided.
          setTopError("حسابی با این ایمیل یا شماره موبایل قبلاً ثبت شده است.");
        } else if (err.isValidationError()) {
          const { fields, rest } = authFieldErrors(err);
          fields.forEach(({ field, message }) => {
            if (field === "email") setEmailError(message);
            else if (field === "phone") setPhoneError(message);
            else if (field === "password") setPasswordError(message);
          });
          if (rest) setTopError(rest);
        } else {
          // Canonical Persian per API code — never the raw server message.
          setTopError(authErrorToMessage(err) ?? "خطای غیرمنتظره. لطفاً دوباره تلاش کنید.");
        }
      } else if (isConnectivityError(err)) {
        const timeout = err instanceof Error && err.name === "TimeoutError";
        const isDeviceOffline = netInfo.isConnected === false || (err instanceof Error && err.message === "offline");

        if (isDeviceOffline) {
          Toast.show({
            type: "error",
            text1: "عدم دسترسی به اینترنت",
            text2: "اتصال اینترنت دستگاه خود را بررسی کرده و مجدداً تلاش فرمایید.",
          });
        } else if (timeout) {
          Toast.show({
            type: "error",
            text1: "خطای ارتباط با سرور",
            text2: "پاسخی از سرور دریافت نشد. لطفاً چند لحظه بعد دوباره امتحان کنید.",
          });
        } else {
          Toast.show({
            type: "error",
            text1: "عدم برقراری ارتباط با سرور",
            text2: "سرور در حال حاضر پاسخگو نیست. لطفاً دقایقی دیگر مجدداً تلاش نمایید.",
          });
        }
      } else {
        setTopError("خطای غیرمنتظره. لطفاً دوباره تلاش کنید.");
      }
    },
  });

  const validate = useCallback((): boolean => {
    let valid = true;
    if (!isValidEmail(email)) {
      setEmailError("ایمیل معتبر نیست.");
      valid = false;
    } else {
      setEmailError(undefined);
    }
    if (!isValidPhone(phone)) {
      setPhoneError("شماره موبایل باید با + شروع شود (مثال: +989123456789).");
      valid = false;
    } else {
      setPhoneError(undefined);
    }
    if (!isValidPassword(password)) {
      setPasswordError("رمز عبور قوی نیست. شرایط را بررسی کنید.");
      valid = false;
    } else {
      setPasswordError(undefined);
    }
    if (password !== confirmPassword) {
      setConfirmError("تکرار رمز عبور با رمز عبور یکسان نیست.");
      valid = false;
    } else {
      setConfirmError(undefined);
    }
    return valid;
  }, [email, phone, password, confirmPassword]);

  const handleSubmit = useCallback(() => {
    setTopError(null);
    if (!validate()) return;
    register.mutate({
      email: email.trim(),
      phone_number: phone.trim(),
      password,
    });
  }, [email, phone, password, validate, register]);

  // Suppress unused warning for in-memory store (held centrally)
  void 0;

  return (
    <Screen keyboardAvoiding>
      <Header
        title="ثبت‌نام"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AppText variant="bodyMd" color="secondary">
          برای ساخت حساب جدید، اطلاعات زیر را وارد کنید.
        </AppText>

        <Spacer size={16} />

        {topError ? (
          <>
            <ErrorBanner
              message={topError}
              onDismiss={() => setTopError(null)}
            />
            <Spacer size={16} />
          </>
        ) : null}

        <Input
          label="ایمیل"
          placeholder="example@email.com"
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            if (emailError) setEmailError(undefined);
          }}
          error={emailError}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          editable={!register.isPending}
        />

        <Spacer size={12} />

        <Input
          label="شماره موبایل"
          placeholder="+989123456789"
          value={phone}
          onChangeText={(v) => {
            setPhone(v);
            if (phoneError) setPhoneError(undefined);
          }}
          error={phoneError}
          keyboardType="phone-pad"
          autoCapitalize="none"
          editable={!register.isPending}
        />

        <Spacer size={12} />

        <Input
          label="رمز عبور"
          placeholder="رمز عبور قوی"
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            if (passwordError) setPasswordError(undefined);
          }}
          error={passwordError}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoComplete="password-new"
          textContentType="newPassword"
          editable={!register.isPending}
          rightIcon={showPassword ? "EyeOff" : "Eye"}
          onRightIconPress={() => setShowPassword((s) => !s)}
        />

        {/* Password rules hint */}
        {password.length > 0 ? (
          <View style={styles.rulesBox}>
            {PASSWORD_RULES.map((rule) => {
              const ok = passwordRuleStatus(password, rule.id);
              return (
                <View key={rule.id} style={styles.ruleRow}>
                  <AppText
                    variant="captionMd"
                    color={ok ? "success" : "tertiary"}
                  >
                    {ok ? "✓" : "○"} {rule.label}
                  </AppText>
                </View>
              );
            })}
          </View>
        ) : null}

        <Spacer size={12} />

        <Input
          label="تکرار رمز عبور"
          placeholder="رمز عبور را دوباره وارد کنید"
          value={confirmPassword}
          onChangeText={(v) => {
            setConfirmPassword(v);
            if (confirmError) setConfirmError(undefined);
          }}
          error={confirmError}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          editable={!register.isPending}
        />

        <Spacer size={24} />

        <Button
          title="ثبت‌نام"
          onPress={handleSubmit}
          loading={register.isPending}
          disabled={register.isPending}
          fullWidth
          size="lg"
        />

        <Spacer size={16} />

        <AuthFooterLink
          prompt="حساب دارید؟"
          actionLabel="وارد شوید"
          onPress={() => navigation.navigate(Routes.Auth.Login)}
        />

        <Spacer size={24} />
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: ReturnType<typeof useAppTheme>) {
  return StyleSheet.create({
    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.xl,
    },
    rulesBox: {
      marginTop: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
    },
    ruleRow: {
      paddingVertical: theme.spacing.xxs,
    },
  });
}
