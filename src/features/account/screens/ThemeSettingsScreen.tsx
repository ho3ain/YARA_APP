/**
 * ThemeSettingsScreen — Phase 2 v3.
 *
 * Theme mode selector (Light/Dark/System).
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { ScrollView, StyleSheet, View, Pressable } from "react-native";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon, IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useThemeMode } from "@/src/theme";
import type { AccountStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<AccountStackParamList, "Account.Settings.Theme">;

type ThemeMode = "light" | "dark" | "system";

const OPTIONS: { value: ThemeMode; label: string; description: string; icon: IconName }[] = [
  {
    value: "light",
    label: "روشن",
    description: "همیشه از تم روشن استفاده شود",
    icon: "Sun",
  },
  {
    value: "dark",
    label: "تیره",
    description: "همیشه از تم تیره استفاده شود",
    icon: "Moon",
  },
  {
    value: "system",
    label: "سیستم",
    description: "بر اساس تنظیمات دستگاه",
    icon: "Settings",
  },
];

export function ThemeSettingsScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { mode, setThemeMode } = useThemeMode();

  return (
    <Screen scrollable>
      <Header
        title="تم"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Card>
          {OPTIONS.map((opt, idx) => {
            const selected = mode === opt.value;
            return (
              <View key={opt.value}>
                <Pressable
                  style={styles.row}
                  onPress={() => setThemeMode(opt.value)}
                >
                  <AppIcon
                    name={opt.icon}
                    size={theme.icons.md}
                    color={theme.colors.text.primary}
                  />
                  <View style={styles.textCol}>
                    <AppText variant="bodyMd">{opt.label}</AppText>
                    <AppText variant="captionMd" color="tertiary">
                      {opt.description}
                    </AppText>
                  </View>
                  {selected ? (
                    <AppIcon
                      name="Check"
                      size={theme.icons.md}
                      color={theme.colors.action.primary}
                    />
                  ) : null}
                </Pressable>
                {idx < OPTIONS.length - 1 ? <View style={styles.divider} /> : null}
              </View>
            );
          })}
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
    textCol: {
      flex: 1,
      marginHorizontal: 12,
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.border.secondary,
    },
  });
