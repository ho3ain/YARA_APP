import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { Pressable, View } from "react-native";
import { WEEKDAYS } from "../utils/weekday.helpers";

type Props = {
  selected: number[];
  onToggle: (day: number) => void;
};

export function WeekdaySelector({ selected, onToggle }: Props) {
  const theme = useAppTheme();

  return (
    <View style={{ flexDirection: "row-reverse", gap: theme.spacing.sm }}>
      {WEEKDAYS.map((d) => {
        const active = selected.includes(d.id);
        return (
          <Pressable
            key={d.id}
            onPress={() => onToggle(d.id)}
            style={{
              width: 36,
              height: 36,
              borderRadius: theme.radius.pill, // perfect circle (was raw 18)
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: active
                ? theme.colors.action.primary
                : theme.colors.background.surface,
              borderWidth: 1,
              borderColor: theme.colors.border.primary,
            }}
          >
            <AppText
              style={{
                color: active
                  ? theme.colors.text.inverse
                  : theme.colors.text.primary,
              }}
            >
              {d.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
