import { useNavigation } from "@react-navigation/native";
import React, { useMemo } from "react";
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Ionicons } from "@expo/vector-icons";
import { useConnections } from "@/src/features/connection/hooks/useConnections";
import { useNetInfo } from "@react-native-community/netinfo";
import { FAQAccordion } from "../components/FAQAccordion";
import { Routes } from "@/src/navigation/routes";
import { ConnectionType } from "@/src/features/connection/types/connection.types";

export function SupportScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const { isConnected } = useNetInfo();

  // Specifically only request 'active' connections natively bypassing revoked/pending/expired statuses
  const { data: connectionData, isLoading, isError, refetch } = useConnections({ status: "active" });
  
  const connections = connectionData?.items || [];

  const handleAddConnection = () => {
    if (!isConnected) {
      Alert.alert("خطا", "این عملیات نیازمند اتصال به اینترنت است.");
      return;
    }
    // Deep links correctly to CareNetwork flow bypassing custom redundant navigations
    navigation.navigate("Tabs.CareNetwork" as any, { screen: Routes.CareNetwork.Permissions });
  };

  const handleEnterCode = () => {
    if (!isConnected) {
      Alert.alert("خطا", "این عملیات نیازمند اتصال به اینترنت است.");
      return;
    }
    navigation.navigate("Tabs.CareNetwork" as any, { screen: Routes.CareNetwork.EnterCode });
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
                  onPress={() => navigation.navigate("Tabs.CareNetwork" as any, { screen: Routes.CareNetwork.Detail, params: { connectionId: conn.id } })}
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

        {/* Contact Support Static Fallback */}
        <View style={[styles.card, { backgroundColor: theme.colors.background.secondary, alignItems: 'center', paddingVertical: 24 }]}>
           <Ionicons name="headset-outline" size={48} color={theme.colors.text.tertiary} />
           <AppText variant="bodyLg" weight="bold" style={{ marginTop: 12 }}>نیاز به کمک بیشتری دارید؟</AppText>
           <AppText variant="bodySm" color="secondary" align="center" style={{ marginTop: 8 }}>
             در صورت بروز مشکل فنی می‌توانید با پشتیبانی سلامت تماس بگیرید.
           </AppText>
           <AppText variant="bodyMd" color="primary" weight="bold" style={{ marginTop: 16 }}>
             support@salamat.app
           </AppText>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
