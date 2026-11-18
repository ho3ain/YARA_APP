/**
 * Consultation Chat Screen (Workstream 6: Consultation Room).
 *
 * Real-time and asynchronous messaging within the authorized consultation window.
 * Enforces server-owned permissions, delivery states, and safety emergency banners.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TextInput,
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
  type Message,
} from "@/src/lib/api/endpoints/consultation";

interface RouteParams {
  conversationId: string;
  caseId: string;
  isClosed?: boolean;
}

export function ConsultationChatScreen() {
  const route = useRoute();
  const { conversationId, caseId, isClosed } = (route.params as RouteParams) || {
    conversationId: "",
    caseId: "",
    isClosed: false,
  };
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;

  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const flatListRef = useRef<FlatList<Message>>(null);

  const loadMessages = useCallback(async () => {
    if (!conversationId) return;
    try {
      const data = await consultationApi.listMessages(conversationId);
      setMessages(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err: any) {
      setError(err?.message || "خطا در بارگذاری پیام‌ها");
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    loadMessages();
    const interval = setInterval(loadMessages, 5000);
    return () => clearInterval(interval);
  }, [loadMessages]);

  const handleSend = async () => {
    if (!input.trim() || sending || isClosed || !isOnline) return;
    const textToSend = input.trim();
    setInput("");
    setSending(true);
    try {
      const msg = await consultationApi.sendMessage(conversationId, {
        content: textToSend,
        dedupe_key: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      });
      setMessages((prev) => [...prev, msg]);
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (err: any) {
      setError(err?.message || "خطا در ارسال پیام");
    } finally {
      setSending(false);
    }
  };

  const getStatusIcon = (state: string) => {
    switch (state) {
      case "READ":
        return <AppIcon name="CheckCheck" size={14} color={theme.colors.status.info} />;
      case "DELIVERED":
        return <AppIcon name="CheckCheck" size={14} color={theme.colors.text.tertiary} />;
      case "SENT":
      case "ACCEPTED":
        return <AppIcon name="Check" size={14} color={theme.colors.text.tertiary} />;
      default:
        return <AppIcon name="Clock" size={14} color={theme.colors.text.tertiary} />;
    }
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom"]}>
      <Header
        title="اتاق گفتگوی مشاوره"
        subtitle={isClosed ? "جلسه مشاوره به پایان رسیده است" : "اتصال امن و رمزگذاری شده"}
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      {/* Safety emergency banner */}
      <View style={styles.emergencyBanner}>
        <AppIcon name="AlertTriangle" size={16} color={theme.colors.status.warning} />
        <AppText variant="captionSm" color="secondary" style={styles.emergencyText}>
          این گفتگو برای اورژانس پزشکی نیست. در صورت خطر جانی با ۱۱۵ تماس بگیرید.
        </AppText>
      </View>

      {isClosed && (
        <View style={styles.closedBanner}>
          <AppText variant="captionMd" color="inverse" align="center">
            این پرونده بسته شده است و امکان ارسال پیام جدید وجود ندارد.
          </AppText>
        </View>
      )}

      {loading ? (
        <LoadingState message="در حال بارگذاری پیام‌ها..." />
      ) : error && messages.length === 0 ? (
        <ErrorState
          message="خطا در دریافت پیام‌ها"
          detail={error}
          onRetry={loadMessages}
          retryLabel="تلاش مجدد"
        />
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.message_id || `${item.conversation_seq}`}
          contentContainerStyle={styles.messageList}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            const isPatient = item.sender_role === "PATIENT";
            const timeStr = item.sent_at
              ? new Date(item.sent_at).toLocaleTimeString("fa-IR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "";

            return (
              <View
                style={[
                  styles.messageBubbleWrapper,
                  isPatient ? styles.patientWrapper : styles.providerWrapper,
                ]}
              >
                <View
                  style={[
                    styles.messageBubble,
                    isPatient ? styles.patientBubble : styles.providerBubble,
                  ]}
                >
                  <AppText
                    variant="captionSm"
                    weight="bold"
                    color={isPatient ? "primary" : "secondary"}
                    style={styles.senderLabel}
                  >
                    {isPatient ? "شما" : "ارائه‌دهنده خدمت"}
                  </AppText>
                  <AppText
                    variant="bodyMd"
                    color="primary"
                    style={styles.messageContent}
                  >
                    {item.content_encrypted || "(پیام محرمانه)"}
                  </AppText>
                  <View style={styles.messageFooter}>
                    <AppText variant="captionSm" color="tertiary">
                      {timeStr}
                    </AppText>
                    {isPatient && getStatusIcon(item.delivery_state)}
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Message Input Box */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 80 : 0}
      >
        <View style={styles.inputContainer}>
          <TextInput
            style={[
              styles.textInput,
              {
                color: theme.colors.text.primary,
                backgroundColor: theme.colors.background.elevated,
                borderColor: theme.colors.border.secondary,
              },
            ]}
            placeholder={isClosed ? "گفتگو بسته است" : "پیام خود را بنویسید..."}
            placeholderTextColor={theme.colors.text.tertiary}
            value={input}
            onChangeText={setInput}
            editable={!isClosed && isOnline && !sending}
            multiline
            maxLength={1000}
          />
          <TouchableOpacity
            style={[
              styles.sendButton,
              {
                backgroundColor:
                  !input.trim() || isClosed || !isOnline || sending
                    ? theme.colors.background.tinted
                    : theme.colors.action.primary,
              },
            ]}
            onPress={handleSend}
            disabled={!input.trim() || isClosed || !isOnline || sending}
            accessibilityRole="button"
            accessibilityLabel="ارسال پیام"
          >
            <AppIcon
              name="Send"
              size={18}
              color={
                !input.trim() || isClosed || !isOnline || sending
                  ? theme.colors.text.tertiary
                  : "#FFFFFF"
              }
            />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    emergencyBanner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.tinted,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.xs,
      gap: theme.spacing.xs,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    emergencyText: {
      flex: 1,
      textAlign: "right",
    },
    closedBanner: {
      backgroundColor: theme.colors.background.tinted,
      paddingVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.lg,
    },
    messageList: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing.xl,
      gap: theme.spacing.sm,
    },
    messageBubbleWrapper: {
      width: "100%",
      flexDirection: "row",
    },
    patientWrapper: {
      justifyContent: "flex-start",
    },
    providerWrapper: {
      justifyContent: "flex-end",
    },
    messageBubble: {
      maxWidth: "80%",
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      gap: theme.spacing.xxs,
    },
    patientBubble: {
      backgroundColor: theme.colors.background.tinted,
      borderBottomRightRadius: theme.radius.xs,
    },
    providerBubble: {
      backgroundColor: theme.colors.background.elevated,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderBottomLeftRadius: theme.radius.xs,
    },
    senderLabel: {
      textAlign: "right",
    },
    messageContent: {
      textAlign: "right",
      lineHeight: 22,
    },
    messageFooter: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: theme.spacing.xxs,
      marginTop: theme.spacing.xxs,
    },
    inputContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      gap: theme.spacing.sm,
    },
    textInput: {
      flex: 1,
      minHeight: 40,
      maxHeight: 100,
      borderWidth: 1,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      textAlign: "right",
      fontSize: 14,
    },
    sendButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
    },
  });
