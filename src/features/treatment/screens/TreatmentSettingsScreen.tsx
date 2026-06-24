import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { View } from "react-native";

export function TreatmentSettingsScreen() {
  const theme = useAppTheme();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.colors.background.primary,
        padding: theme.spacing[16],
        justifyContent: "center",
      }}
    >
      <Card variant="default" padding="lg">
        <AppText variant="headingMd" color="primary" align="center">
          تنظیمات درمان
        </AppText>
        <Spacer size={16} />
        <AppText variant="bodyMd" color="secondary" align="center">
          تنظیمات مربوط به برنامه درمان، یادآورها و ترجیحات کاربر در این بخش
          قرار می‌گیرد.
        </AppText>
        <Spacer size={24} />
        <Button
          title="ذخیره تنظیمات"
          variant="primary"
          fullWidth
          onPress={() => {}}
        />
      </Card>
    </View>
  );
}
