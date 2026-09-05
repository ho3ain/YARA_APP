import React, { useMemo } from "react";
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator, Alert, Linking } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Ionicons } from "@expo/vector-icons";
import { useConnections } from "@/src/features/connection/hooks/useConnections";
import { useNetInfo } from "@react-native-community/netinfo";
import { FAQAccordion } from "../components/FAQAccordion";
import { Routes } from "@/src/navigation/routes";
import {
  resolveSupportChannels,
  type SupportChannel,
} from "@/src/config/support.config";
import { navigationRef } from "@/src/navigation/navigationRef";
import { ConnectionType } from "@/src/features/connection/types/connection.types";

function channelIcon(kind: SupportChannel["kind"]): keyof typeof Ionicons.glyphMap {
  if (kind === "email") return "mail-outline";
  if (kind === "phone" || kind === "emergency") return "call-outline";
  if (kind === "telegram") return "paper-plane-outline";
  if (kind === "whatsapp") return "logo-whatsapp";
  return "globe-outline";
}

export function SupportScreen() {
  const theme = useAppTheme();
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
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background.primary }]} edges={['top']}>
      <View style={styles.header}>
        <AppText variant="headingMd" weight="bold">تیم مراقبتی من</AppText>
      </View>

      {!isConnected && (
        <View style={[styles.offlineBanner, { backgroundColor: theme.colors.status?.warning || '#F59E0B' }]}>
          <AppText variant="captionMd" color="inverse" align="center" weight="medium">
            شما آفلاین هستید. آخرین اطلاعات همگام‌سازی شده نمایش داده می‌شوند.
          </AppText>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.content}>
        
        {/* Care Network Hub */}
        <View style={[styles.card, { backgroundColor: theme.colors.background.secondary }]}>
          
          <View style={styles.actionRow}>
            <Pressable 
              style={[styles.actionBtn, { backgroundColor: theme.colors.action.primary, opacity: isConnected ? 1 : 0.6 }]} 
              onPress={handleAddConnection}
            >
              <Ionicons name="person-add" size={18} color={theme.colors.text.inverse} style={{ marginLeft: 8 }} />
              <AppText variant="bodySm" weight="bold" color="inverse">افزودن مراقب/پزشک</AppText>
            </Pressable>
            <View style={{ width: 12 }} />
            <Pressable 
              style={[styles.actionBtn, { backgroundColor: theme.colors.background.primary, borderWidth: 1, borderColor: theme.colors.border.secondary, opacity: isConnected ? 1 : 0.6 }]} 
              onPress={handleEnterCode}
            >
              <Ionicons name="keypad" size={18} color={theme.colors.primary} style={{ marginLeft: 8 }} />
              <AppText variant="bodySm" weight="bold" color="primary">ثبت کد ارتباط</AppText>
            </Pressable>
          </View>

          <View style={styles.divider} />

          {isLoading ? (
            <ActivityIndicator color={theme.colors.primary} style={{ marginVertical: 24 }} />
          ) : isError ? (
            <View style={{ marginVertical: 24, alignItems: 'center' }}>
              <AppText color="error">خطا در دریافت لیست تیم مراقبتی</AppText>
              <Pressable onPress={() => refetch()} style={{ marginTop: 8 }}><AppText color="primary">تلاش مجدد</AppText></Pressable>
            </View>
          ) : connections.length === 0 ? (
            <View style={{ marginVertical: 32, alignItems: 'center' }}>
              <Ionicons name="people-outline" size={48} color={theme.colors.text.tertiary} />
              <AppText variant="bodyMd" color="secondary" style={{ marginTop: 16 }}>
                شما هنوز فردی را به تیم مراقبتی خود اضافه نکرده‌اید.
              </AppText>
            </View>
          ) : (
            <View>
              {connections.map((conn) => (
                <Pressable
                  key={conn.id}
                  style={styles.connectionItem}
                  onPress={() => navigationRef.navigate(Routes.Root.CareNetwork, { screen: Routes.CareNetwork.Detail, params: { connectionId: conn.id } })}
                >
                  <View style={[styles.avatar, { backgroundColor: theme.colors.background.primary }]}>
                    <Ionicons name={conn.connection_type === "doctor" ? "medkit" : "person"} size={20} color={theme.colors.action.primary} />
                  </View>
                  <View style={{ flex: 1, marginRight: 12 }}>
                    <AppText variant="bodyMd" weight="bold">
                      {conn.target_person_id === conn.acceptor_account_id ? "متصل شده" : "پزشک/مراقب"} 
                      {/* Note: UI string formatting adjusted dynamically to standard profile reads */}
                    </AppText>
                    <AppText variant="captionSm" color="tertiary">
                      نوع: {getRoleLabel(conn.connection_type)}
                    </AppText>
                  </View>
                  <Ionicons name="chevron-back" size={20} color={theme.colors.text.tertiary} />
                </Pressable>
              ))}
            </View>
          )}

        </View>

        {/* FAQ Section */}
        <FAQAccordion />

        {/* Channels exist only if this build was given them (support.config). */}
        <View style={[styles.card, { backgroundColor: theme.colors.background.secondary, alignItems: 'stretch', paddingVertical: 20 }]}>
           <View style={{ alignItems: 'center' }}>
             <Ionicons name="headset-outline" size={48} color={theme.colors.text.tertiary} />
             <AppText variant="bodyLg" weight="bold" style={{ marginTop: 12 }}>نیاز به کمک بیشتری دارید؟</AppText>
           </View>
           {channels.length === 0 ? (
             <AppText variant="bodySm" color="secondary" align="center" style={{ marginTop: 8 }}>
               در این نسخهٔ برنامه هیچ کانال تماس مستقیمی پیکربندی نشده است. برای
               مشکلات فنی، پاسخ پرسش‌های بالا را ببینید؛ اگر مشکل حل نشد، از همین
               دستگاه با تیم مراقبتی خود در ارتباط بمانید.
             </AppText>
           ) : (
             <>
               <AppText variant="bodySm" color="secondary" align="center" style={{ marginTop: 8 }}>
                 یکی از راه‌های زیر را انتخاب کنید.
               </AppText>
               <View style={{ marginTop: 12, gap: 8 }}>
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
                     style={[styles.channelRow, { backgroundColor: theme.colors.background.primary, borderColor: theme.colors.border?.secondary ?? '#E5E7EB' }]}
                   >
                     <Ionicons name={channelIcon(channel.kind)} size={20} color={theme.colors.text.secondary} />
                     <AppText variant="bodyMd" color="primary" style={{ textAlign: "right" }}>
                       {channel.label}
                     </AppText>
                   </Pressable>
                 ))}
               </View>
             </>
           )}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  channelRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  container: { flex: 1 },
  header: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
  offlineBanner: { paddingVertical: 8, paddingHorizontal: 16 },
  content: { padding: 16 },
  card: { padding: 16, borderRadius: 16, marginBottom: 16 },
  actionRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', marginBottom: 16 },
  actionBtn: { flex: 1, flexDirection: 'row-reverse', height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1, backgroundColor: 'rgba(0,0,0,0.05)', marginVertical: 8 },
  connectionItem: { flexDirection: 'row-reverse', alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(0,0,0,0.05)' },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
