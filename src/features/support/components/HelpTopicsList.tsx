/**
 * HelpTopicsList — the help browsing/answer surface (OPS-050).
 *
 * Presentational ONLY: entries come from the CONTENT platform
 * (`GET /content/articles` — the ONE FAQ source; the app bundles no corpus).
 * Same expand/collapse idea with real accessibility (role=button, expanded
 * state, Persian labels). No topic actions: the backend FAQ contract carries
 * no destinations, so none are fabricated.
 */

import type { AppTheme } from "@/src/theme/types";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import type { FaqEntry } from "../model/faq";

type Props = {
  topics: FaqEntry[];
  /** Controlled expansion (contextual help); uncontrolled when omitted. */
  expandedId?: string | null;
  /** Required to react to taps when `expandedId` is controlled. */
  onToggle?: (id: string | null) => void;
};

export function HelpTopicsList({
  topics,
  expandedId,
  onToggle,
}: Props) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const [internalExpanded, setInternalExpanded] = useState<string | null>(null);

  const isControlled = expandedId !== undefined;
  const expanded = isControlled ? expandedId : internalExpanded;
  const toggle = (id: string) => {
    if (isControlled) {
      onToggle?.(expanded === id ? null : id);
      return;
    }
    setInternalExpanded((current) => (current === id ? null : id));
  };

  if (topics.length === 0) return null;

  return (
    <View>
      {topics.map((topic, index) => {
        const isExpanded = expanded === topic.id;
        return (
          <View
            key={topic.id}
            style={[
              styles.item,
              index > 0 && styles.itemBorder,
              index === topics.length - 1 && styles.itemLast,
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isExpanded }}
              accessibilityLabel={topic.question}
              accessibilityHint={isExpanded ? "بستن پاسخ" : "نمایش پاسخ"}
              style={({ pressed }) => [styles.header, pressed && styles.pressed]}
              onPress={() => toggle(topic.id)}
            >
              <AppText variant="bodyMd" weight="medium" style={styles.question}>
                {topic.question}
              </AppText>
              <AppIcon
                name={isExpanded ? "ChevronUp" : "ChevronDown"}
                size={20}
                color={theme.colors.text.secondary}
              />
            </Pressable>
            {isExpanded ? (
              <View style={styles.answer}>
                {topic.answer ? (
                  <AppText variant="bodySm" color="secondary">
                    {topic.answer}
                  </AppText>
                ) : (
                  <AppText variant="bodySm" color="secondary">
                    برای این پرسش هنوز متن راهنمایی ثبت نشده است.
                  </AppText>
                )}
                {topic.topicName ? (
                  <AppText variant="captionMd" color="tertiary" style={styles.topicTag}>
                    موضوع: {topic.topicName}
                  </AppText>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    item: {
      paddingVertical: theme.spacing.xs,
    },
    itemBorder: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    itemLast: {
      borderBottomWidth: 0,
    },
    header: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.xs,
    },
    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
    question: {
      flex: 1,
    },
    answer: {
      paddingHorizontal: theme.spacing.xs,
      paddingBottom: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    topicTag: {
      marginTop: theme.spacing.xs,
    },
  });
