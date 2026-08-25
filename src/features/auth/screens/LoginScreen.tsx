import { useAppTheme } from "@/src/theme/useAppTheme";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Input } from "@/src/components/ui/Input";
import { Screen } from "@/src/components/layout/Screen";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAuthStore } from "@/src/app/state/authStore";
import { SalamatError } from "@/src/lib/api";
import { Routes } from "@/src/navigation/routes";
import type { AuthStackParamList } from "@/src/navigation/types";
import { isValidEmail } from "../constants/validation";
import { useLogin } from "../hooks/useLogin";
import { AuthFooterLink } from "../components/AuthFooterLink";

type Nav = NativeStackNavigationProp<AuthStackParamList, "Auth.Login">;

export function LoginScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<Nav>();
  const styles = makeStyles(theme);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [topError, setTopError] = useState<string | null>(null);

  const setSession = useAuthStore((s) => s.setSession);

  const login = useLogin({
    onSuccess: (data) => {
      // Success → RootNavigator will pick up new auth state
      setSession(data.user, data.access_token);
    },
    onError: (err) => {
      if (err instanceof SalamatError) {
        if (err.isUnauthorized()) {
          setTopError("ایمیل یا رمز عبور اشتباه است.");
        } else if (err.isRateLimited()) {
          setTopError("تعداد تلاش‌ها زیاد است. لطفاً چند دقیقه صبر کنید.");
        } else if (err.isValidationError()) {
          // Field-level errors
          const v = err.validationErrors();
          v.forEach(({ field, message }) => {
            if (field.includes("email")) setEmailError(message);
            else if (field.includes("password")) setPasswordError(message);
            else setTopError(message);
          });
        } else {
          setTopError(err.message);
        }
      } else if (err instanceof Error && err.name === "NetworkError") {
        Toast.show({
          type: "error",
          text1: "خطای شبکه",
          text2: "اتصال اینترنت خود را بررسی کنید.",
        });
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
    if (password.length < 8) {
      setPasswordError("رمز عبور باید حداقل ۸ کاراکتر باشد.");
      valid = false;
    } else {
      setPasswordError(undefined);
    }
    return valid;
  }, [email, password]);

  const handleSubmit = useCallback(() => {
    setTopError(null);
    if (!validate()) return;
    login.mutate({ email: email.trim(), password });
  }, [email, password, validate, login]);

  return (
    <Screen scrollable keyboardAvoiding>
      <View style={styles.header}>
        <AppText variant="displayMd" color="primary" align="center">
          به سلامت خوش آمدید
        </AppText>
        <Spacer size={8} />
        <AppText variant="bodyMd" color="secondary" align="center">
          برای ادامه وارد حساب خود شوید.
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
        editable={!login.isPending}
      />

      <Spacer size={16} />

      <Input
        label="رمز عبور"
        placeholder="رمز عبور خود را وارد کنید"
        value={password}
        onChangeText={(v) => {
          setPassword(v);
          if (passwordError) setPasswordError(undefined);
        }}
        error={passwordError}
        secureTextEntry={!showPassword}
        autoCapitalize="none"
        autoComplete="password"
        textContentType="password"
        editable={!login.isPending}
        rightIcon={showPassword ? "EyeOff" : "Eye"}
        onRightIconPress={() => setShowPassword((s) => !s)}
      />

      <Spacer size={8} />

      <View style={styles.forgotRow}>
        <Pressable
          onPress={() => navigation.navigate(Routes.Auth.ForgotPassword)}
          hitSlop={8}
        >
          {({ pressed }) => (
            <AppText
              variant="labelMd"
              color="primary"
              style={{
                fontWeight: "600",
                opacity: pressed ? 0.6 : 1,
              }}
            >
              رمز عبور را فراموش کردم
            </AppText>
          )}
        </Pressable>
      </View>

      <Spacer size={24} />

      <Button
        title="ورود"
        onPress={handleSubmit}
        loading={login.isPending}
        disabled={login.isPending}
        fullWidth
        size="lg"
      />

      <Spacer size={24} />

      <AuthFooterLink
        prompt="حساب ندارید؟"
        actionLabel="ثبت‌نام کنید"
        onPress={() => navigation.navigate(Routes.Auth.Register)}
      />
    </Screen>
  );
}

function makeStyles(theme: ReturnType<typeof useAppTheme>) {
  return StyleSheet.create({
    header: {
      alignItems: "center",
      paddingTop: theme.spacing.xl,
    },
    forgotRow: {
      alignItems: "flex-end",
    },
  });
}
