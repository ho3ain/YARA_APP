import { useAppTheme } from "@/src/theme/useAppTheme";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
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
} from "../utils/authErrors";
import { Routes } from "@/src/navigation/routes";
import type { AuthStackParamList } from "@/src/navigation/types";
import { useForgotPassword } from "../hooks/useForgotPassword";
import { isValidEmail } from "../constants/validation";

type Nav = NativeStackNavigationProp<
  AuthStackParamList,
  "Auth.ForgotPassword"
>;

export function ForgotPasswordScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<Nav>();
  const styles = makeStyles(theme);

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [topError, setTopError] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const forgot = useForgotPassword({
    onSuccess: () => {
      setSubmittedEmail(email);
    },
    onError: (err) => {
      if (err instanceof SalamatError) {
        if (err.isValidationError()) {
          const { fields, rest } = authFieldErrors(err);
          fields.forEach(({ field, message }) => {
            if (field === "email") setEmailError(message);
          });
          if (rest) setTopError(rest);
        } else {
          // Canonical Persian per API code — never the raw server message.
          setTopError(authErrorToMessage(err) ?? "خطای غیرمنتظره. لطفاً دوباره تلاش کنید.");
        }
      } else {
        setTopError("خطای غیرمنتظره. لطفاً دوباره تلاش کنید.");
      }
    },
  });

  const handleSubmit = useCallback(() => {
    setTopError(null);
    if (!isValidEmail(email)) {
      setEmailError("ایمیل معتبر نیست.");
      return;
    }
    setEmailError(undefined);
    forgot.mutate({ email: email.trim() });
  }, [email, forgot]);

  if (submittedEmail) {
    return (
      <Screen>
        <Header
          title="بازیابی رمز عبور"
          showBack
          onBackPress={() => navigation.navigate(Routes.Auth.Login)}
        />
        <View style={styles.successContainer}>
          <AppText variant="displayMd" color="primary" align="center">
            ✓
          </AppText>
          <Spacer size={16} />
          <AppText variant="headingMd" color="primary" align="center">
            لینک بازیابی ارسال شد
          </AppText>
          <Spacer size={12} />
          <AppText variant="bodyMd" color="secondary" align="center">
            اگر ایمیل {submittedEmail} در سیستم ما ثبت شده باشد، لینک بازیابی به آن ارسال خواهد شد.
          </AppText>
          <Spacer size={24} />
          <Button
            title="بازگشت به صفحه ورود"
            onPress={() => navigation.navigate(Routes.Auth.Login)}
            variant="outline"
            fullWidth
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen keyboardAvoiding>
      <Header
        title="بازیابی رمز عبور"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <View style={styles.content}>
        <AppText variant="bodyMd" color="secondary">
          ایمیل خود را وارد کنید. اگر حسابی با این ایمیل وجود داشته باشد، لینک بازیابی برای شما ارسال خواهد شد.
        </AppText>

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
          editable={!forgot.isPending}
        />

        <Spacer size={24} />

        <Button
          title="ارسال لینک بازیابی"
          onPress={handleSubmit}
          loading={forgot.isPending}
          disabled={forgot.isPending}
          fullWidth
          size="lg"
        />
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
    successContainer: {
      flex: 1,
      paddingHorizontal: theme.spacing.lg,
      alignItems: "center",
      justifyContent: "center",
    },
  });
}
