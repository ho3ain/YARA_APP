/**
 * TicketDetailScreen — گفت‌وگوی تیکت (OPS-063).
 *
 * Renders the CUSTOMER-VISIBLE thread over `GET /support/tickets/:id/messages`
 * — INTERNAL notes never arrive (the backend filters them) and the UI never
 * assumes or fabricates them. The customer can reply with a fresh
 * Idempotency-Key per attempt (OPS-047). There is deliberately NO
 * resolve/close affordance: lifecycle transitions are a staff permission
 * (`support.ticket.status`) and the contract exposes none to customers.
 */

import { Button } from "@/src/components/ui/Button";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { Input } from "@/src/components/ui/Input";
import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { SalamatError } from "@/src/lib/api/errors";
import type {
  SupportTicketMessage,
  SupportTicketStatus,
} from "@/src/lib/api/endpoints/support";
import { TICKET_STATUS_FA } from "./TicketsScreen";
import {
  useTicketDetail,
  useTicketMessages,
  useTicketReplyMutation,
} from "../hooks/useSupportTickets";
import { describeApiError } from "@/src/lib/api/errorMessages";

function MessageBubble({ message }: { message: SupportTicketMessage }) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const isCustomer = message.author_role === "CUSTOMER";
  return (
    <View
      style={[styles.bubbleWrap, isCustomer ? styles.bubbleWrapSelf : null]}
      testID={`message-${message.message_id}`}
    >
      <Card variant={isCustomer ? "default" : "outlined"} padding="sm">
        <AppText
          variant="bodySm"
          color="secondary"
          style={styles.bubbleAuthor}
        >
          {isCustomer ? "شما" : "پشتیبانی"}
          {" · "}
          {message.sent_at
            ? new Date(message.sent_at).toLocaleDateString("fa-IR")
            : ""}
        </AppText>
        <AppText variant="bodyMd">{message.content}</AppText>
      </Card>
    </View>
  );
}

export function TicketDetailScreen({
  route,
}: {
  route: { params: { ticketId: string } };
}) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const { ticketId } = route.params;
  const { isConnected } = useNetInfo();

  const detail = useTicketDetail(ticketId);
  const thread = useTicketMessages(ticketId);
  const reply = useTicketReplyMutation(ticketId);
  const [draft, setDraft] = useState("");

  const trimmed = draft.trim();
  const canReply = isConnected && !reply.isPending && trimmed.length > 0;

  const send = () => {
    if (!canReply) return;
    reply.mutate(trimmed, {
      onSuccess: () => setDraft(""),
    });
  };

  if (detail.isLoading) {
    return (
      <Screen>
        <LoadingState message="در حال دریافت تیکت..." />
      </Screen>
    );
  }

  if (detail.isError) {
    const err = detail.error as SalamatError | null;
    return (
      <Screen>
        <ErrorState
          message="دریافت تیکت ناموفق بود"
          detail={err?.status === 403 || err?.status === 404
            ? "این تیکت در دسترس شما نیست."
            : "اتصال اینترنت را بررسی کنید و دوباره تلاش کنید."}
          onRetry={() => detail.refetch()}
        />
      </Screen>
    );
  }

  const ticket = detail.data;
  if (!ticket) return null;

  const isClosed = ticket.status === "RESOLVED" || ticket.status === "CLOSED";

  return (
    <Screen scrollable>
      <View style={styles.header}>
        <AppText variant="headingMd" style={styles.subject}>
          {ticket.subject}
        </AppText>
        <Chip label={TICKET_STATUS_FA[ticket.status as SupportTicketStatus]} />
      </View>

      {isClosed ? (
        <Card variant="outlined" padding="sm" style={styles.closedNote}>
          <AppText variant="bodySm" color="secondary">
            این تیکت {TICKET_STATUS_FA[ticket.status as SupportTicketStatus]} است.
            برای موضوع جدید، گزارش جدیدی ثبت کنید.
          </AppText>
        </Card>
      ) : null}

      {thread.isLoading ? (
        <LoadingState message="در حال دریافت گفت‌وگو..." size="small" />
      ) : null}

      {thread.isError ? (
        <ErrorState
          message="دریافت گفت‌وگو ناموفق بود"
          onRetry={() => thread.refetch()}
        />
      ) : null}

      {thread.data && thread.data.items.length === 0 ? (
        <EmptyState
          icon="MessagesSquare"
          title="هنوز پاسخی نیست"
          message="گزارش شما ثبت شده است؛ پاسخ پشتیبانی همین‌جا نمایش داده می‌شود."
        />
      ) : null}

      {thread.data && thread.data.items.length > 0 ? (
        <View style={styles.thread}>
          {[...thread.data.items]
            .sort(
              (a, b) =>
                (a.conversation_seq ?? 0) - (b.conversation_seq ?? 0),
            )
            .map((message) => (
              <MessageBubble key={message.message_id} message={message} />
            ))}
        </View>
      ) : null}

      <View style={styles.replyBox}>
        <Input
          label="پاسخ شما"
          placeholder="پاسخ خود را بنویسید..."
          value={draft}
          onChangeText={setDraft}
          multiline
          maxLength={5000}
          testID="reply-input"
        />
        <Button
          title="ارسال"
          leftIcon="Send"
          fullWidth
          loading={reply.isPending}
          disabled={!canReply}
          onPress={send}
          testID="reply-submit"
        />
        {!isConnected ? (
          <AppText variant="bodySm" color="secondary">
            آفلاین هستید؛ ارسال پاسخ به اینترنت نیاز دارد.
          </AppText>
        ) : null}
        {reply.isError ? (
          <ErrorState
            message="ارسال پاسخ ناموفق بود"
            detail={
              describeApiError(reply.error, undefined)
            }
            onRetry={send}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.md,
    },
    subject: {
      textAlign: "right",
    },
    closedNote: {
      marginBottom: theme.spacing.md,
    },
    thread: {
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.lg,
    },
    bubbleWrap: {
      alignSelf: "flex-start",
      maxWidth: "92%",
    },
    bubbleWrapSelf: {
      alignSelf: "flex-end",
    },
    bubbleAuthor: {
      marginBottom: theme.spacing.xxs,
    },
    replyBox: {
      gap: theme.spacing.sm,
      marginTop: theme.spacing.md,
    },
  });
