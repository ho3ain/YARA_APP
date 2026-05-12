import { SafeAreaView, ScrollView, View } from "react-native";

import { useTheme } from "@/lib/design/ThemeProvider";

import { styles } from "./screen.style";
import { ScreenProps } from "./screen.types";

export function Screen({
  children,
  scroll = false,
  padded = true,
}: ScreenProps) {
  const theme = useTheme();

  const content = (
    <View
      style={{
        flex: 1,
        padding: padded ? theme.spacing.lg : 0,
      }}
    >
      {children}
    </View>
  );

  return (
    <SafeAreaView
      style={[
        styles.flex,
        {
          backgroundColor: theme.colors.background,
        },
      ]}
    >
      {scroll ? <ScrollView>{content}</ScrollView> : content}
    </SafeAreaView>
  );
}
