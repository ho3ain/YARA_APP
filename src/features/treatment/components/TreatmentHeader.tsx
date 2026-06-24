import { AppText } from "@/src/components/ui/AppText";
import { IconButton } from "@/src/components/ui/IconButton";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { View } from "react-native";

type Props = {
  onPressSettings: () => void;
};

export function TreatmentHeader({ onPressSettings }: Props) {
  const theme = useAppTheme();
  return (
    <View
      style={{
        flexDirection: "row-reverse",
        justifyContent: "space-between",
        alignItems: "center",
        padding: theme.spacing[16],
      }}
    >
      <AppText variant="headingMd" color="primary">
        برنامه درمان
      </AppText>
      <IconButton
        name="Settings"
        size={24}
        onPress={onPressSettings}
        color={theme.colors.text.primary}
      />
    </View>
  );
}
