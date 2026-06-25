import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import { Text } from "react-native";

type HighlightedTextProps = {
  text: string;
  highlight: string;
  variant?: React.ComponentProps<typeof AppText>["variant"];
  weight?: React.ComponentProps<typeof AppText>["weight"];
};

export function HighlightedText({
  text,
  highlight,
  variant = "bodyMd",
  weight = "medium",
}: HighlightedTextProps) {
  const theme = useAppTheme();
  const trimmedHighlight = highlight.trim();

  // بر اساس فایل لایت‌تم و دارک‌تم شما:
  const highlightColor = theme.colors.action.primary;
  const normalTextColor = theme.colors.text.primary;

  const parts = useMemo(() => {
    if (!trimmedHighlight) return [text];

    // فرار از کاراکترهای خاص برای جلوگیری از کرش ریجکس
    const escaped = trimmedHighlight.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(${escaped})`, "gi");

    // جدا سازی متن به بخش‌های منطبق و غیرمنطبق
    return text.split(regex);
  }, [text, trimmedHighlight]);

  if (!trimmedHighlight) {
    return (
      <AppText variant={variant} weight={weight} color="primary">
        {text}
      </AppText>
    );
  }

  return (
    <AppText variant={variant} weight={weight}>
      {parts.map((part, index) => {
        const isMatch = part.toLowerCase() === trimmedHighlight.toLowerCase();

        return (
          <Text
            key={index}
            style={{
              // رنگ اکشن از تم شما (آبی در لایت / آبی روشن‌تر در دارک)
              color: isMatch ? highlightColor : normalTextColor,
              // ضخیم کردن بخش منطبق
              fontWeight: isMatch ? "700" : undefined,
            }}
          >
            {part}
          </Text>
        );
      })}
    </AppText>
  );
}
