import { useNavigation, useRoute } from "@react-navigation/native";
import {
    NativeStackNavigationProp,
    NativeStackScreenProps,
} from "@react-navigation/native-stack";
import React, { useMemo } from "react";
import {
    Platform,
    SafeAreaView,
    StatusBar,
    StyleSheet,
    View,
} from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { IconButton } from "@/src/components/ui/IconButton";
import { TreatmentStackParamList } from "@/src/navigation/types";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type RouteProp = NativeStackScreenProps<
  TreatmentStackParamList,
  "MedicationReminderDetails"
>["route"];

type NavigationProp = NativeStackNavigationProp<
  TreatmentStackParamList,
  "MedicationReminderDetails"
>;

export function MedicationReminderDetailsScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteProp>();

  const { medicationName, reminderFrequency } = route.params;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        backgroundColor={theme.colors.background.primary}
        barStyle={theme.isDark ? "light-content" : "dark-content"}
      />

      <View style={styles.header}>
        <IconButton
          icon="ChevronLeft"
          variant="ghost"
          onPress={() => navigation.goBack()}
        />
      </View>

      <View style={styles.content}>
        <AppText variant="captionMd" color="tertiary" align="center">
          {medicationName}
        </AppText>

        <AppText variant="headingMd" align="center" style={styles.title}>
          تنظیمات جزئیات ریمایندر
        </AppText>

        <AppText variant="bodyMd" color="secondary" align="center">
          پلن انتخاب‌شده: {reminderFrequency}
        </AppText>
      </View>

      <View style={styles.footer}>
        <Button title="ادامه" fullWidth size="lg" />
      </View>
    </SafeAreaView>
  );
}

export default MedicationReminderDetailsScreen;

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background.primary,
      paddingTop:
        Platform.OS === "android" ? (StatusBar.currentHeight ?? 0) : 0,
    },

    header: {
      height: theme.layout.header.height,
      justifyContent: "center",
      alignItems: "flex-start",
      paddingHorizontal: theme.layout.screen.horizontalPadding,
    },

    content: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: theme.layout.screen.horizontalPadding,
      gap: theme.spacing.md,
    },

    title: {
      marginTop: theme.spacing.xs,
    },

    footer: {
      paddingHorizontal: theme.layout.screen.horizontalPadding,
      paddingTop: theme.spacing.md,
      paddingBottom:
        Platform.OS === "ios" ? theme.spacing.xl : theme.spacing.lg,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
    },
  });
