/**
 * ConnectionCodeScreen — Phase 2 v3 (Prompt 11).
 *
 * The creator's side of a pending connection request: the 6-digit code + QR
 * (two transports of the same intent), a live countdown, and — new — the REAL
 * request lifecycle, polled from GET /connection-requests/{id}:
 *
 *   pending  → «در انتظار پذیرش طرف مقابل» + share/regenerate/cancel
 *   accepted → «اتصال انجام شد» (calm, truthful; never called success before)
 *   rejected / revoked → honest status + way back
 *   expired  → countdown shows it; «بازسازی کد» is the next action
 *
 * Honesty fixes over Phase 2: the fake «کد کپی شد» toast is gone (no clipboard
 * capability exists in this build — sharing goes through the real OS share
 * sheet), and every mutation failure renders the classified Persian copy,
 * never a raw server message.
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useEffect, useRef, useState } from "react";
import { Alert, ScrollView, Share, StyleSheet, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { CodeDisplay } from "../components/CodeDisplay";
import { QRCodeView } from "../components/QRCodeView";
import { CountdownTimer } from "../components/CountdownTimer";
import {
  ConnectionVisual,
  connectionStateLabel,
} from "../components/ConnectionVisual";
import {
  useConnectionRequest,
  useRegenerateConnectionRequest,
  useRevokeConnectionRequest,
} from "../hooks/useConnections";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { connectionErrorToMessage } from "../utils/connectionErrors";
import { Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Code">;
type RouteParams = RouteProp<CareNetworkStackParamList, "CareNetwork.Code">;

/** Poll cadence for the pending-request status — real server state, no fake progress. */
const REQUEST_STATUS_POLL_MS = 5000;

export function ConnectionCodeScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteParams>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const queryClient = useQueryClient();

  const { connectionRequestId, code, qrRef, expiresAt } = route.params;

  const regenerate = useRegenerateConnectionRequest();
  const revoke = useRevokeConnectionRequest();
  const [error, setError] = useState<string | null>(null);

  // The request's live status is the connection process's real progress:
  // pending → accepted/rejected/expired/revoked, straight from the server.
  // Polling stops the moment the request settles.
  const requestQuery = useConnectionRequest(connectionRequestId, (status) =>
    status === undefined || status === "pending" ? REQUEST_STATUS_POLL_MS : false,
  );
  const requestStatus = requestQuery.data?.status;
  const listInvalidated = useRef(false);

  useEffect(() => {
    if (requestStatus === "pending") return;
    if (!listInvalidated.current) {
      listInvalidated.current = true;
      void queryClient.invalidateQueries({ queryKey: ["connection"] });
    }
  }, [requestStatus, queryClient]);

  const handleShare = async () => {
    try {
      await Share.share({
        message: `کد اتصال به سلامت: ${code}\n\nاین کد فقط ۱۰ دقیقه معتبر است.`,
      });
    } catch {
      // User cancelled — nothing to report.
    }
  };

  const handleRegenerate = () => {
    Alert.alert(
      "بازسازی کد",
      "کد فعلی لغو و کد جدید تولید می‌شود. ادامه می‌دهید؟",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "بازسازی",
          style: "destructive",
          onPress: () => {
            setError(null);
            regenerate
              .mutateAsync(connectionRequestId)
              .then((newReq) => {
                listInvalidated.current = false;
                navigation.replace(Routes.CareNetwork.Code, {
                  connectionRequestId: newReq.id,
                  code: newReq.code,
                  qrRef: newReq.qr_ref,
                  expiresAt: newReq.expires_at,
                });
              })
              .catch((err: unknown) => {
                setError(
                  connectionErrorToMessage(err, "خطا در بازسازی کد. لطفاً دوباره تلاش کنید."),
                );
              });
          },
        },
      ],
    );
  };

  const handleCancel = () => {
    Alert.alert(
      "لغو درخواست",
      "این درخواست اتصال لغو می‌شود و طرف مقابل نمی‌تواند با این کد متصل شود.",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "لغو درخواست",
          style: "destructive",
          onPress: () => {
            setError(null);
            revoke
              .mutateAsync(connectionRequestId)
              .then(() => {
                navigation.popToTop();
              })
              .catch((err: unknown) => {
                setError(
                  connectionErrorToMessage(err, "خطا در لغو درخواست. لطفاً دوباره تلاش کنید."),
                );
              });
          },
        },
      ],
    );
  };

  // ============== Terminal request states (real, from the server) ==============
  if (requestStatus === "accepted") {
    return (
      <Screen scrollable>
        <MedicationSelectionHeader title="کد اتصال" onBack={() => navigation.goBack()} showBack={false} />
        <ScrollView contentContainerStyle={styles.content}>
          <ConnectionVisual type="caregiver" state="accepted" />
          <Spacer size={20} />
          <AppText variant="headingMd" align="center">
            اتصال انجام شد
          </AppText>
          <Spacer size={8} />
          <AppText variant="bodyMd" color="secondary" align="center">
            درخواست شما پذیرفته شد و اتصال فعال است.
          </AppText>
          <Spacer size={32} />
          <Button
            title="مشاهده ارتباط‌ها"
            onPress={() => navigation.popToTop()}
            fullWidth
            size="lg"
          />
        </ScrollView>
      </Screen>
    );
  }

  if (requestStatus === "rejected" || requestStatus === "revoked") {
    const label =
      requestStatus === "rejected" ? "این درخواست رد شده است." : "این درخواست لغو شده است.";
    return (
      <Screen scrollable>
        <MedicationSelectionHeader title="کد اتصال" onBack={() => navigation.goBack()} showBack={false} />
        <ScrollView contentContainerStyle={styles.content}>
          <ConnectionVisual type="caregiver" state={requestStatus} />
          <Spacer size={20} />
          <AppText variant="headingMd" align="center">
            {label}
          </AppText>
          <Spacer size={8} />
          <AppText variant="bodyMd" color="secondary" align="center">
            می‌توانید درخواست اتصال جدیدی بسازید.
          </AppText>
          <Spacer size={32} />
          <Button
            title="بازگشت به ارتباط‌ها"
            onPress={() => navigation.popToTop()}
            fullWidth
            size="lg"
          />
        </ScrollView>
      </Screen>
    );
  }

  // ============== pending (or status not yet fetched) ==============
  return (
    <Screen scrollable>
      <MedicationSelectionHeader title="کد اتصال" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        {error ? <ErrorBanner message={error} /> : null}

        <AppText variant="bodyMd" color="secondary" align="center">
          این کد یا QR را فقط در اختیار فرد مورد نظر قرار دهید.
        </AppText>

        <Spacer size={16} />

        <AppText variant="bodyMd" align="center" color="secondary">
          {connectionStateLabel("pending")}
        </AppText>

        <Spacer size={16} />

        <CountdownTimer expiresAt={expiresAt} />

        <Spacer size={24} />

        <AppText variant="labelMd" align="center" color="tertiary">
          کد ۶ رقمی
        </AppText>
        <Spacer size={12} />
        <CodeDisplay code={code} size="lg" />

        <Spacer size={32} />

        <AppText variant="labelMd" align="center" color="tertiary">
          یا اسکن این QR
        </AppText>
        <Spacer size={12} />
        <QRCodeView value={qrRef} size={220} />

        <Spacer size={32} />

        <View style={styles.actions}>
          <Button
            title="اشتراک‌گذاری کد"
            onPress={handleShare}
            variant="secondary"
            leftIcon="Share"
            fullWidth
            accessibilityHint="کد از طریق اشتراک‌گذاری دستگاه ارسال می‌شود"
          />
          <Spacer size={12} />
          <Button
            title="بازسازی کد"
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
