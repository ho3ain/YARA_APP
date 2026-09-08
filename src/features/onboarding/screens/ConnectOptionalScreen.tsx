/**
 * ConnectOptionalScreen — Phase 8 optional connection (last onboarding step).
 *
 * The question is exactly the product decision, no care-network jargon and
 * no role language: «آیا می‌خواهید به حساب شخص دیگری در سلامت متصل شوید؟»
 *
 * Everything behind the «اتصال» actions is the REAL, pre-existing connection
 * system (no parallel flow was built):
 *   - «اتصال با کد»  → CareNetwork.EnterCode  (6-digit code lookup)
 *   - «اسکن QR»      → CareNetwork.ScanQR
 * Both are real screens of `Root.CareNetwork`, which the onboarding phase
 * already mounts. A connection only ever becomes active after the OTHER
 * user's code is resolved and its owner approves it in
 * ConnectionConfirmationScreen — nothing here can create one directly.
 *
 * Invitation links: the backend has no invitation-token model (the referral
 * config documents this), so this screen deliberately implements the two
 * supported entry paths (code / QR) and nothing invented. See the report.
 *
 * «فعلاً نه» is a first-class exit: onboarding completes and Today begins.
 * If a connection already exists (user came back after accepting), the
 * screen truthfully says so and just moves on.
 */

import React from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Spacer } from "@/src/components/ui/Spacer";
import { Screen } from "@/src/components/layout/Screen";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useConnections } from "@/src/features/connection/hooks/useConnections";
import { useCompleteOnboarding } from "@/src/features/account/hooks/useCompleteOnboarding";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { navigationRef, Routes } from "@/src/navigation";

export function ConnectOptionalScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const connections = useConnections({ status: "active" });
  const completeOnboarding = useCompleteOnboarding();

  const enterConnectionFlow = (screen: "code" | "qr") => {
    // Root-level navigation (same idiom as the Profile hub): the CareNetwork
    // stack is mounted during the onboarding phase, so the route is live.
    navigationRef.navigate(Routes.Root.CareNetwork, {
      screen: screen === "code" ? Routes.CareNetwork.EnterCode : Routes.CareNetwork.ScanQR,
      params: undefined,
    });
  };

  const hasActiveConnection = (connections.data?.items?.length ?? 0) > 0;

  return (
    <Screen>
      <View style={[styles.content]}>
        <View style={styles.heroContainer}>
          <View style={styles.heroCircle}>
            <AppIcon name="Users" size={40} color={theme.colors.action.primary} />
          </View>
          <Spacer size={32} />

          {connections.isLoading ? (
            <LoadingState />
          ) : hasActiveConnection ? (
            <>
              <AppText variant="displayMd" align="center">
                اتصال برقرار شد
              </AppText>
              <Spacer size={12} />
              <AppText variant="bodyMd" color="secondary" align="center">
                حالا می‌توانید وارد «سلامت» شوید.
              </AppText>
            </>
          ) : (
            <>
              <AppText variant="displayMd" align="center">
                {`آیا می‌خواهید به حساب شخص دیگری در «سلامت» متصل شوید؟`}
              </AppText>
              <Spacer size={12} />
              <AppText variant="bodyMd" color="secondary" align="center">
                با کد اتصال یا اسکن کد QR می‌توانید پیگیر مسیر درمان عزیزانتان باشید. این کار کاملاً اختیاری است.
              </AppText>
            </>
          )}
        </View>

        {connections.isLoading ? null : hasActiveConnection ? (
          <Button
            title="ادامه"
            onPress={() => {
              void completeOnboarding();
            }}
            fullWidth
            size="lg"
          />
        ) : (
          <>
            <Button
              title="اتصال با کد"
              onPress={() => enterConnectionFlow("code")}
              fullWidth
              size="lg"
            />
            <Spacer size={12} />
            <Button
              title="اسکن کد QR"
              onPress={() => enterConnectionFlow("qr")}
              variant="secondary"
              fullWidth
              size="lg"
            />
            <Spacer size={12} />
            <Button
              title="فعلاً نه"
              onPress={() => {
                void completeOnboarding();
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

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      flex: 1,
      paddingHorizontal: theme.spacing.xxl,
    },
    heroContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.md,
    },
    heroCircle: {
      width: 120,
      height: 120,
      borderRadius: theme.radius.xl,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.action.primaryFaint,
    },
  });
