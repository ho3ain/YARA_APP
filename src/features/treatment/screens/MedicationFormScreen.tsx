import { Ionicons } from "@expo/vector-icons";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type MedicationFormRouteProp = RouteProp<
  TreatmentStackParamList,
  typeof Routes.Treatment.MedicationForm
>;

export function MedicationFormScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation();
  const route = useRoute<MedicationFormRouteProp>();

  const { medicationName, medicationType, isCustom } = route.params;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.background.primary,
        },
      ]}
    >
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          hitSlop={8}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color={theme.colors.text.primary}
          />
        </Pressable>

        <AppText variant="headingMd" color="primary">
          تنظیم دارو
        </AppText>
      </View>

      <View style={styles.content}>
        <AppText variant="headingLg" color="primary" align="center">
          {medicationName}
        </AppText>

        <Spacer size={12} />

        <AppText variant="bodyMd" color="secondary" align="center">
          {isCustom
            ? "این دارو به صورت دستی ساخته شده است."
            : "این دارو از لیست داروهای پیشنهادی انتخاب شده است."}
        </AppText>

        {!!medicationType && (
          <>
            <Spacer size={8} />
            <AppText variant="bodySm" color="tertiary" align="center">
              نوع دارو: {medicationType}
            </AppText>
          </>
        )}

        <Spacer size={28} />

        <AppText variant="bodyMd" color="tertiary" align="center">
          در فاز بعدی، فرم دوز، تعداد مصرف، زمان‌بندی و یادآوری‌ها اینجا ساخته
          می‌شود.
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    height: 96,
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 4,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 32,
    paddingBottom: 96,
  },
});
