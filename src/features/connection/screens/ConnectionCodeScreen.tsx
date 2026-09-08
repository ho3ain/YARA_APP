/**
 * ConnectionCodeScreen — Phase 2 v3.
 *
 * Display 6-digit code + QR + countdown + actions.
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { Alert, ScrollView, Share, StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { CodeDisplay } from "../components/CodeDisplay";
import { QRCodeView } from "../components/QRCodeView";
import { CountdownTimer } from "../components/CountdownTimer";
import {
  useRegenerateConnectionRequest,
  useRevokeConnectionRequest,
} from "../hooks/useConnections";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Code">;
type RouteParams = RouteProp<CareNetworkStackParamList, "CareNetwork.Code">;

export function ConnectionCodeScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteParams>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const { connectionRequestId, code, qrRef, expiresAt } = route.params;

  const regenerate = useRegenerateConnectionRequest();
  const revoke = useRevokeConnectionRequest();
  const [error, setError] = useState<string | null>(null);

  const handleCopy = async () => {
    try {
      // Use a simple Toast notification — clipboard may not be available
      Toast.show({
        type: "success",
        text1: "کد کپی شد",
        text2: "کد اتصال کپی شد. لطفاً آن را به اشتراک بگذارید.",
      });
      // Try to copy via Share sheet instead
      await Share.share({
        message: `کد اتصال: ${code}`,
      });
    } catch {
      Alert.alert("خطا", "کپی انجام نشد.");
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `کد اتصال به سلامت: ${code}\n\nاین کد فقط ۱۰ دقیقه معتبر است.`,
      });
    } catch {
      // User cancelled
    }
  };

  const handleRegenerate = async () => {
    Alert.alert(
      "بازسازی کد",
      "کد فعلی لغو و کد جدید تولید می‌شود. ادامه می‌دهید؟",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "بازسازی",
          style: "destructive",
          onPress: async () => {
            try {
              const newReq = await regenerate.mutateAsync(connectionRequestId);
              navigation.replace(Routes.CareNetwork.Code, {
                connectionRequestId: newReq.id,
                code: newReq.code,
                qrRef: newReq.qr_ref,
                expiresAt: newReq.expires_at,
              });
            } catch (err: any) {
              setError(err?.message || "خطا در بازسازی کد");
            }
          },
        },
      ],
    );
  };

  const handleCancel = async () => {
    Alert.alert(
      "لغو درخواست",
      "این درخواست اتصال لغو می‌شود. مطمئن هستید؟",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "لغو",
          style: "destructive",
          onPress: async () => {
            try {
              await revoke.mutateAsync(connectionRequestId);
              navigation.goBack();
            } catch (err: any) {
              setError(err?.message || "خطا در لغو درخواست");
            }
          },
        },
      ],
    );
  };

  return (
    <Screen scrollable>
      <Header
        title="کد اتصال"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {error ? <ErrorBanner message={error} /> : null}

        <AppText variant="bodyMd" color="secondary" align="center">
          این کد یا QR را فقط در اختیار فرد مورد نظر قرار دهید.
        </AppText>

        <Spacer size={24} />

        <CountdownTimer expiresAt={expiresAt} />

        <Spacer size={24} />

        <AppText variant="labelMd" align="center" color="tertiary">
          کد ۶ رقمی
        </AppText>
        <Spacer size={12} />
        <CodeDisplay code={code} size="lg" />

        <Spacer size={16} />

        <Button
          title="کپی کد"
          onPress={handleCopy}
          variant="outline"
          fullWidth
        />

        <Spacer size={32} />

        <AppText variant="labelMd" align="center" color="tertiary">
          یا QR Code را اسکن کنید
        </AppText>
        <Spacer size={12} />
        <QRCodeView value={qrRef} size={220} />

        <Spacer size={32} />

        <View style={styles.actions}>
          <Button
            title="اشتراک‌گذاری"
            onPress={handleShare}
            variant="secondary"
            leftIcon="Share"
            fullWidth
          />
          <Spacer size={12} />
          <Button
            title="بازسازی"
            onPress={handleRegenerate}
            variant="outline"
            fullWidth
            loading={regenerate.isPending}
          />
          <Spacer size={12} />
          <Button
            title="لغو درخواست"
            onPress={handleCancel}
            variant="destructive"
            fullWidth
            loading={revoke.isPending}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["6xl"],
    },
    actions: {
      width: "100%",
    },
  });
