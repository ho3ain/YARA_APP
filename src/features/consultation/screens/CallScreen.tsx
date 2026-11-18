/**
 * Consultation Call Screen (Workstream 6: Audio/Video Calling).
 *
 * Implements the call session state machine, short-lived RTC token handshake,
 * and media control toggles (Mute, Camera, Speaker, End Call).
 */

import React, { useCallback, useEffect, useState } from "react";
import {
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useRoute } from "@react-navigation/native";
import { useNetInfo } from "@react-native-community/netinfo";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { navigationRef } from "@/src/navigation/navigationRef";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  consultationApi,
  type CallSession,
} from "@/src/lib/api/endpoints/consultation";

interface RouteParams {
  serviceCaseId: string;
  callType: "AUDIO" | "VIDEO";
}

export function CallScreen() {
  const route = useRoute();
  const { serviceCaseId, callType } = (route.params as RouteParams) || {
    serviceCaseId: "",
    callType: "AUDIO",
  };
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;

  const [call, setCall] = useState<CallSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [callDuration, setCallDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(callType === "VIDEO");
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);

  const initCall = useCallback(async () => {
    if (!serviceCaseId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await consultationApi.createCall({
        service_case_id: serviceCaseId,
        call_type: callType,
      });
      setCall(data);
    } catch (err: any) {
      setError(
        err?.message ||
          "امکان برقراری تماس وجود ندارد. لطفا تنظیمات زیرساخت صوتی/تصویری را بررسی کنید.",
      );
    } finally {
      setLoading(false);
    }
  }, [serviceCaseId, callType]);

  useEffect(() => {
    initCall();
  }, [initCall]);

  useEffect(() => {
    let timer: any;
    if (call?.status === "CONNECTED" || call?.token) {
      timer = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [call?.status, call?.token]);

  const handleEndCall = async () => {
    if (call?.call_id) {
      try {
        await consultationApi.transitionCall(call.call_id, { to: "ENDED" });
      } catch (e) {
        // silent fail on end transition
      }
    }
    navigationRef.goBack();
  };

  const formatDuration = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const remainingSecs = sec % 60;
    return `${mins.toString().padStart(2, "0")}:${remainingSecs.toString().padStart(2, "0")}`;
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom"]}>
      <Header
        title={callType === "VIDEO" ? "تماس تصویری مشاوره" : "تماس صوتی مشاوره"}
        subtitle="اتصال رمزگذاری شده و امن"
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      {loading ? (
        <LoadingState message="در حال آماده‌سازی ارتباط امن و دریافت توکن نشست..." />
      ) : error ? (
        <View style={styles.content}>
          <ErrorState
            message="عدم امکان برقراری تماس"
            detail={error}
            onRetry={initCall}
            retryLabel="تلاش مجدد"
          />
          <Button
            title="بازگشت به جزئیات مشاوره"
            variant="outline"
            fullWidth
            onPress={() => navigationRef.goBack()}
          />
        </View>
      ) : (
        <View style={styles.callContainer}>
          {/* Main Visual Area */}
          <View style={styles.mediaArea}>
            <View style={styles.avatarCircle}>
              <AppIcon
                name={callType === "VIDEO" ? "Video" : "PhoneCall"}
                size={48}
                color={theme.colors.action.primary}
              />
            </View>
            <AppText variant="headingMd" weight="bold" style={styles.peerTitle}>
              پزشک / مشاور سلامت
            </AppText>
            <AppText variant="bodyMd" color="secondary" style={styles.statusLabel}>
              {call?.token ? "در حال مکالمه" : "در حال برقراری تماس..."}
            </AppText>
            <AppText variant="headingLg" weight="bold" color="primary" style={styles.durationText}>
              {formatDuration(callDuration)}
            </AppText>
          </View>

          {/* Controls Bar */}
          <View style={styles.controlsBar}>
            {/* Audio Mute */}
            <TouchableOpacity
              style={[
                styles.controlButton,
                isMuted && { backgroundColor: theme.colors.status.warning },
              ]}
              onPress={() => setIsMuted((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel="قطع/وصل صدا"
            >
              <AppIcon
                name={isMuted ? "MicOff" : "Mic"}
                size={24}
                color={isMuted ? "#FFFFFF" : theme.colors.text.primary}
              />
            </TouchableOpacity>

            {/* Video Toggle */}
            {callType === "VIDEO" && (
              <TouchableOpacity
                style={[
                  styles.controlButton,
                  !isVideoEnabled && { backgroundColor: theme.colors.background.tinted },
                ]}
                onPress={() => setIsVideoEnabled((prev) => !prev)}
                accessibilityRole="button"
                accessibilityLabel="دوربین"
              >
                <AppIcon
                  name={isVideoEnabled ? "Video" : "VideoOff"}
                  size={24}
                  color={theme.colors.text.primary}
                />
              </TouchableOpacity>
            )}

            {/* Speaker Toggle */}
            <TouchableOpacity
              style={[
                styles.controlButton,
                isSpeakerOn && { backgroundColor: theme.colors.background.tinted },
              ]}
              onPress={() => setIsSpeakerOn((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel="اسپیکر"
            >
              <AppIcon
                name={isSpeakerOn ? "Volume2" : "VolumeX"}
                size={24}
                color={theme.colors.text.primary}
              />
            </TouchableOpacity>

            {/* Hangup */}
            <TouchableOpacity
              style={[styles.controlButton, styles.hangupButton]}
              onPress={handleEndCall}
              accessibilityRole="button"
              accessibilityLabel="پایان تماس"
            >
              <AppIcon name="PhoneOff" size={26} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    content: {
      flex: 1,
      padding: theme.spacing.lg,
      justifyContent: "center",
      gap: theme.spacing.md,
    },
    callContainer: {
      flex: 1,
      justifyContent: "space-between",
      padding: theme.spacing.xl,
      paddingBottom: theme.spacing["4xl"],
    },
    mediaArea: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.md,
    },
    avatarCircle: {
      width: 100,
      height: 100,
      borderRadius: 50,
      backgroundColor: theme.colors.background.tinted,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: theme.spacing.md,
    },
    peerTitle: {
      textAlign: "center",
    },
    statusLabel: {
      textAlign: "center",
    },
    durationText: {
      textAlign: "center",
      marginTop: theme.spacing.sm,
    },
    controlsBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-evenly",
      paddingVertical: theme.spacing.lg,
      backgroundColor: theme.colors.background.elevated,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    controlButton: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    hangupButton: {
      backgroundColor: theme.colors.status.error,
      borderColor: theme.colors.status.error,
    },
  });
