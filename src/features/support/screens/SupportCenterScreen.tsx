/**
 * SupportCenterScreen — the full Help & Connection Center (Prompt 12).
 *
 * Reached from the premium Support hub «خدمات بیشتر → پشتیبانی». The tab home is now the visual hub; all real help/connection/ticket flows live here.
 *
 * Three semantically distinct groups, deliberately NOT equal cards:
 *   1. «ارتباط‌های شما» — the gateway to the CANONICAL connection flows. No
 *      connection engine lives here: every action routes into the existing
 *      Care Network stack (Prompt-11 architecture). Per-type state comes from
 *      the ONE active-connections query grouped client-side — states shown are
 *      contract-real only (connected / not connected; pending is not listable,
 *      so it is never claimed).
 *   2. «راهنما» — prominent search over the real local help corpus +
 *      browseable topics with real actions.
 *   3. «پشتیبانی مستقیم» — deployment-provided channels only
 *      (support.config); a failed hand-off gets an actionable inline fallback
 *      with the address selectable — never a dead-end Alert (UX-045/046,
 *      TS-SUPPORT-FB-001).
 *
 * Feedback constitution: offline actions are disabled-with-reason (the two
 * Alert «اینترنت قطع است» guards are gone), load error is an inline ErrorState
 * that does NOT block search/help, and no fabricated state exists anywhere.
 */

import { Button } from "@/src/components/ui/Button";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Spinner } from "@/src/components/ui/Spinner";
import type { AppTheme } from "@/src/theme/types";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { SearchField } from "@/src/components/ui/SearchField";
import React, { useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useConnections } from "@/src/features/connection/hooks/useConnections";
import { ConnectionVisual } from "@/src/features/connection/components/ConnectionVisual";
import type { ConnectionType } from "@/src/features/connection/constants/connectionTypes";
import { useAccountStore } from "@/src/app/state/accountStore";
import { Routes } from "@/src/navigation/routes";
import { navigationRef } from "@/src/navigation/navigationRef";
import {
  resolveSupportChannels,
  type SupportChannel,
} from "@/src/config/support.config";
import { toPersianDigits } from "@/src/utils/digits";
import { faqEntriesFromPage, faqEmptyMessage } from "../model/faq";
import { useFaqArticles } from "../hooks/useFaqArticles";
import { HelpTopicsList } from "../components/HelpTopicsList";
import { useMyTickets } from "../hooks/useSupportTickets";
import { RecentSearchesRow } from "../components/RecentSearchesRow";
import { useRecentSearches } from "../hooks/useRecentSearches";
import { Card } from "@/src/components/ui/Card";

const CHANNEL_ICONS: Record<SupportChannel["kind"], IconName> = {
  email: "Mail",
  phone: "Phone",
  emergency: "Phone",
  telegram: "Send",
  // lucide has no brand glyphs; MessageCircle stands in for WhatsApp (documented exception)
  whatsapp: "MessageCircle",
  web: "Globe",
};

/** The connection scenarios Support gateways to — contract-real types only. */
type ConnectionScenario = {
  type: ConnectionType;
  title: string;
  /** Truthful one-liner: what this gateway actually does in this build. */
  caption: string;
  actionLabel: string;
};

export function SupportCenterScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const channels = useMemo(() => resolveSupportChannels(), []);
  const { isConnected } = useNetInfo();
  const accountInfo = useAccountStore((s) => s.accountInfo);
  const isPatient = accountInfo?.role === "patient";

  const [query, setQuery] = useState("");
  const [openTopicId, setOpenTopicId] = useState<string | null>(null);
  const [channelError, setChannelError] = useState<SupportChannel | null>(null);

  // ONE query for the whole group — grouped client-side per type (no
  // duplicate fetches). Pending outgoing requests are intentionally NOT shown:
  // the contract lists connections, not requests-by-initiator.
  const {
    data: connectionData,
    isLoading,
    isError,
    refetch,
  } = useConnections({
    status: "active",
  });
  const activeByType = useMemo(() => {
    const counts = new Map<ConnectionType, number>();
    for (const conn of connectionData?.items ?? []) {
      counts.set(
        conn.connection_type,
        (counts.get(conn.connection_type) ?? 0) + 1,
      );
    }
    return counts;
  }, [connectionData]);

  // OPS-063 — the REAL count behind «تیکت‌های من» (own tickets only; the
  // count is contract-derived, never a placeholder). Failed/absent reads
  // degrade to the neutral caption, never a fabricated number.
  const { data: myTickets } = useMyTickets();
  const ticketsCount: number | null = myTickets ? myTickets.items.length : null;

  const scenarios: ConnectionScenario[] = useMemo(() => {
    if (!isPatient) {
      // A caregiver account connects TO patients; doctor/pharmacy requests
      // target patients (target_type: "patient" — not this account's flows).
      return [
        {
          type: "caregiver",
          title: "بیماران",
          caption: "با کد یا QR بیمار، درخواست اتصال او را ببینید و بپذیرید.",
          actionLabel: "ورود کد اتصال",
        },
      ];
    }
    return [
      {
        type: "doctor",
        title: "پزشک",
        caption: "اگر پزشک برای شما کد اتصال فرستاده است، این‌جا وارد کنید.",
        actionLabel: "ورود کد اتصال",
      },
      {
        type: "pharmacy",
        title: "داروخانه",
        caption:
          "اگر داروخانه برای شما کد اتصال فرستاده است، این‌جا وارد کنید.",
        actionLabel: "ورود کد اتصال",
      },
      {
        type: "caregiver",
        title: "مراقب و خانواده",
        caption:
          "کد اتصال بسازید تا مراقب یا عضو خانواده با تأیید شما متصل شود.",
        actionLabel: "ایجاد کد اتصال",
      },
    ];
  }, [isPatient]);

  // OPS-050 — the FAQ corpus lives on the CONTENT platform; search is a real
  // server query (`q`), not a local array scan. A failed request is rendered
  // as «FAQ در دسترس نیست» + retry — never as fabricated local content.
  const faq = useFaqArticles(query);

  // §24/A — recent help searches: recorded when a query actually led to an
  // expanded answer; offered back under the field while it is empty.
  const { recent, record, clear } = useRecentSearches();
  const isSearching = query.trim().length > 0;
  const faqEntries = useMemo(
    () => (faq.data ? faqEntriesFromPage(faq.data) : []),
    [faq.data],
  );

  const openChannel = async (channel: SupportChannel) => {
    setChannelError(null);
    try {
      await Linking.openURL(channel.target);
    } catch {
      // No dead end: the exact address stays on screen (selectable), retry is
      // one tap away. No Alert — one situation, one mechanism (UX-046).
      setChannelError(channel);
    }
  };

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <View style={styles.header}>
        <AppText variant="headingMd" weight="bold">
          مرکز کمک و ارتباط
        </AppText>
        <AppText
          variant="bodySm"
          color="secondary"
          style={styles.headerCaption}
        >
          هر سوالی دارید، از همین‌جا شروع کنید.
        </AppText>
      </View>

      {!isConnected ? (
        <View
          style={[
            styles.offlineBanner,
            { backgroundColor: theme.colors.status.warning },
          ]}
        >
          <AppText
            variant="captionMd"
            color="inverse"
            align="center"
            weight="medium"
          >
            آفلاین هستید؛ ایجاد اتصال و جست‌وجوی راهنما به اینترنت نیاز دارد.
          </AppText>
        </View>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Search — the easiest starting point ── */}
        <SearchField
          value={query}
          onChangeText={(text) => {
            setQuery(text);
            setChannelError(null);
          }}
          placeholder="جستجو در راهنما..."
          accessibilityLabel="جستجو در راهنما"
          onCancel={isSearching ? () => setQuery("") : undefined}
        />

        {!isSearching ? (
          <RecentSearchesRow
            recent={recent}
            onSelect={(term) => setQuery(term)}
            onClear={() => void clear()}
          />
        ) : null}

        {isSearching ? (
          <View style={[styles.card, styles.sectionCard]}>
            {faq.isError ? (
              <ErrorState
                message="FAQ در دسترس نیست"
                onRetry={() => void faq.refetch()}
                retryLabel="تلاش مجدد"
              />
            ) : faq.isLoading && faqEntries.length === 0 ? (
              <View style={styles.groupLoading}>
                <Spinner />
              </View>
            ) : faqEntries.length > 0 ? (
              <>
                <AppText
                  variant="labelMd"
                  color="tertiary"
                  style={styles.groupTitle}
                >
                  {toPersianDigits(faq.data?.total ?? faqEntries.length)} نتیجه
                </AppText>
                <HelpTopicsList
                  topics={faqEntries}
                  expandedId={openTopicId}
                  onToggle={(topicId) => {
                    // §24/A — a term earns its "recent" spot when a query
                    // actually led to an opened answer (expand only).
                    if (topicId !== null && query.trim()) record(query);
                    setOpenTopicId(topicId);
                  }}
                />
              </>
            ) : (
              <View style={styles.noResults}>
                <AppIcon
                  name="Search"
                  size={28}
                  color={theme.colors.text.tertiary}
                />
                <AppText
                  variant="bodyLg"
                  weight="medium"
                  style={styles.noResultsTitle}
                >
                  {faqEmptyMessage("no-query-results", isSearching)}
                </AppText>
                <AppText variant="bodySm" color="secondary" align="center">
                  عبارت دیگری را امتحان کنید، موضوعات پرکاربرد را ببینید، یا از
                  «پشتیبانی مستقیم» در پایین صفحه کمک بگیرید.
                </AppText>
              </View>
            )}
          </View>
        ) : null}

        {/* ── Connections — the gateway, not an engine ── */}
        <AppText variant="headingSm" style={styles.groupTitle}>
          ارتباط‌های شما
        </AppText>
        <View style={[styles.card, styles.sectionCard]}>
          {isLoading ? (
            <View style={styles.groupLoading}>
              <Spinner />
            </View>
          ) : isError ? (
            <ErrorState
              message="فهرست ارتباط‌ها بارگذاری نشد."
              onRetry={() => void refetch()}
              retryLabel="تلاش مجدد"
            />
          ) : (
            <>
              {scenarios.map((scenario) => {
                const connectedCount = activeByType.get(scenario.type) ?? 0;
                const isConnectedType = connectedCount > 0;
                return (
                  <View
                    key={scenario.type + scenario.title}
                    style={styles.scenarioRow}
                  >
                    <ConnectionVisual type={scenario.type} size="md" />
                    <View style={styles.scenarioText}>
                      <View style={styles.scenarioTitleRow}>
                        <AppText variant="bodyMd" weight="medium">
                          {scenario.title}
                        </AppText>
                        {isConnectedType ? (
                          <View style={styles.connectedPill}>
                            <AppText variant="captionSm" color="success">
                              متصل
                            </AppText>
                          </View>
                        ) : null}
                      </View>
                      <AppText
                        variant="captionMd"
                        color="secondary"
                        style={styles.scenarioCaption}
                      >
                        {isConnectedType
                          ? `${toPersianDigits(connectedCount)} اتصال فعال`
                          : scenario.caption}
                      </AppText>
                    </View>
                    {isConnectedType ? (
                      <Button
                        title="مشاهده"
                        variant="outline"
                        size="sm"
                        onPress={() =>
                          navigationRef.navigate(Routes.Root.CareNetwork, {
                            screen: Routes.CareNetwork.Home,
                          })
                        }
                        accessibilityLabel={`مشاهده اتصال‌های ${scenario.title}`}
                      />
                    ) : (
                      <Button
                        title={scenario.actionLabel}
                        variant="outline"
                        size="sm"
                        disabled={!isConnected}
                        onPress={() =>
                          navigationRef.navigate(Routes.Root.CareNetwork, {
                            screen:
                              scenario.type === "caregiver" && isPatient
                                ? Routes.CareNetwork.Permissions
                                : Routes.CareNetwork.EnterCode,
                          })
                        }
                        accessibilityLabel={
                          isConnectedType
                            ? scenario.actionLabel
                            : `${scenario.actionLabel} — ${scenario.title}`
                        }
                      />
                    )}
                  </View>
                );
              })}
              {!isConnected ? (
                <AppText
                  variant="captionSm"
                  color="secondary"
                  style={styles.offlineHint}
                >
                  برای ایجاد اتصال، به اینترنت نیاز است.
                </AppText>
              ) : null}
            </>
          )}
        </View>

        {/* ── Help — real published content (OPS-050), never a bundled corpus ── */}
        <AppText variant="headingSm" style={styles.groupTitle}>
          راهنما
        </AppText>
        {!isSearching ? (
          <View style={[styles.card, styles.sectionCard]}>
            {faq.isError ? (
              <ErrorState
                message="FAQ در دسترس نیست"
                onRetry={() => void faq.refetch()}
                retryLabel="تلاش مجدد"
              />
            ) : faq.isLoading && faqEntries.length === 0 ? (
              <View style={styles.groupLoading}>
                <Spinner />
              </View>
            ) : faqEntries.length > 0 ? (
              <>
                <AppText
                  variant="labelMd"
                  color="tertiary"
                  style={styles.groupTitle}
                >
                  موضوعات پرکاربرد
                </AppText>
                <HelpTopicsList
                  topics={faqEntries}
                  expandedId={openTopicId}
                  onToggle={setOpenTopicId}
                />
              </>
            ) : (
              <AppText variant="bodySm" color="secondary">
                هنوز پرسشی ثبت نشده است
              </AppText>
            )}
          </View>
        ) : null}

        {/* ── OPS-063 — real support tickets gateway («تیکت‌های من») ── */}
        <AppText variant="headingSm" style={styles.groupTitle}>
          تیکت‌های پشتیبانی
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="تیکت‌های من"
          onPress={() =>
            navigationRef.navigate(Routes.Support.Tickets, undefined)
          }
          testID="support-tickets-gateway"
        >
          <Card style={[styles.card, styles.sectionCard]}>
            <View style={styles.ticketsRow}>
              <View style={styles.ticketsText}>
                <AppText variant="bodyMd" weight="semibold">
                  تیکت‌های من
                </AppText>
                <AppText variant="bodySm" color="secondary">
                  {ticketsCount === null
                    ? "گزارش‌های ثبت‌شده و پاسخ پشتیبانی"
                    : `شما ${toPersianDigits(ticketsCount)} تیکت ثبت کرده‌اید`}
                </AppText>
              </View>
              <Button
                title="گزارش مشکل"
                size="sm"
                leftIcon="Flag"
                disabled={!isConnected}
                onPress={() =>
                  navigationRef.navigate(Routes.Support.CreateTicket, {})
                }
                testID="support-create-ticket-cta"
              />
            </View>
          </Card>
        </Pressable>

        {/* ── Direct support — only real channels, actionable fallback ── */}
        <AppText variant="headingSm" style={styles.groupTitle}>
          پشتیبانی مستقیم
        </AppText>
        <View style={[styles.card, styles.sectionCard]}>
          {channels.length === 0 ? (
            <AppText variant="bodySm" color="secondary">
              در این نسخهٔ برنامه هیچ کانال تماس مستقیمی پیکربندی نشده است. برای
              مشکلات فنی، راهنمای بالا را ببینید؛ اگر مشکل حل نشد، از همین
              دستگاه با تیم مراقبتی خود در ارتباط بمانید.
            </AppText>
          ) : (
            <>
              <AppText variant="bodySm" color="secondary">
                یکی از راه‌های زیر را انتخاب کنید.
              </AppText>
              {channelError ? (
                <View style={styles.channelFallback}>
                  <ErrorBanner message="ارتباط با پشتیبانی انجام نشد." />
                  <AppText
                    variant="captionMd"
                    color="secondary"
                    style={styles.fallbackHint}
                  >
                    می‌توانید این مقدار را انتخاب و کپی کنید:
                  </AppText>
                  <AppText
                    variant="bodyMd"
                    selectable
                    style={styles.fallbackValue}
                  >
                    {channelError.target}
                  </AppText>
                  <Button
                    title="تلاش دوباره"
                    variant="outline"
                    size="sm"
                    onPress={() => void openChannel(channelError)}
                  />
                </View>
              ) : null}
              <View style={styles.channelList}>
                {channels.map((channel) => (
                  <Button
                    key={channel.kind}
                    title={channel.label}
                    variant="outline"
                    size="sm"
                    leftIcon={CHANNEL_ICONS[channel.kind]}
                    onPress={() => void openChannel(channel)}
                    accessibilityLabel={
                      channel.kind === "emergency"
                        ? channel.label
                        : `ارتباط از طریق ${channel.label}`
                    }
                    style={styles.channelButton}
                  />
                ))}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    ticketsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    ticketsText: {
      flexShrink: 1,
      gap: theme.spacing.xxs,
    },
    header: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.lg,
      paddingBottom: theme.spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    headerCaption: {
      marginTop: theme.spacing.xs,
    },
    offlineBanner: {
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.lg,
    },
    content: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["6xl"],
    },
    groupTitle: {
      marginBottom: theme.spacing.md,
    },
    sectionCard: {
      padding: theme.spacing.lg,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.background.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border.secondary,
      marginBottom: theme.spacing.xl,
    },
    card: {
      marginBottom: theme.spacing.md,
    },
    groupLoading: {
      paddingVertical: theme.spacing.xl,
      alignItems: "center",
    },
    scenarioRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.md,
    },
    scenarioText: {
      flex: 1,
    },
    scenarioTitleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    scenarioCaption: {
      marginTop: theme.spacing.xxs,
    },
    connectedPill: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xxs,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.status.successSoft,
      overflow: "hidden",
    },
    offlineHint: {
      marginTop: theme.spacing.sm,
    },
    noResults: {
      alignItems: "center",
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.xl,
    },
    noResultsTitle: {
      marginTop: theme.spacing.xs,
    },
    channelList: {
      gap: theme.spacing.sm,
      marginTop: theme.spacing.md,
    },
    channelButton: {
      width: "100%",
    },
    channelFallback: {
      gap: theme.spacing.sm,
      marginTop: theme.spacing.md,
    },
    fallbackHint: {
      marginTop: theme.spacing.xs,
    },
    fallbackValue: {
      textAlign: "center",
    },
  });
