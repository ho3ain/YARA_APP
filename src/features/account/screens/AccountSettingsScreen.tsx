/**
 * AccountSettingsScreen — Phase 2 v3.
 *
 * Settings list (Theme).
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon, IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";
import type { AccountStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.Settings">;

interface SettingItem {
  id: string;
  icon: IconName;
  label: string;
  onPress: () => void;
}

export function AccountSettingsScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const items: SettingItem[] = [
    {
      id: "theme",
      icon: "Settings" as IconName,
      label: "تم",
      onPress: () => navigation.navigate(Routes.Account.Theme),
    },
  ];

  return (
    <Screen scrollable>
      <Header
        title="تنظیمات"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Card>
          {items.map((item, idx) => (
            <View key={item.id}>
              <View style={styles.row}>
                <AppIcon
                  name={item.icon}
                  size={theme.icons.md}
                  color={theme.colors.text.primary}
                />
                <AppText
                  variant="bodyMd"
                  style={{ flex: 1, marginHorizontal: 12 }}
                  onPress={item.onPress}
                >
                  {item.label}
                </AppText>
                <AppIcon
                  name="ChevronLeft"
                  size={theme.icons.sm}
                  color={theme.colors.text.tertiary}
                  onPress={item.onPress}
                />
              </View>
              {idx < items.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
        </Card>
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      padding: theme.spacing.lg,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: theme.spacing[12],
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.border.secondary,
    },
  });
