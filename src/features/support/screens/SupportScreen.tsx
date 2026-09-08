import { Button } from "@/src/components/ui/Button";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { Spinner } from "@/src/components/ui/Spinner";
import type { AppTheme } from "@/src/theme/types";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React, { useMemo } from "react";
import { View, StyleSheet, ScrollView, Pressable, Alert, Linking } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useConnections } from "@/src/features/connection/hooks/useConnections";
import { useNetInfo } from "@react-native-community/netinfo";
import { FAQAccordion } from "../components/FAQAccordion";
import { Routes } from "@/src/navigation/routes";
import {
  resolveSupportChannels,
  type SupportChannel,
} from "@/src/config/support.config";
import { navigationRef } from "@/src/navigation/navigationRef";
import type { IconName } from "@/src/components/ui/AppIcon";

function channelIcon(kind: SupportChannel["kind"]): IconName {
  if (kind === "email") return "Mail";
  if (kind === "phone" || kind === "emergency") return "Phone";
  if (kind === "telegram") return "Send";
  // lucide has no brand glyphs; MessageCircle stands in for WhatsApp (documented exception)
  if (kind === "whatsapp") return "MessageCircle";
  return "Globe";
}

export function SupportScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const channels = useMemo(() => resolveSupportChannels(), []);

  const openChannel = async (target: string) => {
    try {
      await Linking.openURL(target);
    } catch {
      Alert.alert("خطا", "این برنامه نتوانست آن آدرس را باز کند.");
    }
  };
  const { isConnected } = useNetInfo();

  // Specifically only request 'active' connections natively bypassing revoked/pending/expired statuses
  const { data: connectionData, isLoading, isError, refetch } = useConnections({ status: "active" });
  
  const connections = connectionData?.items || [];

  const handleAddConnection = () => {
    if (!isConnected) {
      Alert.alert("خطا", "این عملیات نیازمند اتصال به اینترنت است.");
      return;
    }
    // Deep links correctly to the root-level CareNetwork flow.
    navigationRef.navigate(Routes.Root.CareNetwork, { screen: Routes.CareNetwork.Permissions });
  };

  const handleEnterCode = () => {
    if (!isConnected) {
      Alert.alert("خطا", "این عملیات نیازمند اتصال به اینترنت است.");
      return;
    }
    navigationRef.navigate(Routes.Root.CareNetwork, { screen: Routes.CareNetwork.EnterCode });
  };

  const getRoleLabel = (type: string) => {
    switch (type) {
      case "caregiver": return "مراقب";
      case "doctor": return "پزشک";
      default: return "پشتیبان";
    }
  };

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <View style={styles.header}>
        <AppText variant="headingMd" weight="bold">تیم مراقبتی من</AppText>
      </View>

      {!isConnected && (
        <View style={[styles.offlineBanner, { backgroundColor: theme.colors.status.warning }]}>
          <AppText variant="captionMd" color="inverse" align="center" weight="medium">
            شما آفلاین هستید. آخرین اطلاعات همگام‌سازی شده نمایش داده می‌شوند.
          </AppText>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.content}>
        
        {/* Care Network Hub */}
        <View style={[styles.card, { backgroundColor: theme.colors.background.secondary }]}>
          
          <View style={styles.actionRow}>
            <Button
              title="افزودن مراقب/پزشک"
              variant="primary"
              size="sm"
              leftIcon="UserPlus"
              disabled={!isConnected}
              onPress={handleAddConnection}
              style={styles.actionBtn}
            />
            <Button
              title="ثبت کد ارتباط"
              variant="outline"
              size="sm"
              leftIcon="KeyRound"
              disabled={!isConnected}
              onPress={handleEnterCode}
              style={styles.actionBtn}
            />
          </View>

          <View style={styles.divider} />

          {isLoading ? (
            <Spinner />
          ) : isError ? (
            <ErrorState
              message="خطا در دریافت لیست تیم مراقبتی"
              onRetry={() => refetch()}
              retryLabel="تلاش مجدد"
            />
          ) : connections.length === 0 ? (
            <EmptyState
              icon="Users"
              title="تیم مراقبتی خالی است"
              message="شما هنوز فردی را به تیم مراقبتی خود اضافه نکرده‌اید."
            />
          ) : (
            <View>
              {connections.map((conn) => (
                <Pressable
                  key={conn.id}
                  style={styles.connectionItem}
                  onPress={() => navigationRef.navigate(Routes.Root.CareNetwork, { screen: Routes.CareNetwork.Detail, params: { connectionId: conn.id } })}
                >
                  <View style={styles.avatar}>
                    <AppIcon name={conn.connection_type === "doctor" ? "Pill" : "User"} size={20} color={theme.colors.action.primary} />
                  </View>
                  <View style={{ flex: 1, marginRight: theme.spacing.md }}>
                    <AppText variant="bodyMd" weight="bold">
                      {conn.target_person_id === conn.acceptor_account_id ? "متصل شده" : "پزشک/مراقب"} 
                      {/* Note: UI string formatting adjusted dynamically to standard profile reads */}
                    </AppText>
                    <AppText variant="captionSm" color="tertiary">
                      نوع: {getRoleLabel(conn.connection_type)}
                    </AppText>
                  </View>
                  <AppIcon name="ChevronLeft" size={20} color={theme.colors.text.tertiary} />
                </Pressable>
              ))}
            </View>
          )}

        </View>

        {/* FAQ Section */}
        <FAQAccordion />

        {/* Channels exist only if this build was given them (support.config). */}
        <View style={[styles.card, { backgroundColor: theme.colors.background.secondary, alignItems: 'stretch', paddingVertical: theme.spacing.xl }]}>
           <View style={{ alignItems: 'center' }}>
             <View style={styles.heroIcon}>
               <AppIcon name="Headphones" size={32} color={theme.colors.action.primary} />
             </View>
             <AppText variant="bodyLg" weight="bold" style={{ marginTop: theme.spacing.md }}>نیاز به کمک بیشتری دارید؟</AppText>
           </View>
           {channels.length === 0 ? (
             <AppText variant="bodySm" color="secondary" align="center" style={{ marginTop: theme.spacing.sm }}>
               در این نسخهٔ برنامه هیچ کانال تماس مستقیمی پیکربندی نشده است. برای
               مشکلات فنی، پاسخ پرسش‌های بالا را ببینید؛ اگر مشکل حل نشد، از همین
               دستگاه با تیم مراقبتی خود در ارتباط بمانید.
             </AppText>
           ) : (
             <>
               <AppText variant="bodySm" color="secondary" align="center" style={{ marginTop: theme.spacing.sm }}>
                 یکی از راه‌های زیر را انتخاب کنید.
               </AppText>
               <View style={{ marginTop: theme.spacing.md, gap: theme.spacing.sm }}>
                 {channels.map((channel) => (
                   <Pressable
                     key={channel.kind}
                     accessibilityRole="button"
                     accessibilityLabel={
                       channel.kind === "emergency"
                         ? channel.label
                         : `تماس از طریق ${channel.label}`
                     }
                     onPress={() => void openChannel(channel.target)}
                     style={({ pressed }) => [
                       styles.channelRow,
                       { backgroundColor: theme.colors.background.primary, borderColor: theme.colors.border.secondary },
                       pressed && { opacity: theme.motion.pressed.opacity },
                     ]}
                   >
                     <View style={styles.channelIcon}>
                       <AppIcon name={channelIcon(channel.kind)} size={theme.icons.sm} color={theme.colors.action.primary} />
                     </View>
                     <AppText variant="bodyMd" color="primary" style={{ textAlign: "right", flex: 1 }}>
                       {channel.label}
                     </AppText>
                   </Pressable>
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
    channelRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      borderRadius: theme.radius.md,
      borderWidth: 1,
    },
    header: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', padding: theme.spacing.lg, borderBottomWidth: 1, borderBottomColor: theme.colors.border.secondary },
    offlineBanner: { paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.lg },
    content: { padding: theme.spacing.lg },
    card: { padding: theme.spacing.lg, borderRadius: theme.radius.lg, marginBottom: theme.spacing.lg },
    actionRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', marginBottom: theme.spacing.lg },
    actionBtn: { flex: 1, flexDirection: 'row-reverse', height: 44, borderRadius: theme.radius.md, alignItems: 'center', justifyContent: 'center' },
    divider: { height: 1, backgroundColor: theme.colors.border.secondary, marginVertical: theme.spacing.sm },
    connectionItem: { flexDirection: 'row-reverse', alignItems: 'center', paddingVertical: theme.spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border.secondary },
    avatar: { width: 44, height: 44, borderRadius: theme.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.action.primaryFaint },
    channelIcon: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.action.primaryFaint,
    },
    heroIcon: {
      width: 72,
      height: 72,
      borderRadius: theme.radius.xl,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.action.primaryFaint,
      marginBottom: theme.spacing.sm,
    },
  });
