import React from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Ionicons } from "@expo/vector-icons";

export function MessagesScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background.primary }]} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={theme.colors.text.primary} />
        </Pressable>
        <AppText variant="titleMd" weight="bold">پیام‌ها</AppText>
        <View style={{ width: 32 }} />
      </View>

      <View style={styles.center}>
        <Ionicons name="chatbubbles-outline" size={64} color={theme.colors.text.tertiary} />
        <AppText variant="headingSm" style={{ marginTop: 16 }}>به زودی...</AppText>
        <AppText variant="bodyMd" color="secondary" align="center" style={{ marginTop: 8, paddingHorizontal: 32 }}>
          بخش پیام‌ها در حال توسعه است و به زودی در دسترس شما قرار خواهد گرفت.
        </AppText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)'
  },
  backBtn: { padding: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
