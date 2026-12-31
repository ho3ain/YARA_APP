/**
 * ConnectionCodeScreen — 4-Step Care Network Invitation Flow (Step 3: صدور دعوت).
 *
 * The creator's side of a pending connection request:
 * - Standard YARA header (MedicationSelectionHeader)
 * - 6-digit code + QR code display
 * - Live countdown timer (10 minutes)
 * - Copy code capability with feedback
 * - OS Share Sheet integration with structured Persian invitation text
 * - Quick step-by-step helper guide for the invitee
 * - Revocation & regeneration actions with confirmation alerts
 * - Polled live request status from server (pending -> accepted / rejected / expired / revoked)
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useEffect, useRef, useState } from "react";
import { Alert, ScrollView, Share, StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";
import { useQueryClient } from "@tanstack/react-query";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Spacer } from "@/src/components/ui/Spacer";
import { Card } from "@/src/components/ui/Card";
import { CodeDisplay } from "../components/CodeDisplay";
import { QRCodeView } from "../components/QRCodeView";
import { CountdownTimer } from "../components/CountdownTimer";
import { WizardProgressBar } from "../components/WizardProgressBar";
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

const REQUEST_STATUS_POLL_MS = 5000;

export function ConnectionCodeScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteParams>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const queryClient = useQueryClient();

  const { connectionRequestId, code: initialCode, qrRef: initialQrRef, expiresAt: initialExpiresAt, alias, relationship } = route.params;

  const [displayCode, setDisplayCode] = useState(initialCode ?? "");
  const [displayQrRef, setDisplayQrRef] = useState(initialQrRef ?? "");
  const [displayExpiresAt, setDisplayExpiresAt] = useState(initialExpiresAt ?? "");

  const regenerate = useRegenerateConnectionRequest();
  const revoke = useRevokeConnectionRequest();
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const requestQuery = useConnectionRequest(connectionRequestId, (status) =>
    status === undefined || status === "pending" ? REQUEST_STATUS_POLL_MS : false,
  );
  const requestStatus = requestQuery.data?.status;
  const listInvalidated = useRef(false);

  useEffect(() => {
    if (!displayCode && connectionRequestId) {
      regenerate
        .mutateAsync(connectionRequestId)
        .then((newReq) => {
          setDisplayCode(newReq.code);
          setDisplayQrRef(newReq.qr_ref);
          setDisplayExpiresAt(newReq.expires_at);
        })
        .catch(() => {
          // If already settled, requestQuery handles it
        });
    }
  }, [displayCode, connectionRequestId]);

  useEffect(() => {
    if (requestStatus === "pending") return;
    if (!listInvalidated.current) {
      listInvalidated.current = true;
      void queryClient.invalidateQueries({ queryKey: ["connection"] });
    }
  }, [requestStatus, queryClient]);

  const handleCopyCode = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(displayCode);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      // Fallback
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  const handleShare = async () => {
    try {
      const companionTitle = alias || relationship || "همراه عزیز";
      const message = [
        `سلام ${companionTitle}!`,
        "دعوت‌نامه اتصال به شبکه مراقبت سلامت در سامانه یارا:",
        "",
        `کد ۶ رقمی اتصال شما: ${displayCode}`,
        "مدت اعتبار این کد: ۱۰ دقیقه",
        "",
        "راهنمای گام‌به‌گام اتصال:",
        "۱. برنامه یارا را در تلفن همراه خود باز کنید.",
        "۲. در بخش «شبکه مراقبت»، گزینه «اتصال به بیمار» را انتخاب کنید.",
        "۳. کد ۶ رقمی بالا را وارد کرده یا بارکد QR را اسکن نمایید.",
      ].join("\n");

      await Share.share({
        message,
        title: "دعوت‌نامه اتصال به شبکه مراقبت یارا",
      });
    } catch {
      // User cancelled share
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
                  alias,
                  relationship,
                });
              })
              .catch((err: unknown) => {
                const msg = connectionErrorToMessage(
                  err,
                  "خطا در بازسازی کد. لطفاً دوباره تلاش کنید.",
                );
                setError(msg);
                Toast.show({
                  type: "error",
                  text1: msg,
                  position: "top",
                });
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
                const msg = connectionErrorToMessage(
                  err,
                  "خطا در لغو درخواست. لطفاً دوباره تلاش کنید.",
                );
                setError(msg);
                Toast.show({
                  type: "error",
                  text1: msg,
                  position: "top",
                });
              });
          },
        },
      ],
    );
  };

  // ============== Accepted state ==============
  if (requestStatus === "accepted") {
    return (
      <Screen scrollable contentPadding={0}>
        <MedicationSelectionHeader
          title="کد و دعوت‌نامه"
          onBack={() => navigation.goBack()}
          showBack={false}
        />
        <ScrollView contentContainerStyle={styles.content}>
          <ConnectionVisual type="caregiver" state="accepted" />
          <Spacer size={20} />
          <AppText variant="headingMd" align="center" color="primary">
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

  // ============== Rejected / Revoked state ==============
  if (requestStatus === "rejected" || requestStatus === "revoked") {
    const label =
      requestStatus === "rejected" ? "این درخواست رد شده است." : "این درخواست لغو شده است.";
    return (
      <Screen scrollable contentPadding={0}>
        <MedicationSelectionHeader
          title="کد و دعوت‌نامه"
          onBack={() => navigation.goBack()}
          showBack={false}
        />
        <ScrollView contentContainerStyle={styles.content}>
          <ConnectionVisual type="caregiver" state={requestStatus} />
          <Spacer size={20} />
          <AppText variant="headingMd" align="center" color="primary">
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

  // ============== Pending state ==============
  return (
    <Screen scrollable contentPadding={0}>
      <MedicationSelectionHeader
        title="کد و دعوت‌نامه"
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {error ? (
          <AppText variant="bodySm" color="error" align="center" accessibilityRole="alert">
            {error}
          </AppText>
        ) : null}
        {/* Top Step Title (Centered) & LTR 3-Step ProgressBar */}
        <View style={styles.stepTitleContainer}>
          <AppText
            variant="headingMd"
            color="primary"
            align="center"
            style={styles.centerTitle}
          >
            صدور کد و دعوت‌نامه
          </AppText>
          <Spacer size={8} />
          <WizardProgressBar currentStep={3} />
        </View>

        <Spacer size={16} />

        {/* 100% Full-Width Elevated Status Banner with White Text & Generous Height */}
        <View style={styles.statusBannerCard}>
          <View style={styles.statusBannerRow}>
            <View style={styles.statusIconCircle}>
              <AppIcon name="Clock" size={20} color="#FFFFFF" strokeWidth={2.2} />
            </View>
            <View style={styles.statusBannerTextCol}>
              <AppText variant="bodyMd" weight="bold" color="inverse" style={styles.rightAlign}>
                {connectionStateLabel("pending") ?? "در انتظار تأیید"}
              </AppText>
              <AppText variant="captionSm" color="inverse" style={styles.statusSubtext}>
                {alias ? `برای اتصال به ${alias}، ` : ""}کد ۶ رقمی یا بارکد زیر را ارسال کنید.
              </AppText>
            </View>
          </View>
        </View>

        <Spacer size={16} />

        {/* Primary Share Action at the Top */}
        <Button
          title="اشتراک‌گذاری کد و دعوت‌نامه"
          onPress={handleShare}
          variant="primary"
          leftIcon="Share"
          fullWidth
          size="lg"
          accessibilityHint="کد و راهنما از طریق پیام‌رسان‌های دستگاه ارسال می‌شود"
        />

        <Spacer size={16} />

        {/* Live Countdown */}
        <CountdownTimer expiresAt={displayExpiresAt} />

        <Spacer size={20} />

        {/* Code Card */}
        <Card style={styles.codeCard}>
          <AppText variant="labelMd" align="center" color="secondary">
            کد ۶ رقمی اتصال
          </AppText>
          <Spacer size={12} />
          <CodeDisplay code={displayCode} size="lg" />
          <Spacer size={16} />

          {/* Copy Button & Feedback */}
          <View style={styles.copyRow}>
            <Button
              title={copied ? "کد کپی شد ✓" : "کپی کد ۶ رقمی"}
              onPress={handleCopyCode}
              variant={copied ? "primary" : "secondary"}
              size="md"
              leftIcon={copied ? "Check" : "Copy"}
              accessibilityHint="کد ۶ رقمی را در حافظه موقت کپی می‌کند"
            />
          </View>
        </Card>

        <Spacer size={20} />

        {/* QR Code Card */}
        <Card style={styles.qrCard}>
          <AppText variant="labelMd" align="center" color="secondary">
            یا اسکن بارکد تصویری (QR)
          </AppText>
          <Spacer size={12} />
          <QRCodeView value={displayQrRef} size={190} />
          <Spacer size={8} />
          <AppText variant="captionSm" color="tertiary" align="center">
            همراه شما می‌تواند با دوربین داخل برنامه یارا این بارکد را اسکن کند.
          </AppText>
        </Card>

        <Spacer size={20} />

        {/* Step-by-Step Invitee Guide Card */}
        <Card style={styles.guideCard}>
          <View style={styles.guideHeader}>
            <AppIcon name="HelpCircle" size={18} color={theme.colors.action.primary} />
            <AppText variant="labelMd" weight="bold" color="primary">
              راهنمای اتصال برای فرد دعوت‌شده
            </AppText>
          </View>
          <Spacer size={12} />
          <View style={styles.guideSteps}>
            <View style={styles.guideStepRow}>
              <View style={styles.stepNumBadge}>
                <AppText variant="captionSm" color="primary" weight="bold">۱</AppText>
              </View>
              <AppText variant="captionMd" color="secondary" style={styles.stepText}>
                برنامه سلامت یارا را در گوشی فرد دعوت‌شده باز کنید.
              </AppText>
            </View>

            <View style={styles.guideStepRow}>
              <View style={styles.stepNumBadge}>
                <AppText variant="captionSm" color="primary" weight="bold">۲</AppText>
              </View>
              <AppText variant="captionMd" color="secondary" style={styles.stepText}>
                در تب «شبکه مراقبت»، گزینه «اتصال به بیمار» را انتخاب کنید.
              </AppText>
            </View>

            <View style={styles.guideStepRow}>
              <View style={styles.stepNumBadge}>
                <AppText variant="captionSm" color="primary" weight="bold">۳</AppText>
              </View>
              <AppText variant="captionMd" color="secondary" style={styles.stepText}>
                کد ۶ رقمی بالا را وارد کرده یا بارکد QR را اسکن کنید.
              </AppText>
            </View>
          </View>
        </Card>

        <Spacer size={20} />

        {/* Bottom Actions */}
        <View style={styles.actions}>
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
    stepTitleContainer: {
      alignItems: "center",
      width: "100%",
    },
    centerTitle: {
      textAlign: "center",
      width: "100%",
    },
    rightAlign: {
      textAlign: "right",
      width: "100%",
    },
    statusBannerCard: {
      width: "100%",
      backgroundColor: theme.colors.status.warning,
      borderRadius: theme.radius.lg,
      paddingVertical: 14,
      paddingHorizontal: 16,
    },
    statusBannerRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
    },
    statusIconCircle: {
      width: 38,
      height: 38,
      borderRadius: theme.radius.full,
      backgroundColor: "rgba(255, 255, 255, 0.22)",
      alignItems: "center",
      justifyContent: "center",
    },
    statusBannerTextCol: {
      flex: 1,
    },
    statusSubtext: {
      opacity: 0.95,
      marginTop: 2,
      textAlign: "right",
    },
    codeCard: {
      alignItems: "center",
      padding: theme.spacing.lg,
    },
    copyRow: {
      flexDirection: "row",
      justifyContent: "center",
    },
    qrCard: {
      alignItems: "center",
      padding: theme.spacing.lg,
    },
    guideCard: {
      padding: theme.spacing.md,
      backgroundColor: theme.colors.background.secondary,
    },
    guideHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    guideSteps: {
      gap: 8,
    },
    guideStepRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    stepNumBadge: {
      width: 22,
      height: 22,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    stepText: {
      flex: 1,
      textAlign: "right",
    },
    actions: {
      width: "100%",
    },
  });
