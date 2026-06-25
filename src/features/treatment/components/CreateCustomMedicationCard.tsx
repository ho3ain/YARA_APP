import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

type CreateCustomMedicationCardProps = {
  searchQuery: string;
  onPress: () => void;
};

export function CreateCustomMedicationCard({
  searchQuery,
  onPress,
}: CreateCustomMedicationCardProps) {
  const theme = useAppTheme();
  const trimmedQuery = searchQuery.trim();

  // اگر کوئری خالی باشد، کارت را نشان نمی‌دهیم تا فقط موقع سرچ ظاهر شود
  if (!trimmedQuery) return null;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.container,
        {
          backgroundColor: pressed
            ? theme.colors.background.secondary
            : theme.colors.background.primary,
          borderColor: theme.colors.border.secondary,
        },
      ]}
    >
      <View
        style={[
          styles.iconContainer,
          {
            // اصلاح شده: استفاده از رنگ تم شما به جای آرایه رنگی
            backgroundColor: theme.colors.primary + "15", // اضافه کردن 15% شفافیت
          },
        ]}
      >
        <Ionicons name="add" size={24} color={theme.colors.primary} />
      </View>

      <View style={styles.textContainer}>
        <AppText variant="bodyMd" weight="bold">
          ساخت داروی جدید
        </AppText>

        <AppText variant="bodySm" color="tertiary" style={styles.description}>
          «{trimmedQuery}» را به لیست درمان اضافه کنید
        </AppText>
      </View>

      <Ionicons
        name="chevron-forward"
        size={20}
        color={theme.colors.text.tertiary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 76,
    flexDirection: "row-reverse", // هماهنگ با RTL
    alignItems: "center",
    marginHorizontal: 16,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderRadius: 16,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12, // جابجایی مارجین برای RTL
  },
  textContainer: {
    flex: 1,
    alignItems: "flex-end", // تراز متن به راست
  },
  description: {
    marginTop: 4,
    lineHeight: 20,
  },
});
