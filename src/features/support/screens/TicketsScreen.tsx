/**
 * TicketsScreen — «تیکت‌های من» (OPS-063).
 *
 * The customer's OWN tickets over `GET /support/tickets` (the backend derives
 * the scope from the session — the app never passes a "user" filter). Full
 * honest states: loading / error-with-retry / empty / list. Tapping a row
 * opens the real detail; «گزارش مشکل» opens the create form. Status chips use
 * the contract's exact vocabulary — nothing is invented or renamed.
 */

import { Button } from "@/src/components/ui/Button";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Chip } from "@/src/components/ui/Chip";
import { Card } from "@/src/components/ui/Card";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import { navigationRef } from "@/src/navigation/navigationRef";
import { toPersianDigits } from "@/src/utils/digits";
import type {
  SupportTicketListItem,
  SupportTicketStatus,
} from "@/src/lib/api/endpoints/support";
import { useMyTickets } from "../hooks/useSupportTickets";

/** Contract-exact status vocabulary, Persian-first (no renames). */
export const TICKET_STATUS_FA: Record<SupportTicketStatus, string> = {
  NEW: "جدید",
  OPEN: "باز",
  IN_PROGRESS: "در حال بررسی",
  WAITING_USER: "در انتظار پاسخ شما",
  RESOLVED: "حل شد",
  CLOSED: "بسته شد",
};

function statusChipVariant(status: SupportTicketStatus) {
  if (status === "RESOLVED" || status === "CLOSED") return "success" as const;
  if (status === "WAITING_USER") return "warning" as const;
  return "info" as const;
}

function TicketRow({
  ticket,
  onPress,
}: {
  ticket: SupportTicketListItem;
  onPress: () => void;
}) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`تیکت: ${ticket.subject}`}
      onPress={onPress}
      testID={`ticket-row-${ticket.conversation_id}`}
    >
      <Card style={styles.row}>
        <View style={styles.rowHead}>
          <AppText variant="bodyMd" weight="semibold" style={styles.subject}>
            {ticket.subject}
          </AppText>
          <Chip
            label={TICKET_STATUS_FA[ticket.status]}
            variant={statusChipVariant(ticket.status)}
            size="sm"
          />
        </View>
        <AppText variant="bodySm" color="secondary">
          {toPersianDigits(new Date(ticket.updated_at).toLocaleDateString("fa-IR"))}
        </AppText>
      </Card>
    </Pressable>
  );
}

export function TicketsScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const { data, isLoading, isError, refetch } = useMyTickets();
  const { isConnected } = useNetInfo();

  return (
    <Screen scrollable>
      <View style={styles.header}>
        <AppText variant="headingMd">تیکت‌های من</AppText>
        <AppText variant="bodySm" color="secondary">
          پیگیری گزارش‌هایی که برای پشتیبانی ثبت کرده‌اید
        </AppText>
      </View>

      <Button
        title="گزارش مشکل جدید"
        leftIcon="Flag"
        fullWidth
        disabled={!isConnected}
        onPress={() =>
          navigationRef.navigate(Routes.Support.CreateTicket, {})
        }
        testID="tickets-create-cta"
      />
      {!isConnected ? (
        <AppText variant="bodySm" color="secondary" style={styles.offlineNote}>
          آفلاین هستید؛ ثبت گزارش جدید به اینترنت نیاز دارد.
        </AppText>
      ) : null}

      {isLoading ? <LoadingState message="در حال دریافت تیکت‌ها..." /> : null}

      {isError ? (
        <ErrorState
          message="دریافت تیکت‌ها ناموفق بود"
          detail="اتصال اینترنت را بررسی کنید و دوباره تلاش کنید."
          onRetry={() => refetch()}
        />
      ) : null}

      {data && data.items.length === 0 ? (
        <EmptyState
          illustration="support"
          title="هنوز تیکتی ندارید"
          message="اگر مشکلی در برنامه دیدید، با «گزارش مشکل جدید» برای ما بفرستید؛ پاسخ پشتیبانی همین‌جا نمایش داده می‌شود."
        />
      ) : null}

      {data && data.items.length > 0 ? (
        <View style={styles.list}>
          {data.items.map((ticket) => (
            <TicketRow
              key={ticket.conversation_id}
              ticket={ticket}
              onPress={() =>
                navigationRef.navigate(Routes.Support.TicketDetail, {
                  ticketId: ticket.conversation_id,
                })
              }
            />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.md,
    },
    offlineNote: {
      marginTop: theme.spacing.xs,
    },
    list: {
      gap: theme.spacing.sm,
      marginTop: theme.spacing.md,
    },
    row: {
      gap: theme.spacing.xs,
    },
    rowHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    subject: {
      flexShrink: 1,
      textAlign: "right",
    },
  });
