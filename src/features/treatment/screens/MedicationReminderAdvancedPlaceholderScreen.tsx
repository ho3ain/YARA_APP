import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { MedicationReminderFormLayout } from "@/src/features/treatment/components/reminder";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type MedicationReminderAdvancedPlaceholderScreenProps = {
  onBack?: () => void;
  onContinue?: () => void;
};

export function MedicationReminderAdvancedPlaceholderScreen({
  onBack,
  onContinue,
}: MedicationReminderAdvancedPlaceholderScreenProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <MedicationReminderFormLayout>
      <View style={styles.container}>
        <View style={styles.content}>
          <AppText variant="titleLg" color="primary">
            تنظیمات پیشرفته یادآور
          </AppText>

          <AppText
            variant="bodyMd"
            color="secondary"
            style={styles.description}
          >
            این بخش برای سناریوهای پیشرفته‌تر مثل تعداد نوبت‌های بیشتر، روزهای
            خاص هفته یا الگوهای سفارشی نگه داشته شده و در فاز بعدی تکمیل می‌شود.
          </AppText>
        </View>

        <View style={styles.actions}>
          {onBack ? (
            <Button
              title="بازگشت"
              variant="outline"
              onPress={onBack}
              style={styles.button}
            />
          ) : null}

          {onContinue ? (
            <Button title="ادامه" onPress={onContinue} style={styles.button} />
          ) : null}
        </View>
      </View>
    </MedicationReminderFormLayout>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: "space-between",
      paddingVertical: theme.spacing.md,
    },

    content: {
      gap: theme.spacing.md,
    },

    description: {
      lineHeight: 24,
    },

    actions: {
      flexDirection: "row",
      gap: theme.spacing.md,
    },

    button: {
      flex: 1,
    },
  });
